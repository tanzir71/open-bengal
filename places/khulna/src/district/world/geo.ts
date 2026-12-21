// Real longitude and latitude to game metres and back, for Jonaki. The same lens as handover/tools/map/lens.py, in JavaScript.
// Countryside: 1 game m = 10 real m. Around each of the 17 places a lens opens the map to about 1 : 3.3 at its centre and gives the room back by its edge.
// Open Bengal uses this to place Khulna on its own map and to hand the player over at the right spot. Pure, no Three.js.
// lens comes from public/khulna/world/manifest.json: { corner, mPerDeg, scale, core, centres, radii, size }.
export function makeGeo(lens: {
  corner: { lon: number; lat: number }
  mPerDeg: number[]
  scale: number
  core: number
  centres: number[][]
  radii: number[]
  size: number[]
}) {
  const {
    corner,
    mPerDeg: [MX, MZ],
    scale: S,
    core,
    centres: C,
    radii: R,
  } = lens
  const sm = (t: number) => {
    t = Math.min(1, Math.max(0, t))
    return t * t * (3 - 2 * t)
  }
  const raw = (lon: number, lat: number) => [((lon - corner.lon) * MX) / S, ((corner.lat - lat) * MZ) / S]
  /** game metres -> unlensed map metres */
  const toRaw = (x: number, z: number) => {
    let X = x,
      Z = z
    for (let i = 0; i < C.length; i++) {
      const dx = x - C[i][0],
        dz = z - C[i][1],
        d = Math.hypot(dx, dz),
        f = (1 - core) * (sm(d / R[i]) - 1)
      X += f * dx
      Z += f * dz
    }
    return [X, Z]
  }
  return {
    /** game metres -> [lon, lat] */
    toLonLat(x: number, z: number) {
      const [X, Z] = toRaw(x, z)
      return [corner.lon + (X * S) / MX, corner.lat - (Z * S) / MZ]
    },
    /** [lon, lat] -> game metres. Damped fixed-point steps, the same as lens.py; outside every lens nothing moves */
    toGame(lon: number, lat: number) {
      const [X, Z] = raw(lon, lat)
      if (!C.some(([cx, cz], i) => Math.hypot(X - cx, Z - cz) < R[i])) return [X, Z]
      let x = X,
        z = Z
      for (let k = 0; k < 60; k++) {
        const [a, b] = toRaw(x, z)
        x += 0.6 * (X - a)
        z += 0.6 * (Z - b)
      }
      return [x, z]
    },
    /** real metres per game metre here: about 3.3 at a place centre, 10 in the countryside */
    scaleAt(x: number, z: number) {
      const e = 0.5,
        [a, b] = toRaw(x - e, z),
        [c, d] = toRaw(x + e, z)
      return (Math.hypot(c - a, d - b) / (2 * e)) * S
    },
    /** inside the game map at all. Whether a point may be entered is the ground plane's business: ids over 127 are drawn, never entered */
    inMap(x: number, z: number) {
      return x >= 0 && z >= 0 && x < lens.size[0] && z < lens.size[1]
    },
  }
}
