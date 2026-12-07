import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { StoreCoordinates } from '../lib/storeInfo'

const PIN = L.divIcon({
  className: '',
  html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
    <path d="M17 0C7.6 0 0 7.6 0 17c0 12.4 17 27 17 27s17-14.6 17-27C34 7.6 26.4 0 17 0z" fill="var(--color-brand, #c8131b)"/>
    <circle cx="17" cy="17" r="6.5" fill="#fff"/></svg>`,
  iconSize: [34, 44],
  iconAnchor: [17, 44],
})

/**
 * Mapa da localização da loja, só para ver: pino fixo, sem arrastar.
 * O scroll da roda fica desligado para não prender a rolagem do modal.
 */
export default function StoreLocationMap({ coords }: { coords: StoreCoordinates }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, {
      center: [coords.lat, coords.lng],
      zoom: 16,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map)
    L.marker([coords.lat, coords.lng], { icon: PIN, interactive: false }).addTo(map)
    // O modal anima a entrada: recalcula o tamanho depois que ele assenta
    const t = setTimeout(() => map.invalidateSize(), 300)
    return () => { clearTimeout(t); map.remove() }
  }, [coords.lat, coords.lng])

  return <div ref={container} className="w-full h-full" style={{ zIndex: 0 }} />
}
