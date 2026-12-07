/**
 * Dados do modal "Informações da loja" (ícone (i) ao lado do nome no cabeçalho).
 *
 * Tudo vem do que a API já entrega na branch: `location` (endereço e
 * coordenadas), `phone` e os períodos de funcionamento (`api/periods`).
 */

import type { Period } from '../types'

export interface StoreCoordinates { lat: number; lng: number }

type Dict = Record<string, unknown>

function asDict(v: unknown): Dict | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : null
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/**
 * Coordenadas da loja.
 *
 * O painel grava `coordinates: { latitude, longitude }` (às vezes como texto);
 * cadastros antigos podem estar em GeoJSON puro, `[lng, lat]`. Sem coordenada
 * válida — ou com o 0,0 de formulário vazio — devolve `null` e o mapa não aparece.
 */
export function resolveStoreCoordinates(location: unknown): StoreCoordinates | null {
  const loc = asDict(location)
  if (!loc) return null
  const coords = loc.coordinates

  let lat: number | null = null
  let lng: number | null = null
  if (Array.isArray(coords) && coords.length >= 2) {
    lng = num(coords[0])
    lat = num(coords[1])
  } else {
    const c = asDict(coords)
    if (c) {
      lat = num(c.latitude ?? c.lat)
      lng = num(c.longitude ?? c.lng ?? c.lon)
    }
  }

  if (lat === null || lng === null) return null
  if (lat === 0 && lng === 0) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

/**
 * Endereço em duas linhas: "Rua X, 123 - Compl." e "Bairro, Cidade - UF, CEP".
 * Campos vazios somem sem deixar vírgula sobrando. Sem endereço → `[]`.
 */
export function formatStoreAddress(location: unknown): string[] {
  const a = asDict(asDict(location)?.address)
  if (!a) return []

  const street = str(a.street)
  const number = str(a.number)
  const complement = str(a.complement)
  const neighborhood = str(a.neighborhood)
  const city = str(a.city)
  const state = str(a.state)
  const cep = str(a.postalCode ?? a.cep)

  let first = [street, number].filter(Boolean).join(', ')
  if (complement) first = first ? `${first} - ${complement}` : complement

  const cityState = [city, state].filter(Boolean).join(' - ')
  const second = [neighborhood, cityState, formatCep(cep)].filter(Boolean).join(', ')

  return [first, second].filter(Boolean)
}

function formatCep(cep: string): string {
  const d = cep.replace(/\D/g, '')
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : cep
}

/** Telefone legível: (85) 99999-9999 / (85) 3333-3333. Outros formatos passam como vieram. */
export function formatStorePhone(phone: unknown): string {
  const raw = str(phone)
  let d = raw.replace(/\D/g, '')
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return raw
}

/** Link `tel:` com DDI do Brasil quando o número é nacional. `''` sem telefone. */
export function storePhoneHref(phone: unknown): string {
  let d = str(phone).replace(/\D/g, '')
  if (!d) return ''
  if (d.length === 10 || d.length === 11) d = `55${d}`
  return `tel:+${d}`
}

/** Link "Como chegar": coordenadas quando existem, senão o endereço em texto. */
export function storeMapsHref(coords: StoreCoordinates | null, addressLines: string[]): string {
  const query = coords ? `${coords.lat},${coords.lng}` : addressLines.join(', ')
  if (!query) return ''
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

// ─── Horários ─────────────────────────────────────────────────────────────────

/** Segunda a domingo — ordem da semana comercial. */
const WEEK: Array<{ key: string; label: string; jsDay: number }> = [
  { key: 'monday', label: 'Segunda', jsDay: 1 },
  { key: 'tuesday', label: 'Terça', jsDay: 2 },
  { key: 'wednesday', label: 'Quarta', jsDay: 3 },
  { key: 'thursday', label: 'Quinta', jsDay: 4 },
  { key: 'friday', label: 'Sexta', jsDay: 5 },
  { key: 'saturday', label: 'Sábado', jsDay: 6 },
  { key: 'sunday', label: 'Domingo', jsDay: 0 },
]

export interface ScheduleDay {
  key: string
  label: string
  isToday: boolean
  /** "08:00 – 12:00", em ordem e sem repetição. Vazio = fechado. */
  slots: string[]
}

function hhmm(v: unknown): string {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(str(v))
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

/**
 * Períodos que representam o horário da loja.
 *
 * `api/periods` também traz períodos de disponibilidade de produto ("Café da
 * manhã", "Happy hour"…). O painel marca o da loja com o título "Horário de
 * Funcionamento" (e `type: "Funcionamento"`). Sem nenhum marcado, usa todos —
 * o mesmo critério do `checkBranchOpen`.
 */
export function businessPeriods(periods: Period[]): Period[] {
  const own = periods.filter((p) => {
    const extra = p as Period & { type?: unknown }
    return str(extra.type).toLowerCase() === 'funcionamento'
      || str(p.title).toLowerCase() === 'horário de funcionamento'
  })
  return own.length > 0 ? own : periods
}

/**
 * Grade semanal juntando os períodos de funcionamento da loja.
 *
 * Uma loja pode ter mais de um período (ex.: "Almoço" e "Jantar"); para o
 * cliente o que importa é quando a loja está aberta em cada dia, então os
 * horários de todos entram na mesma linha, ordenados pelo início.
 */
export function weeklySchedule(periods: Period[], now: Date = new Date()): ScheduleDay[] {
  const today = now.getDay()
  const source = businessPeriods(periods)
  return WEEK.map(({ key, label, jsDay }) => {
    const seen = new Set<string>()
    const slots: Array<{ from: string; text: string }> = []
    for (const p of source) {
      for (const s of p.period?.[key] ?? []) {
        if ((s as { disabled?: unknown })?.disabled === true) continue
        const from = hhmm(s?.from)
        const to = hhmm(s?.to)
        if (!from || !to) continue
        const text = `${from} – ${to}`
        if (seen.has(text)) continue
        seen.add(text)
        slots.push({ from, text })
      }
    }
    slots.sort((a, b) => a.from.localeCompare(b.from))
    return { key, label, isToday: jsDay === today, slots: slots.map((s) => s.text) }
  })
}

/** Algum dia tem horário cadastrado? */
export function hasSchedule(days: ScheduleDay[]): boolean {
  return days.some((d) => d.slots.length > 0)
}
