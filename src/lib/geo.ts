/** Distância em metros entre dois pontos [lat, lng] (Haversine). */
export function distanceMeters(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

/**
 * Mantém `point` a no máximo `limitMeters` de `origin`: fora disso, devolve o
 * ponto da borda na mesma direção (aproximação plana, ótima para alguns km).
 */
export function clampToRadius(origin: [number, number], point: [number, number], limitMeters: number): [number, number] {
  const d = distanceMeters(origin, point)
  if (d <= limitMeters || d === 0) return point
  const f = limitMeters / d
  return [origin[0] + (point[0] - origin[0]) * f, origin[1] + (point[1] - origin[1]) * f]
}
