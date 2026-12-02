/**
 * Payload do POST api/orders (e do POST api/totem-handoffs), no formato que o
 * Laravel de produção aceita **hoje** — o mesmo que o totem Flutter manda.
 *
 * Por que espelhar o totem em vez de o backend se adaptar ao cardápio:
 *
 * - O validador exige `change`, `deliveryFee`, `totemVersion`, `installments`,
 *   `simpleAuth` e `totemClientName` preenchidos. Faltando qualquer um, o pedido
 *   leva 422 e não entra na cozinha.
 * - O PDV lê o pedido por `GET api/pdv/events/orders`, que espera complementos
 *   **planos** (um objeto por item escolhido, com `_id` do produto) e soma
 *   `price × quantity` de cada um. O formato agrupado por grupo que o cardápio
 *   mandava chegava com nome nulo e sem subitens na comanda.
 * - `additionalInfo` é texto ("Consumir no local" / "Para levar"), não objeto.
 *
 * Campos que o backend ainda não grava (`origin`, `comanda`, `whereConsume`)
 * seguem no payload: são ignorados hoje e passam a valer quando o backend os
 * aceitar, sem mudar o app.
 */

import type { CartItem, CartComplement, Offer, WhereConsume } from '../types'
import { calcCartItemSubtotal } from './pricing'
import { locationTypeFor } from './locationType'
import { type DeliveryAddress, formatAddress } from './deliveryAddress'

/** Versão do app (package.json), no campo que o totem usa para a versão dele. */
export const CARDAPIO_VERSION: string = __APP_VERSION__

/**
 * `simpleAuth` é obrigatório no validador, mas nenhuma branch tem
 * `settingsWeb.simpleAuth` hoje e o backend não confere o valor. Sem um
 * marcador, todo pedido do cardápio levava 422. Quando a branch configurar o
 * dela, é o dela que vai.
 */
export const SIMPLE_AUTH_FALLBACK = 'cardapio'

export interface OrderPayloadInput {
  branchId: string
  simpleAuth?: string
  consumptioncode: string
  consumptionint: number
  items: CartItem[]
  subtotal: number
  total: number
  client: { name: string; phone: string; cpf: string; email?: string }
  askEmail: boolean
  comanda?: string
  note?: string
  mode: 'mesa' | 'balcao' | 'delivery'
  whereConsume: WhereConsume
  payVia: 'local' | 'totem'
  /** Forma escolhida pelo cliente; `prepaid` é o da API. Ausente = sem escolha. */
  payment?: { key: string; label: string; prepaid: boolean; pdvCode?: string }
  tmProduto?: number
  coupon?: Offer | null
  /** Delivery com entrega no endereço; ausente = retirada (ou não é delivery). */
  deliveryAddress?: DeliveryAddress | null
  /** Taxa de entrega do bairro, já somada em `total` (subtotal continua só dos itens). */
  deliveryFee?: number
  /** Ponto confirmado no mapa (unidade com taxa pelo mapa): o servidor recalcula a taxa por ele. */
  deliveryPoint?: { lat: number; lng: number } | null
  /** Delivery pago em dinheiro: se precisa de troco e para quanto. Ausente = não é dinheiro. */
  cash?: { needsChange: boolean; changeFor?: number }
  /** UUID do envio: o mesmo em cada retentativa, para o backend não duplicar o pedido. */
  clientOrderId?: string
}

/** Complemento como o totem manda — ver o comentário do arquivo. */
export interface FlatComplement {
  _id: string
  name: string
  /** Preço **efetivo** por unidade do produto: fração já aplicada. */
  price: number
  /** Por unidade do produto (o backend multiplica pela quantidade do item). */
  quantity: number
  complementGroupId: string
  complementGroupName: string
  unitFraction: number
  fraction: string
  fractionText: string
  isPackaging: boolean
}

export function flattenComplement(c: CartComplement): FlatComplement {
  const unit = c.unitFraction ?? 1
  const parts = unit > 0 && unit < 1 ? Math.round(1 / unit) : 1
  return {
    _id: c._id,
    name: c.name,
    // O cardápio guarda o preço inteiro + unitFraction; o PDV só soma
    // price × quantity. Mandar o inteiro cobraria a pizza meia como inteira
    price: round2(c.price * unit),
    quantity: c.quantity,
    complementGroupId: c.groupId,
    complementGroupName: c.groupName,
    unitFraction: unit,
    fraction: `1/${parts}`,
    fractionText: parts === 1 ? 'Inteira' : `1/${parts}`,
    isPackaging: c.isPackaging === true,
  }
}

