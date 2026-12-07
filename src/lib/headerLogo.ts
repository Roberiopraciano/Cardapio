/**
 * Logo do cabeçalho do cardápio — a primeira preenchida vence:
 *   1. `branch.settingsWeb.logo`      — "Logo do cabeçalho" do Config. Cardápio da unidade
 *   2. `company.settingsTotem.logo`   — campo legado (antes era o único lido)
 *   3. `company.settings.icon512`     — logo/ícone da franquia (o painel a mostra como logo)
 *
 * `settings.headerLogo` fica de fora de propósito: nos dados, a mesma imagem foi
 * copiada para franquias diferentes, então não é confiável como logo própria.
 */
type Settings = Record<string, unknown> | undefined | null

function str(settings: Settings, key: string): string | undefined {
  const v = settings?.[key]
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

export function resolveHeaderLogo(
  branchWeb: Settings,
  companyTotem: Settings,
  companySettings: Settings,
): string | undefined {
  return str(branchWeb, 'logo') ?? str(companyTotem, 'logo') ?? str(companySettings, 'icon512')
}
