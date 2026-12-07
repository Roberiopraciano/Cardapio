import { describe, it, expect } from 'vitest'
import { normalizeColor, resolveThemeSettings } from '../lib/theme'

const brandOf = (...args: Parameters<typeof resolveThemeSettings>) =>
  resolveThemeSettings(...args).primaryColor

describe('cor primária do cardápio', () => {
  it('o campo novo (settingsWeb.primaryColor) vence as cores legadas', () => {
    expect(brandOf({ primaryColor: '#112233' }, { primaryColor: '#f81b1b' }, { primaryColor: '#cad106' })).toBe('#112233')
  })

  it('sem o campo novo, a cor legada da unidade vence a da franquia', () => {
    expect(brandOf({}, { primaryColor: '#f81b1b' }, { primaryColor: '#cad106' })).toBe('#f81b1b')
  })

  it('cor vazia na franquia não apaga a da unidade (bug do verde padrão)', () => {
    expect(brandOf(undefined, { primaryColor: '#ff0000' }, { primaryColor: '' })).toBe('#ff0000')
  })

  it('campo novo vazio ou inválido cai na cor legada', () => {
    expect(brandOf({ primaryColor: '  ' }, { primaryColor: '#ee9191' }, {})).toBe('#ee9191')
    expect(brandOf({ primaryColor: 'xyz' }, {}, { primaryColor: '#2a5a7e' })).toBe('#2a5a7e')
  })

  it('só a franquia com cor: continua valendo (quem usava só o campo antigo não quebra)', () => {
    expect(brandOf(undefined, undefined, { primaryColor: '#E52424' })).toBe('#e52424')
  })

  it('ainda lê os nomes legados alternativos', () => {
    expect(brandOf(undefined, { brandColor: '#0a0b0c' }, undefined)).toBe('#0a0b0c')
  })

  it('sem nenhuma cor válida deixa o padrão do tema decidir', () => {
    expect(brandOf(undefined, undefined, undefined)).toBeUndefined()
  })

  it('mantém o fundo da franquia/unidade como antes', () => {
    const s = resolveThemeSettings({}, { backgroundColor: '#111111' }, {})
    expect(s.backgroundColor).toBe('#111111')
  })

  it('aceita #AARRGGBB do seletor do painel, ignorando o alpha', () => {
    expect(normalizeColor('#FFE53935')).toBe('#e53935')
    expect(brandOf({ primaryColor: '#80E53935' }, {}, {})).toBe('#e53935')
  })
})