export function buildOrderPayload(i: OrderPayloadInput) {
  const localLabel = i.mode === 'mesa' ? 'Pagar na mesa'
    : i.mode === 'delivery' ? (i.deliveryAddress ? 'Pagar na entrega' : 'Pagar na retirada') : 'Pagar no balcão'
  const label = i.payVia === 'totem' ? 'Pagar no totem' : localLabel
  const email = i.askEmail ? i.client.email?.trim() : ''
  const comanda = i.comanda?.trim()
  // O PDV ainda não lê `deliveryAddress`: na observação o endereço chega à loja
  const deliveryLine = i.deliveryAddress ? `ENTREGA: ${formatAddress(i.deliveryAddress)}` : ''
  // O PDV também não lê o troco: vai na observação, para o entregador saber o que levar
  const changeFor = i.cash?.needsChange && i.cash.changeFor ? i.cash.changeFor : 0
  const changeBack = changeFor > 0 ? round2(changeFor - i.total) : 0
  const cashLine = !i.cash ? ''
    : changeFor > 0
      ? `TROCO: levar troco para R$ ${changeFor.toFixed(2).replace('.', ',')} (R$ ${changeBack.toFixed(2).replace('.', ',')} de troco)`
      : 'TROCO: não precisa de troco'
  const note = [deliveryLine, cashLine, i.note?.trim()].filter(Boolean).join('\n')

  return {
    branch: i.branchId,
    simpleAuth: i.simpleAuth?.trim() || SIMPLE_AUTH_FALLBACK,
    totemVersion: CARDAPIO_VERSION,
    consumptioncode: i.consumptioncode,
    consumptionint: i.consumptionint,
    ...(i.clientOrderId ? { clientOrderId: i.clientOrderId } : {}),
    locationType: locationTypeFor(i.mode),
    amount: i.total,
    subtotal: i.subtotal,
    total: i.total,
    change: changeBack,
    ...(changeFor > 0 ? { changeFor } : {}),
    deliveryFee: i.deliveryFee ?? 0,
    // O servidor cobra a taxa do cadastro do bairro, não o valor acima
    // "Outro bairro" não é id de bairro: o servidor cobra a taxa fixa da unidade
    ...(/^[a-f\d]{24}$/i.test(i.deliveryAddress?.neighborhoodId ?? '') ? { neighborhoodId: i.deliveryAddress!.neighborhoodId } : {}),
    ...(i.deliveryAddress && i.deliveryPoint ? { deliveryPoint: { lat: i.deliveryPoint.lat, lng: i.deliveryPoint.lng } } : {}),
    installments: 1,
    // O cardápio não processa pagamento no pinpad. Enviar null explicitamente
    // evita que consumidores do pedido interpretem a ausência como array vazio.
    pinpadResponse: null,
    // Obrigatório no backend. Sem nome (branch com identificação opcional), a
    // senha/mesa é o que a cozinha chama — o totem faz o mesmo
    totemClientName: i.client.name.trim()
      || (i.mode === 'mesa' ? `Mesa ${i.consumptioncode}` : i.consumptioncode),
    phone: i.client.phone.trim() || null,
    // Só dígitos — o backend não deve receber máscara
    cpfCustomer: i.client.cpf.replace(/\D/g, '') || null,
    totemNF_email: email || null,
    ...(comanda ? { comanda } : {}),
    note: note || null,
    ...(i.deliveryAddress ? { deliveryAddress: { ...i.deliveryAddress, formatted: formatAddress(i.deliveryAddress) } } : {}),
    // O cardápio não cobra: `prepaid` só vem da API, pela forma escolhida.
    // Sem escolha, e no totem, é `false` — é o que impede a máquina de pular a cobrança
    paymentMethod: {
      type: i.payVia === 'totem' ? 'totem' : i.mode === 'mesa' ? 'table' : i.mode === 'delivery' ? 'delivery' : 'counter',
      kind: 'Cardápio',
      label: i.payVia === 'local' && i.payment ? i.payment.label : label,
      prepaid: i.payVia === 'local' && i.payment ? i.payment.prepaid : false,
      ...(i.payVia === 'local' && i.payment ? { method: i.payment.key } : {}),
      ...(i.payVia === 'local' && i.payment?.pdvCode ? { pdvCode: i.payment.pdvCode } : {}),
      data: { name: label, active: true, change: changeBack, method: 'Money' },
    },
    additionalInfo: i.whereConsume === 'OnLocal' ? 'Consumir no local' : 'Para levar',
    whereConsume: i.whereConsume,
    origin: 'cardapio',
    ...(i.tmProduto && i.tmProduto > 0 ? { tmProduto: i.tmProduto } : {}),
    coupon: i.coupon ? {
      _id: i.coupon._id, title: i.coupon.title,
      triggers: i.coupon.triggers, rules: i.coupon.rules, rewards: i.coupon.rewards,
    } : null,
    items: i.items.map((item) => ({
      product: item.product._id,
      name: item.product.name,
      originalPrice: item.product.price ?? 0,
      price: item.product.price ?? 0,
      amount: calcCartItemSubtotal(item),
      quantity: item.quantity,
      note: item.note?.trim() || null,
      complements: item.addedComplements.map(flattenComplement),
    })),
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
