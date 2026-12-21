import type { Region } from '../world/types'
export function focus(
  r: Region,
  x: number,
  z: number,
  mode: string,
  view: number,
  level: number,
  at = { x: 0, z: 0 },
) {
  const boat = mode === 'sampan' || mode === 'lighter'
  const edge = r.edge(x, z, level),
    sign = boat ? 1 : -1
  const lean = Math.max(0, view * 0.59 - edge * sign) * 0.85
  if ((boat || mode === 'foot' || mode === 'truck' || mode === 'bike') && lean > 0 && edge * sign >= 0) {
    const gx = r.edge(x + 8, z, level) - r.edge(x - 8, z, level),
      gz = r.edge(x, z + 8, level) - r.edge(x, z - 8, level)
    const k = (sign * lean) / Math.max(1, Math.hypot(gx, gz))
    x += gx * k
    z += gz * k
  }
  at.x = x
  at.z = z
  return at
}
