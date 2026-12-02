import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { clampToRadius } from '../lib/geo'

interface Props {
  /** Onde o endereço foi encontrado: o pino nasce aqui e não pode ir além de `limitMeters`. */
  origin: { lat: number; lng: number }
  /** Posição atual do pino (pode ser diferente da origem). */
  value: { lat: number; lng: number }
  limitMeters: number
  onChange: (lat: number, lng: number) => void
}

const PIN = L.divIcon({
  className: '',
  html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
    <path d="M17 0C7.6 0 0 7.6 0 17c0 12.4 17 27 17 27s17-14.6 17-27C34 7.6 26.4 0 17 0z" fill="var(--color-brand, #c8131b)"/>
    <circle cx="17" cy="17" r="6.5" fill="#fff"/></svg>`,
  iconSize: [34, 44],
  iconAnchor: [17, 44],
})

/**
 * Mini-mapa do endereço de entrega: o cliente arrasta o pino até a porta de
 * casa. O pino não sai do raio permitido (depende da precisão do endereço).
 */
export default function DeliveryPinMap({ origin, value, limitMeters, onChange }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const marker = useRef<L.Marker | null>(null)
  const change = useRef(onChange)
  useEffect(() => { change.current = onChange }, [onChange])

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, { center: [value.lat, value.lng], zoom: 17, zoomControl: true, attributionControl: true })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map)
    L.circle([origin.lat, origin.lng], { radius: limitMeters, color: '#71717a', weight: 1, dashArray: '5 6', fill: false, interactive: false }).addTo(map)

    const m = L.marker([value.lat, value.lng], { draggable: true, icon: PIN, autoPan: true }).addTo(map)
    m.on('drag', () => {
      const p = m.getLatLng()
      const [lat, lng] = clampToRadius([origin.lat, origin.lng], [p.lat, p.lng], limitMeters)
      if (lat !== p.lat || lng !== p.lng) m.setLatLng([lat, lng])
    })
    m.on('dragend', () => {
      const p = m.getLatLng()
      change.current(p.lat, p.lng)
    })
    // Toque no mapa também move o pino (mais fácil no celular)
    map.on('click', (e: L.LeafletMouseEvent) => {
      const [lat, lng] = clampToRadius([origin.lat, origin.lng], [e.latlng.lat, e.latlng.lng], limitMeters)
      m.setLatLng([lat, lng])
      change.current(lat, lng)
    })
    marker.current = m
    // O modal abre com animação: recalcula o tamanho depois que ele assenta
    const t = window.setTimeout(() => map.invalidateSize(), 250)

    return () => { window.clearTimeout(t); map.remove(); marker.current = null }
    // Recria só quando a origem/limite mudam (novo endereço)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin.lat, origin.lng, limitMeters])

  return <div ref={container} className="w-full h-64 rounded-2xl overflow-hidden relative z-0 isolate" style={{ background: 'var(--bg-input)' }} />
}
