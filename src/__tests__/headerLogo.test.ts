import { describe, it, expect } from 'vitest'
import { resolveHeaderLogo } from '../lib/headerLogo'

describe('logo do cabeçalho do cardápio', () => {
  it('a logo do Config. Cardápio da unidade vence todas', () => {
    expect(resolveHeaderLogo({ logo: 'https://u/logo.png' }, { logo: 'https://c/legado.png' }, { icon512: 'https://c/icon.png' }))
      .toBe('https://u/logo.png')
  })

  it('sem logo na unidade, mantém o campo legado settingsTotem.logo', () => {
    expect(resolveHeaderLogo({ logo: '' }, { logo: 'https://c/legado.png' }, { icon512: 'https://c/icon.png' }))
      .toBe('https://c/legado.png')
  })

  it('sem nenhuma das duas, usa o icon512 da franquia', () => {
    expect(resolveHeaderLogo(undefined, {}, { icon512: 'https://c/icon.png', headerLogo: 'https://c/header.png' }))
      .toBe('https://c/icon.png')
  })

  it('não usa headerLogo e devolve undefined sem logo', () => {
    expect(resolveHeaderLogo(undefined, undefined, { headerLogo: 'https://c/header.png', icon512: '  ' })).toBeUndefined()
  })
})
