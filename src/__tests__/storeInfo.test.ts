import { describe, expect, it } from 'vitest'
import {
  formatStoreAddress, formatStorePhone, hasSchedule, resolveStoreCoordinates,
  storeMapsHref, storePhoneHref, weeklySchedule,
} from '../lib/storeInfo'
import type { Period } from '../types'

describe('resolveStoreCoordinates', () => {
  it('lê o formato do painel, inclusive com texto', () => {
    expect(resolveStoreCoordinates({ coordinates: { latitude: '-3.73', longitude: '-38.52' } }))
      .toEqual({ lat: -3.73, lng: -38.52 })
  })

  it('lê GeoJSON [lng, lat]', () => {
    expect(resolveStoreCoordinates({ type: 'Point', coordinates: [-38.52, -3.73] }))
      .toEqual({ lat: -3.73, lng: -38.52 })
  })

  it('ignora vazio, 0,0 e valores fora do globo', () => {
    expect(resolveStoreCoordinates(undefined)).toBeNull()
    expect(resolveStoreCoordinates({ coordinates: { latitude: '', longitude: '' } })).toBeNull()
    expect(resolveStoreCoordinates({ coordinates: { latitude: 0, longitude: 0 } })).toBeNull()
    expect(resolveStoreCoordinates({ coordinates: { latitude: 200, longitude: 10 } })).toBeNull()
  })
})

describe('formatStoreAddress', () => {
  it('monta duas linhas sem vírgulas sobrando', () => {
    expect(formatStoreAddress({
      address: {
        street: 'Av. Beira Mar', number: '100', complement: 'Loja 2',
        neighborhood: 'Meireles', city: 'Fortaleza', state: 'CE', postalCode: '60165121',
      },
    })).toEqual(['Av. Beira Mar, 100 - Loja 2', 'Meireles, Fortaleza - CE, 60165-121'])
  })

  it('pula campos vazios', () => {
    expect(formatStoreAddress({ address: { street: 'Rua A', city: 'Eusébio', number: '', state: null } }))
      .toEqual(['Rua A', 'Eusébio'])
  })

  it('sem endereço devolve lista vazia', () => {
    expect(formatStoreAddress({})).toEqual([])
    expect(formatStoreAddress(null)).toEqual([])
  })
})

describe('telefone', () => {
  it('formata celular e fixo', () => {
    expect(formatStorePhone('85999998888')).toBe('(85) 99999-8888')
    expect(formatStorePhone('+55 (85) 3333-4444')).toBe('(85) 3333-4444')
    expect(formatStorePhone('')).toBe('')
  })

  it('gera link tel com DDI', () => {
    expect(storePhoneHref('(85) 99999-8888')).toBe('tel:+5585999998888')
    expect(storePhoneHref(undefined)).toBe('')
  })
})

describe('storeMapsHref', () => {
  it('prefere coordenadas e cai para o endereço', () => {
    expect(storeMapsHref({ lat: -3.7, lng: -38.5 }, ['Rua A'])).toContain('query=-3.7%2C-38.5')
    expect(storeMapsHref(null, ['Rua A, 1', 'Fortaleza'])).toContain('query=Rua%20A%2C%201%2C%20Fortaleza')
    expect(storeMapsHref(null, [])).toBe('')
  })
})

describe('weeklySchedule', () => {
  const periods = [
    { _id: '1', branch: 'b', title: 'Jantar', period: { monday: [{ from: '18:00', to: '23:00' }] } },
    {
      _id: '2', branch: 'b', title: 'Almoço',
      period: { monday: [{ from: '11:00', to: '15:00' }, { from: '18:00', to: '23:00' }], sunday: [{ from: '8:00', to: '12:00' }] },
    },
  ] as Period[]

  it('junta os períodos por dia, em ordem e sem repetir', () => {
    const days = weeklySchedule(periods, new Date(2026, 11, 7)) // segunda
    expect(days.map((d) => d.label)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])
    expect(days[0]).toMatchObject({ isToday: true, slots: ['11:00 – 15:00', '18:00 – 23:00'] })
    expect(days[1].slots).toEqual([])
    expect(days[6].slots).toEqual(['08:00 – 12:00'])
    expect(hasSchedule(days)).toBe(true)
  })

  it('usa só o horário de funcionamento quando existe e ignora horário desativado', () => {
    const days = weeklySchedule([
      { _id: '3', branch: 'b', title: 'Café da manhã', period: { tuesday: [{ from: '07:00', to: '10:00' }] } },
      {
        _id: '4', branch: 'b', title: 'Horário de Funcionamento',
        period: { tuesday: [{ from: '10:00', to: '22:00' }, { from: '23:00', to: '23:59', disabled: true }] },
      },
    ] as Period[], new Date(2026, 11, 8))
    expect(days[1]).toMatchObject({ isToday: true, slots: ['10:00 – 22:00'] })
  })

  it('sem períodos não tem grade', () => {
    expect(hasSchedule(weeklySchedule([]))).toBe(false)
  })
})
