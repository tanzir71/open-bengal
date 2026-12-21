// Real longitude and latitude to game metres and back, for High Water. The same lens as handover/tools/map/lens.py, in JavaScript.
// Inside 2.65 km of the port quay the map is at true size. A ring outside gives the room back, then 1 game m = 3 real m.
// open-bengal uses this to place the district on its own map and to hand the player over at the right spot. Pure, no Three.js.
export function makeGeo(lens) {
  const {
      corner,
      centre,
      scale: S,
      flatM,
      share,
      shift,
      mPerDeg: [MX, MZ],
    } = lens,
    core = 1 / S,
    R = flatM / share
  const raw = (lon, lat) => [((lon - corner.lon) * MX) / S, ((corner.lat - lat) * MZ) / S],
    [CX, CZ] = raw(centre.lon, centre.lat)
  const sm = (t) => {
      t = Math.min(1, Math.max(0, t))
      return t * t * (3 - 2 * t)
    },
    g = (t) => core + (1 - core) * sm((t - share) / (1 - share))
  const fwd = (d) => (d < R ? d * g(d / R) : d) // game radius -> unlensed radius
  const inv = (D) => {
    let lo = 0,
      hi = Math.max(D, R)
    for (let i = 0; i < 48; i++) {
      const m = (lo + hi) / 2
      if (fwd(m) < D) lo = m
      else hi = m
    }
    return (lo + hi) / 2
  }
  return {
    /** game metres -> [lon, lat] */
    toLonLat(x, z) {
      const dx = x - shift[0] - CX,
        dz = z - shift[1] - CZ,
        d = Math.hypot(dx, dz),
        k = d > 0 ? fwd(d) / d : core,
        X = CX + dx * k,
        Z = CZ + dz * k
      return [corner.lon + (X * S) / MX, corner.lat - (Z * S) / MZ]
    },
    /** [lon, lat] -> game metres */
    toGame(lon, lat) {
      const [X, Z] = raw(lon, lat),
        dx = X - CX,
        dz = Z - CZ,
        D = Math.hypot(dx, dz),
        k = D > 0 ? inv(D) / D : 1 / core
      return [CX + dx * k + shift[0], CZ + dz * k + shift[1]]
    },
    /** real metres a game metre here: [across the ring, along it]. 1 in the port */
    scaleAt(x, z) {
      const d = Math.hypot(x - shift[0] - CX, z - shift[1] - CZ),
        e = 1e-3
      return d < R ? [((fwd(d + e) - fwd(d)) / e) * S, g(d / R) * S] : [S, S]
    },
  }
}
