// From reference/missions/lens.js
// Game metres to real longitude and latitude, and back. A port of handover/tools/map/lens.py, for the parts of the game
// that need the real globe: the chart's grid, and Open Bengal's adapter, which stands the player on the country map.
// Countryside: 1 game metre = 10 real metres. Around each of the 21 places a lens opens the map to about 1 : 3.3 at its centre.
// x grows east, z grows south, (0, 0) is the north-west corner at 88.030 E, 25.250 N. No Three.js, no browser calls.
export const LENS = {
  lon0: 88.03,
  lat0: 25.25,
  mx: 111320 * Math.cos((24.65 * Math.PI) / 180),
  mz: 110780,
  scale: 10,
  core: 1 / 3,
  rmax: 900,
  world: [10240, 13312],
}

const smooth = (t: number) => {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}

/** The 21 place centres the map was baked with, from handover/tools/map/places_in.json. Keys and order match places.json. */
export const CENTRES = [
  ['rajshahi', 88.6, 24.366],
  ['baneshwar', 88.7546, 24.3672],
  ['puthia', 88.838, 24.364],
  ['charghat', 88.7506, 24.2819],
  ['bagha', 88.8361, 24.1919],
  ['natore', 88.9867, 24.4132],
  ['mohanpur', 88.6476, 24.5475],
  ['godagari', 88.3285, 24.4582],
  ['tanore', 88.5761, 24.5891],
  ['amnura', 88.3988, 24.6273],
  ['chapai', 88.2708, 24.5954],
  ['shibganj', 88.1583, 24.6814],
  ['kansat', 88.1702, 24.7266],
  ['sona_masjid', 88.1433, 24.8136],
  ['bholahat', 88.2186, 24.9435],
  ['rohanpur', 88.3195, 24.8207],
  ['nachole', 88.4235, 24.7289],
  ['niamatpur', 88.5785, 24.826],
  ['porsha', 88.4551, 25.0246],
  ['sapahar', 88.5901, 25.1258],
  ['naogaon', 88.9445, 24.8073],
]

/** places: anything with lon and lat, places.json by default. The lens must use the same centres the map was baked with. */
export function makeLens(places = CENTRES.map(([key, lon, lat]) => ({ key, lon, lat }))) {
  const L = LENS,
    raw = (lon: number, lat: number) => [((lon - L.lon0) * L.mx) / L.scale, ((L.lat0 - lat) * L.mz) / L.scale]
  const C = places.map((p) => raw(+p.lon, +p.lat))
  const R = C.map(([x, z], i) =>
    Math.min(
      L.rmax,
      0.98 * Math.min(...C.filter((_, j) => j !== i).map(([a, b]) => Math.hypot(x - a, z - b))),
    ),
  )
  const toRaw = (x: number, z: number) => {
    let X = x,
      Z = z
    for (let i = 0; i < C.length; i++) {
      const dx = x - C[i][0],
        dz = z - C[i][1],
        f = (1 - L.core) * (smooth(Math.hypot(dx, dz) / R[i]) - 1)
      X += f * dx
      Z += f * dz
    }
    return [X, Z]
  }
  /** Game metres to [longitude, latitude]. */
  const toLonLat = (x: number, z: number) => {
    const [X, Z] = toRaw(x, z)
    return [L.lon0 + (X * L.scale) / L.mx, L.lat0 - (Z * L.scale) / L.mz]
  }
  /** [longitude, latitude] to game metres, by damped fixed-point steps. Good to a few centimetres. */
  const toGame = (lon: number, lat: number) => {
    const [X, Z] = raw(lon, lat)
    let x = X,
      z = Z
    for (let k = 0; k < 60; k++) {
      const [a, b] = toRaw(x, z)
      x += 0.6 * (X - a)
      z += 0.6 * (Z - b)
    }
    return [x, z]
  }
  /** Real metres in one game metre here: 10 in the countryside, about 3.3 at a place's centre. */
  const realPerGame = (x: number, z: number) => {
    const [a, b] = toRaw(x, z),
      [c, d] = toRaw(x + 1, z)
    return Math.hypot(c - a, d - b) * L.scale
  }
  return { toLonLat, toGame, realPerGame }
}

/** Ready to use: `lens.toLonLat(run.pose.x, run.pose.z)`. Open Bengal's adapter imports this. */
export const lens = makeLens()
