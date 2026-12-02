import { describe, expect, it } from 'vitest'
import {
  EMPTY_ADDRESS, EMPTY_DELIVERY_CONFIG, OTHER_NEIGHBORHOOD, allowsOtherNeighborhood, deliveryFeeFor,
  isAddressComplete, missingAddressFields, type DeliveryConfig,
} from '../lib/deliveryAddress'
import { clampToRadius, distanceMeters } from '../lib/geo'

const base = {
  ...EMPTY_ADDRESS, street: 'Rua A', number: '10', district: 'Centro', reference: 'Praça', city: 'Fortaleza', state: 'CE',
}
const hoods = [{ _id: 'a1', name: 'Aldeota', fee: 6 }]

describe('taxa de valor fixo', () => {
  const fixedOnly: DeliveryConfig = { ...EMPTY_DELIVERY_CONFIG, fixedFee: 5 }
  const withList: DeliveryConfig = { ...EMPTY_DELIVERY_CONFIG, neighborhoods: hoods, fixedFee: 5 }

  it('sem lista de bairros vale para qualquer endereço', () => {
    expect(deliveryFeeFor(base, fixedOnly)).toBe(5)
    expect(isAddressComplete(base, fixedOnly)).toBe(true)
  })

  it('com lista: bairro da lista cobra a dele; "Outro bairro" cobra a fixa', () => {
    expect(allowsOtherNeighborhood(withList)).toBe(true)
    expect(deliveryFeeFor({ ...base, neighborhoodId: 'a1' }, withList)).toBe(6)
    expect(deliveryFeeFor({ ...base, neighborhoodId: OTHER_NEIGHBORHOOD }, withList)).toBe(5)
    expect(isAddressComplete({ ...base, neighborhoodId: OTHER_NEIGHBORHOOD }, withList)).toBe(true)
  })

  it('"Outro bairro" sem taxa fixa não fecha o endereço', () => {
    const listOnly: DeliveryConfig = { ...EMPTY_DELIVERY_CONFIG, neighborhoods: hoods }
    expect(allowsOtherNeighborhood(listOnly)).toBe(false)
    expect(missingAddressFields({ ...base, neighborhoodId: OTHER_NEIGHBORHOOD }, listOnly)).toEqual(['district'])
  })
})

describe('modo mapa (mandala)', () => {
  const hex: DeliveryConfig = { ...EMPTY_DELIVERY_CONFIG, mode: 'hex' }

  it('exige o ponto confirmado no mapa', () => {
    expect(missingAddressFields(base, hex)).toEqual(['point'])
    expect(isAddressComplete({ ...base, point: { lat: -3.73, lng: -38.52 } }, hex)).toBe(true)
  })

  it('a taxa vem da cotação, não da lista', () => {
    expect(deliveryFeeFor({ ...base, neighborhoodId: 'a1', point: { lat: -3.73, lng: -38.52 } }, { ...hex, neighborhoods: hoods })).toBe(0)
  })
})

describe('limite de arraste do pino', () => {
  const origin: [number, number] = [-3.7319, -38.5267]

  it('dentro do raio não mexe', () => {
    const p: [number, number] = [-3.7325, -38.5267]
    expect(clampToRadius(origin, p, 900)).toEqual(p)
  })

  it('fora do raio volta para a borda, na mesma direção', () => {
    const far: [number, number] = [-3.7500, -38.5267]  // ~2 km ao sul
    const clamped = clampToRadius(origin, far, 900)
    expect(distanceMeters(origin, clamped)).toBeGreaterThan(880)
    expect(distanceMeters(origin, clamped)).toBeLessThanOrEqual(901)
    expect(clamped[0]).toBeLessThan(origin[0])
  })
})
