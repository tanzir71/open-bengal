import { hash, QUAY_Y } from '../world/world.js'
import type { World, Region, XY } from '../world/types'
type Put = (
  name: string,
  x: number,
  y: number,
  z: number,
  angle?: number,
  size?: number,
  tint?: string,
) => void
// Additional dressing is tied to named map features and stable cells.
export function populate(w: World, r: Region, cx: number, cz: number, size: number, dry: Put, wet: Put) {
  const near = (x: number, z: number, pad = 0) =>
    Math.abs(x - cx) < size / 2 + pad && Math.abs(z - cz) < size / 2 + pad
  const land = (key: string, x: number, z: number, angle = 0, height?: number) => {
    if (near(x, z) && r.edge(x, z) < 1) dry(key, x, height ?? r.height(x, z), z, angle)
  }
  const afloat = (key: string, x: number, z: number, angle = 0) => {
    if (near(x, z, 35) && r.edge(x, z) > 1) wet(key, x, 0, z, angle)
  }
  for (const p of w.places) {
    const { x, z } = p
    if (p.key === 'gate') {
      land('bunting', x + 10, z + 5, 0.7)
      land('port_office', x + 40, z - 38, 0.7)
      for (const [i, k] of [
        'helmet',
        'boots',
        'gloves',
        'headlamp',
        'radio',
        'bike',
        'tea',
        'meal',
        'pass',
        'ticket',
        'rope',
      ].entries()) {
        land('item_' + k, x + 12 + i * 1.4, z - 17, 0.6, QUAY_Y + 0.05)
      }
      land('weighbridge', x + 30, z + 16, 0.7)
      land('signal_ball', x + 30, z - 40, 0, QUAY_Y + 13)
      land('signal_cone_up', x + 30, z - 40, 0, QUAY_Y + 11)
      land('signal_cone_down', x + 30, z - 40, 0, QUAY_Y + 9)
    }
    if (p.key === 'mess') {
      land('mess_house', x - 4, z - 4)
      land('date_palm', x - 9, z + 4)
      land('tea_stall', x + 7, z - 6)
      ;['driver', 'tally_clerk_man', 'lasher_b', 'docker_woman', 'rickshaw', 'cng', 'bus'].forEach((k, i) =>
        land(k, x + 2 + i * 3, z + 4, 0.3 * i),
      )
    }
    if (p.key === 'rail') {
      const [ix, iz] = w.port.terminals[0].inland
      for (let i = -3; i < 5; i++) {
        const a = x + ix * 32 - i * 13 * iz,
          b = z + iz * 32 + i * 13 * ix
        land('flat_wagon', a, b, 2.28)
        if (i % 2 === 0) land('container_40', a, b, 2.28, QUAY_Y + 1.45)
      }
      land('forklift', x + ix * 25 - 5, z + iz * 25 + 7)
      land('container_20', x + ix * 24 + 4, z + iz * 24 + 4)
      land('cargo_crate', x + ix * 26 - 3, z + iz * 26 + 4)
    }
    if (p.kind === 'depot') {
      land('godown_warehouse', x - 26, z - 46)
      land('covered_van', x - 7, z)
      land('driver', x - 8, z + 3)
    }
    if (p.kind === 'berth') {
      land('signaller', x, z - 2)
      land('tally_clerk_man', x - 3, z - 2)
      land('forklift', x + 9, z + 10)
      land('lasher_b', x + 1, z - 4)
    }
    if (p.ghat) {
      const { out, x: a, z: b } = p.ghat,
        angle = Math.atan2(out[0], out[1])
      land('ghat_steps', a - 4 * out[0], b - 4 * out[1], angle)
      ;[
        'majhi',
        'majhi_woman',
        'fisherman',
        'passenger',
        'passenger_woman',
        'crewman',
        'pilot',
        'cargo_jute',
        'cargo_crate',
      ].forEach((k, i) =>
        land(k, a - out[0] * 10 + out[1] * (i - 4) * 2, b - out[1] * 10 - out[0] * (i - 4) * 2, angle),
      )
      ;[
        'dingi',
        'engine_nouka',
        'sampan',
        'terminal_pontoon',
        'lighter',
        'passenger_launch',
        'shushuk_dolphin',
      ].forEach((k, i) =>
        afloat(
          k,
          a + out[0] * (16 + i * 6) + out[1] * [-41, -27, -14, 24, 78, -80, -30][i],
          b + out[1] * (16 + i * 6) - out[0] * [-41, -27, -14, 24, 78, -80, -30][i],
          angle + 1.57,
        ),
      )
    }
    if (p.kind === 'anchorage') {
      for (const s of (p as any).ships) afloat('bulk_carrier', s.x, s.z, (s.head * Math.PI) / 180)
      afloat('sea_trawler', x + 65, z)
      afloat('speedboat', x - 31, z - 19)
      afloat('tug', x + 15, z + 35)
    }
    if (p.key === 'bridge') {
      ;['bridge_pier', 'bridge_span_truss', 'bridge_span_girder', 'bridge_pylon_cable'].forEach((k, i) =>
        wetBridge(k, x + i * 32, z),
      )
      function wetBridge(k: string, a: number, b: number) {
        if (near(a, b, 40)) dry(k, a, k === 'bridge_pier' ? 0 : 4, b, Math.PI / 2)
      }
    }
  }
  const boats = [
    'fuel_barge',
    'k_type_ferry',
    'coastal_ship',
    'bulkhead',
    'dredger',
    'dredge_pipe',
    'pilot_launch',
    'tug',
    'lighter',
    'wreck',
    'channel_marker',
    'sea_trawler',
  ]
  w.channel.buoys.forEach(([x, z]: XY, i: number) => {
    afloat(i % 2 ? 'buoy_red' : 'buoy_green', x, z)
    afloat(boats[i], x + 12, z + 28, 1.65)
  })
  for (const b of w.port.berths) {
    const x = (b.a[0] + b.b[0]) / 2,
      z = (b.a[1] + b.b[1]) / 2
    if (!near(x, z, 140)) continue
    for (let i = -60; i <= 60; i += 20)
      wet('fender', x + b.dir[0] * i + b.out[0], 1, z + b.dir[1] * i + b.out[1], Math.atan2(...b.out))
    afloat('tug', x + 85 * b.out[0], z + 85 * b.out[1], Math.atan2(...b.dir))
  }
  for (let i = Math.floor((cx - size / 2) / 24); i <= (cx + size / 2) / 24; i++)
    for (let j = Math.floor((cz - size / 2) / 24); j <= (cz + size / 2) / 24; j++) {
      const h = hash(i, j, 58),
        x = (i + h) * 24,
        z = (j + hash(i, j, 59)) * 24
      if (r.edge(x, z) > 3) {
        if (h < 0.34) afloat(h < 0.1 ? 'drift_log' : h < 0.2 ? 'net_floats' : 'hyacinth_mat', x, z, h * 18)
        continue
      }
      if (r.isPort(x, z) && Number(r.road(x, z)[0]) > 3 && h < 0.53) {
        land(
          [
            'docker',
            'lasher',
            'bollard',
            'cargo_crate',
            'passenger_woman',
            'cargo_jute',
            'tally_clerk',
            'forklift',
          ][Math.floor(h * 15)],
          x,
          z,
          h * 10,
        )
      } else if (r.ground(x, z) === 7 && h < 0.08 && Number(r.road(x, z)[0]) > 12) land('town_block_b', x, z)
    }
}
