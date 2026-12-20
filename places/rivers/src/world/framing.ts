import { CAMERA } from '../tuning'
import { World, clamp } from './world'
import { Boat, sizes } from '../sim/boat'

export function follow(
  frame: { view: number; cx: number; cz: number },
  w: World,
  x: number,
  z: number,
  b: Boat,
  dt: number,
) {
  // Estimate bank-to-bank width with six opposed probes. Only zoom in
  // if both banks are close. A single nearby bank just shifts the target.
  let ax = 0,
    az = 0,
    total = 0,
    wide = true,
    width = Infinity
  for (let i = 0; i < 12; i++) {
    const u = Math.sin((i * Math.PI) / 6),
      v = Math.cos((i * Math.PI) / 6)
    if (i < 6) {
      const reach = CAMERA.channelProbeM
      const left = w.shore(x - u * reach, z - v * reach),
        right = w.shore(x + u * reach, z + v * reach)
      if (left < 0 && right < 0) width = Math.min(width, 2 * reach + left + right)
    }
    const s = clamp(w.shore(x + u * 45, z + v * 45) / 40)
    ax += u * s
    az += v * s
    total += s
    if (w.shore(x + u * 115, z + v * 115) < 30) wide = false
  }
  const k = 1 - Math.exp(-dt * CAMERA.followPerS),
    d = Math.min(CAMERA.leanM, Math.max(10, total * 3)) / Math.max(3, Math.hypot(ax, az))
  const normal = clamp(
    width * CAMERA.channelRatio,
    Math.min(CAMERA.viewM, Math.max(CAMERA.channelM, sizes[b.key].l * 3)),
    CAMERA.viewM,
  )
  frame.view +=
    ((b.cruising && normal === CAMERA.viewM ? (wide ? CAMERA.wideM : CAMERA.cruiseM) : normal) - frame.view) *
    k
  const advance = Math.min(frame.view * 0.18, b.speed * 0.85)
  frame.cx += (x + ax * d + advance * Math.sin(b.yaw) - frame.cx) * k
  frame.cz += (z + az * d + advance * Math.cos(b.yaw) - frame.cz) * k
}
