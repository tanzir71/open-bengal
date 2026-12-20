import * as THREE from 'three'
import * as W from '../world'
type Placer = (name: string, x: number, z: number, deg: number, scale: number, y: number) => THREE.Group
export function hanging({ thing, scene, level }: { thing: Placer; scene: THREE.Group; level: number }) {
  const x = 3388,
    z = 8204
  let best = { L: Infinity, r: 0, p: 0, q: 0 }
  for (let d = 0; d < 180; d += 4) {
    const r = (d * Math.PI) / 180,
      go = (s: number) => {
        for (let m = 0; m < 60; m++)
          if (W.shore(x + Math.sin(r) * m * s, z + Math.cos(r) * m * s, level) < -3) return m
        return 99
      },
      p = go(1),
      q = go(-1)
    if (!best || p + q < best.L) best = { L: p + q, r, p, q }
  }
  const at = (f: number): [number, number] => {
      const m = -best.q + best.L * f
      return [x + Math.sin(best.r) * m, z + Math.cos(best.r) * m]
    },
    A = at(0),
    ry = (best.r * 180) / Math.PI,
    n = Math.max(3, Math.round(best.L / 6)),
    y = level > 0.93 ? -0.8 : 1.5 + W.lift(level)
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n,
      o = thing('hanging_span', ...at(f), ry, 1, y + 0.9 * (2 * f - 1) ** 2)
    o.scale.z = best.L / n / 6
  }
  for (const f of [0.16, 0.84]) thing('hanging_tower', ...at(f), ry, 1, y - 1.6)
  const nx = Math.cos(best.r),
    nz = -Math.sin(best.r)
  for (const s of [1.2, -1.2]) {
    const P = (f: number, h: number) => {
        const p = at(f)
        return new THREE.Vector3(p[0] + nx * s, h, p[1] + nz * s)
      },
      pts = [P(-0.02, y + 0.6)]
    for (let i = 0; i <= 20; i++) {
      const u = i / 20
      pts.push(P(0.16 + 0.68 * u, y + 6.2 - 4.9 * 4 * u * (1 - u)))
    }
    pts.push(P(1.02, y + 0.6))
    scene.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.09, 5),
        new THREE.MeshBasicMaterial({ color: '#d4d8d0' }),
      ),
    )
  }
}
