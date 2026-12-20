// The road network as the scene and the rules both need it. No Three.js here: move it to src/world/ as it is.
export const ROAD = { laneM: 3.6, shoulderM: 2.2, medianM: 1.8, bankM: 7, deckM: 5.2, greatM: 11, rampM: 70 };
export const half = (r) => r.lanes * ROAD.laneM + (r.lanes > 1 ? ROAD.medianM / 2 : 0) + ROAD.shoulderM; // centre to the edge of the tar
export async function openRoads(base) {
  const net = await (await fetch(base + 'roads.json')).json(), stops = await (await fetch(base + 'stops.json')).json(), CELL = 64, grid = new Map();
  for (const [i, r] of net.roads.entries()) {
    r.i = i; r.half = half(r); r.s = [0]; for (let k = 2; k < r.p.length; k += 2) r.s.push(r.s.at(-1) + Math.hypot(r.p[k] - r.p[k - 2], r.p[k + 1] - r.p[k - 1])); r.len = r.s.at(-1);
    for (let k = 0; k < r.p.length - 2; k += 2) { const [ax, az, bx, bz] = r.p.slice(k, k + 4), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 32), seen = new Set();
      for (let j = 0; j <= n; j++) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const key = (Math.floor((ax + (bx - ax) * j / n) / CELL) + u) + '_' + (Math.floor((az + (bz - az) * j / n) / CELL) + v); if (!seen.has(key)) { seen.add(key); (grid.get(key) ?? grid.set(key, []).get(key)).push([r, k]); } } }
  }
  /** Nearest road within about 64 m: { r, s metres along, d metres from the middle, side -1 left +1 right } or null */
  const near = (x, z) => { let best = null, bd = 80; for (const [r, k] of grid.get(Math.floor(x / CELL) + '_' + Math.floor(z / CELL)) || []) { const ax = r.p[k], az = r.p[k + 1], dx = r.p[k + 2] - ax, dz = r.p[k + 3] - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; best = { r, s: r.s[k / 2] + t * Math.sqrt(L2), d, side: Math.sign(dx * (z - az) - dz * (x - ax)) || 1 }; } } return best; };
  /** A spot on a road: where it is and which way it runs */
  const point = (r, s, off = 0) => { s = Math.max(0, Math.min(r.len, s)); let k = 0, hi = r.s.length - 2; while (k < hi) { const m = (k + hi + 1) >> 1; if (r.s[m] <= s) k = m; else hi = m - 1; } const t = (s - r.s[k]) / (r.s[k + 1] - r.s[k] || 1), ax = r.p[k * 2], az = r.p[k * 2 + 1], dx = r.p[k * 2 + 2] - ax, dz = r.p[k * 2 + 3] - az, L = Math.hypot(dx, dz) || 1; return { x: ax + dx * t - dz / L * off, z: az + dz * t + dx / L * off, yaw: Math.atan2(dx, dz) }; };
  /** Metres the road is lifted: 0 on the ground, up to the deck of a bridge. The great bridges stand higher, so launches pass under. */
  const deck = (r, s) => { let h = 0; for (const [a, b] of r.bridges) { const great = b - a > 400, o = s < a ? a - s : s > b ? s - b : 0, u = Math.max(0, 1 - o / (great ? ROAD.rampM * 2.4 : ROAD.rampM)); h = Math.max(h, u * u * (3 - 2 * u) * (great ? ROAD.greatM : ROAD.deckM)); } return h; };
  /** So many metres out of a stop on the way to another, through as many junctions as it takes */
  const way = (from, to) => { const D = new Map([[from, 0]]), prev = new Map(), todo = new Set([from]); while (todo.size) { let u = -1, b = 1e18; for (const n of todo) if (D.get(n) < b) (b = D.get(n)), (u = n); todo.delete(u); if (u === to) break; for (const r of net.roads) if (r.a === u || r.b === u) { const v = r.a === u ? r.b : r.a, d = b + r.len; if (d < (D.get(v) ?? 1e18)) D.set(v, d), prev.set(v, r), todo.add(v); } } const out = []; for (let n = to; n !== from; ) { const r = prev.get(n); if (!r) return []; out.unshift([r, r.b === n]); n = r.b === n ? r.a : r.b; } return out; };
  const at = (id, along, off, toward) => { const f = stops.find((q) => q.id === id), t = stops.find((q) => q.id === toward); let left = along; for (const [r, fwd] of way(f.node, t.node)) { if (left < r.len) { const s = fwd ? left : r.len - left; return { ...point(r, s, off), r, s }; } left -= r.len; } };
  return { net, stops, near, point, deck, way, at };
}
