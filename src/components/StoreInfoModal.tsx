import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import type { Branch, Period } from '../types'
import {
  formatStoreAddress, formatStorePhone, hasSchedule, resolveStoreCoordinates,
  storeMapsHref, storePhoneHref, weeklySchedule,
} from '../lib/storeInfo'

/** Leaflet só baixa quando o cliente abre o modal (o mapa fica na aba Sobre). */
const StoreLocationMap = lazy(() => import('./StoreLocationMap'))

interface Props {
  open: boolean
  onClose: () => void
  branch: Branch | null
  periods: Period[]
}

type Tab = 'about' | 'hours'

/**
 * Informações da loja: aba "Sobre" (endereço, telefone e mapa) e aba
 * "Horários" (grade semanal dos períodos de funcionamento).
 *
 * Mesmo esqueleto do `ConfirmModal`: portal no `body` (o cabeçalho é sticky
 * com z-index), folha que sobe no celular e card centralizado no desktop,
 * Esc e toque fora fecham.
 */
export default function StoreInfoModal({ open, ...props }: Props) {
  // Montado só quando abre: cada abertura começa na aba "Sobre".
  return open ? <StoreInfoSheet {...props} /> : null
}

function StoreInfoSheet({ onClose, branch, periods }: Omit<Props, 'open'>) {
  const [tab, setTab] = useState<Tab>('about')

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const address = useMemo(() => formatStoreAddress(branch?.location), [branch?.location])
  const coords = useMemo(() => resolveStoreCoordinates(branch?.location), [branch?.location])
  const phone = formatStorePhone(branch?.phone)
  const phoneHref = storePhoneHref(branch?.phone)
  const mapsHref = storeMapsHref(coords, address)
  const schedule = useMemo(() => weeklySchedule(periods), [periods])
  const legacyHours = branch?.settingsWeb?.businessHours ?? []

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(2px)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Informações da loja"
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90vh]"
        style={{
          background: 'var(--bg-card)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          animation: 'store-info-in .25s cubic-bezier(.4,0,.2,1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes store-info-in {
            from { transform: translateY(24px); opacity: 0 }
            to   { transform: translateY(0);    opacity: 1 }
          }
        `}</style>

        {/* Topo: nome + fechar */}
        <div className="px-5 pt-4 pb-3 flex items-center gap-3">
          <h2 className="flex-1 min-w-0 text-base font-bold truncate" style={{ color: 'var(--text-hi)' }}>
            {branch?.name}
          </h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--bg-page)', color: 'var(--text-lo)' }}
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        {/* Abas */}
        <div className="px-5 flex gap-6 border-b" style={{ borderColor: 'var(--border)' }} role="tablist">
          {([['about', 'Sobre'], ['hours', 'Horários']] as const).map(([id, label]) => {
            const active = tab === id
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className="pb-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors"
                style={{
                  color: active ? 'var(--color-brand)' : 'var(--text-lo)',
                  borderColor: active ? 'var(--color-brand)' : 'transparent',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="px-5 py-4 overflow-y-auto">
          {tab === 'about' ? (
            <div className="flex flex-col gap-4">
              <InfoRow icon="location" title="Endereço">
                {address.length > 0
                  ? address.map((line) => <p key={line}>{line}</p>)
                  : <p>Endereço não informado</p>}
              </InfoRow>

              {phone && (
                <InfoRow icon="phone" title="Telefone">
                  {phoneHref
                    ? <a href={phoneHref} className="font-semibold" style={{ color: 'var(--color-brand)' }}>{phone}</a>
                    : <p>{phone}</p>}
                </InfoRow>
              )}

              {coords && (
                <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)', height: 200 }}>
                  <Suspense fallback={<div className="w-full h-full animate-pulse" style={{ background: 'var(--bg-page)' }} />}>
                    <StoreLocationMap coords={coords} />
                  </Suspense>
                </div>
              )}

              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 rounded-xl text-white font-semibold text-sm text-center flex items-center justify-center gap-2"
                  style={{ backgroundColor: 'var(--color-brand)' }}
                >
                  <Icon name="location" size={13} />
                  Como chegar
                </a>
              )}
            </div>
          ) : (
            <div className="flex flex-col">
              {hasSchedule(schedule) ? (
                schedule.map((d) => (
                  <div
                    key={d.key}
                    className="flex items-start justify-between gap-4 py-2.5 border-b last:border-b-0 text-sm"
                    style={{ borderColor: 'var(--border)', color: d.isToday ? 'var(--text-hi)' : 'var(--text-lo)' }}
                  >
                    <span className={d.isToday ? 'font-bold' : ''}>
                      {d.label}
                      {d.isToday && (
                        <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded-full text-white align-middle"
                          style={{ backgroundColor: 'var(--color-brand)' }}>
                          Hoje
                        </span>
                      )}
                    </span>
                    <span className={`text-right ${d.isToday ? 'font-bold' : ''}`}>
                      {d.slots.length > 0
                        ? d.slots.map((s) => <span key={s} className="block">{s}</span>)
                        : 'Fechado'}
                    </span>
                  </div>
                ))
              ) : legacyHours.length > 0 ? (
                legacyHours.map((h, i) => (
                  <div key={i} className="flex justify-between gap-4 py-2.5 border-b last:border-b-0 text-sm"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-lo)' }}>
                    <span>{h.label || 'Todos os dias'}</span>
                    <span>{h.open} – {h.close}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm py-4 text-center" style={{ color: 'var(--text-lo)' }}>
                  Horários não informados
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function InfoRow({ icon, title, children }: { icon: 'location' | 'phone'; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ background: 'var(--bg-page)', color: 'var(--color-brand)' }}>
        <Icon name={icon} size={13} />
      </span>
      <div className="min-w-0 text-sm leading-relaxed" style={{ color: 'var(--text-lo)' }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ color: 'var(--text-hi)' }}>{title}</p>
        {children}
      </div>
    </div>
  )
}
