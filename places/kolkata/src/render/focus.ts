import { T } from '../tuning'
import type { World, Point } from '../world'
export function focus(w: World, c: Point, open: boolean, size: number, aspect: number) {
  let best = -Infinity,
    ox = 0,
    oz = 0
  const W = size * aspect,
    H = size * Math.sqrt(3)
  for (let x = -10; x <= 10; x += 2)
    for (let z = -10; z <= 10; z += 2) {
      if (open && (x + z < -2 || x + z > 4)) continue
      if (Math.hypot(x, z) > (open ? Math.min(size * 0.43, T.leanM) : T.leanM) || Math.abs(x - z) > W * 0.46)
        continue
      let score = 0
      for (let i = -5; i <= 5; i++)
        for (let j = -5; j <= 5; j++) {
          const u = i * W * 0.064,
            v = j * H * 0.064
          if (w.open(c.x + x + v + u, c.z + z + v - u)) score++
        }
      score -= 0.025 * (x * x + z * z)
      if (score > best) {
        best = score
        ox = x
        oz = z
      }
    }
  return { ox, oz }
}
