// From reference/lookdev/main.js lamps, shots.js stops and src/render/scene.ts batches.
import * as T from 'three'
import type { Scene } from './scene'
import { sights } from './sights'
import { whereOn } from '../sim/ride'
import clothes from '../../public/person/index.json'
import { CROSS, TRAVEL, WORK } from '../road/tuning'
import type { Journey } from '../road/journey'
import { traffic } from '../sim/ride'
const beamMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 u;void main(){float d=u.y;float w=mix(.5,.16,d);float a=smoothstep(w,.0,abs(u.x-.5))*smoothstep(0.,.12,1.-d)*pow(d,1.2);gl_FragColor=vec4(vec3(1.,.9,.66)*a*.42,a);}',
})
export function travelView(j: Journey, scene: Scene) {
  const beam = new T.Mesh(
    new T.PlaneGeometry(TRAVEL.lightWidthM, TRAVEL.lightLengthM).rotateX(-Math.PI / 2).translate(0, 0, 14),
    beamMat,
  )
  beam.renderOrder = 4
  scene.scene.add(beam)
  const parked = sights(scene)
  const b = scene.batches,
    world = scene.world
  const ground = (x: number, z: number) => world.surface(x, z)
  const view = { x: 0, y: 0, z: 0, vx: 0, vz: 0, view: 0 }
  function focus() {
    const p = j.point,
      r = j.ride,
      v = j.moving ? r.v : 0,
      look = j.look ? TRAVEL.lookM : 0
    const drag = j.panX || j.panY
    view.x = p.x + look * (drag ? j.panX + j.panY : Math.cos(p.yaw))
    view.z = p.z + look * (drag ? j.panY - j.panX : -Math.sin(p.yaw))
    view.y = j.moving ? r.pose.y : ground(p.x, p.z)
    view.vx = Math.sin(p.yaw) * v
    view.vz = Math.cos(p.yaw) * v
    view.view =
      j.s.crossing === 'ferry' || (j.moving && r.pose.y > 6)
        ? CROSS.viewM
        : j.moving
          ? TRAVEL.busViewM
          : TRAVEL.stopViewM
    return view
  }
  const prop = (name: string, a: number, off: number, turn = 0, scale = 1.12) => {
    const p = j.site.spot(a, j.site.half + off)
    b.put(name, p.x, ground(p.x, p.z), p.z, p.yaw - Math.PI / 2 + turn, scale)
  }
  let shoreAt = '',
    boatX = 0,
    boatZ = 0
  // Nearest bank search from lookdev, performed once at a landing.
  function boat() {
    if (shoreAt !== j.here.id) {
      shoreAt = j.here.id
      boatX = boatZ = 0
      const p = j.site.center
      for (let d = 6; d < 160 && !boatX; d += 3)
        for (let i = 0; i < 48; i++) {
          const a = (Math.PI * i) / 24,
            x = p.x + d * Math.sin(a),
            z = p.z + d * Math.cos(a)
          if (world.shore(x, z) > 5) {
            boatX = x
            boatZ = z
            break
          }
        }
    }
    if (boatX) b.put('engine_nouka', boatX, 0, boatZ, j.site.yaw, 1.2)
  }
  function stop() {
    const f = j.s.feet,
      p = j.point,
      big = j.here.kind === 'terminal'
    b.put('road_' + j.life.who, p.x, ground(p.x, p.z) + Math.abs(Math.sin(f.stride * 2)) * 0.08, p.z, f.yaw, 1.28)
    for (const { c, a } of j.doors) {
      prop('trail_sign', a, 4 + CROSS.doorOffsetM, 0, 1.4)
      const outfit = clothes[c.id as keyof typeof clothes]?.[j.life.who]
      if (outfit) prop('coat_' + outfit.file, a + 0.65, 4 + CROSS.doorOffsetM, 0, 1.28)
      if (c.icon === 'ship') boat()
    }
    if (j.here.kind === 'border') {
      prop('border_post', 0, 11)
      prop('barrier', -4, 0)
    }
    prop('tea_stall', -10, TRAVEL.shopSetbackM)
    prop('bench', 5, 7)
    prop('man_lungi', -7, 6, 0.3)
    prop('woman_sari', 7, 5, -1)
    if (big) {
      prop('shop_row', 4, 13)
      prop('shop_row', 20, 13)
      prop('coconut_cart', -22, 8)
      prop('bus_green', -19, 0, Math.PI / 2)
      prop('boy', 12, 5)
      prop('helper', -15, 3, 1)
      prop('woman_hijab', -4, 2)
    }
    prop(j.ticket?.ride.model || 'bus_red', 11, 0, Math.PI / 2)
    const t = j.s.t % 5
    prop('man_shirt', 10 - t, 2 + Math.min(t, 3), 1)
  }
  const car = (name: string, road: typeof j.site.r, at: number, g: number, lane: number) =>
    scene.drive(name, road, at, g, lane)
  function actors() {
    const r = j.ride,
      p = r.pose
    const pos = j.point
    parked.draw(pos.x, pos.z)
    beam.visible = j.moving && j.mood === 'night'
    if (j.s.roadside) {
      const q = j.point
      b.put('truck', p.x, p.y, p.z, p.yaw, 1.12)
      b.put('helper_' + j.life.who, q.x, ground(q.x, q.z), q.z, j.s.feet.yaw, 1.22)
      traffic(r, car)
    } else if (j.s.crossing === 'ferry') {
      const q = j.point,
        scale = CROSS.deckScale,
        x = Math.sin(q.yaw),
        z = Math.cos(q.yaw),
        f = j.s.feet
      b.put('k_type_ferry', q.x, 0, q.z, q.yaw, scale, scale, 0, Math.sin(j.s.t) * 0.012)
      b.put(j.ticket!.ride.model, q.x + z * 2.5, scale, q.z - x * 2.5, q.yaw, 1.08)
      b.put(
        'road_' + j.life.who,
        q.x + x * f.a + z * (f.b - 2),
        scale + 0.05,
        q.z + z * f.a - x * (f.b - 2),
        f.yaw,
        1.24,
      )
      b.put('engine_nouka', q.x - z * 16, 0, q.z + x * 16, q.yaw, 1.1)
    } else if (j.s.crossing === 'walk') {
      const q = j.point
      b.put('road_' + j.life.who, q.x, ground(q.x, q.z), q.z, q.yaw, 1.24)
      prop('border_post', 1, 8)
    } else if (!j.moving) stop()
    else {
      b.put(r.model, p.x, p.y, p.z, p.yaw, 1.12, 1.12, p.pitch)
      if (j.s.cargo?.job.size === 'roof') b.put('cargo_crate', p.x, p.y + 3.55, p.z, p.yaw, 1.3)
      if (j.s.event?.kind === 'crossing') {
        const side = (j.s.elapsed - j.s.event.secs * 0.5) * WORK.trainMps
        b.put(
          'train_loco',
          p.x + Math.sin(p.yaw) * 16 + Math.cos(p.yaw) * side,
          p.y,
          p.z + Math.cos(p.yaw) * 16 - Math.sin(p.yaw) * side,
          p.yaw + Math.PI / 2,
          1.2,
        )
      }
      const truck = j.s.truck
      if (truck) {
        const off = truck.mode === 'helper' ? 1.4 : 0,
          z = truck.mode === 'sacks' ? -1.5 : 1.65
        b.put('sacks', p.x - Math.sin(p.yaw), p.y + 1.55, p.z - Math.cos(p.yaw), p.yaw, 1.05)
        if (truck.mode !== 'driver')
          b.put(
            'helper_' + j.life.who,
            p.x + Math.sin(p.yaw) * z + Math.cos(p.yaw) * off,
            p.y + (off ? 0.52 : 2.1),
            p.z + Math.cos(p.yaw) * z - Math.sin(p.yaw) * off,
            p.yaw,
            1.05,
          )
      }
      beam.position.set(p.x, p.y + 0.12, p.z)
      beam.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
      if (p.y > 6) {
        const q = whereOn(r)
        for (const [a, end] of q.r.bridges)
          if (q.s > a && q.s < end) {
            const under = world.roads.point(q.r, (a + end) / 2, ((j.s.t * 3) % 80) - 40)
            b.put('passenger_launch', under.x, 0, under.z, under.yaw - Math.PI / 2, 1.2)
          }
      }
      traffic(r, car)
    }
  }
  let last = ''
  function draw(t: number) {
    scene.season(j.season)
    if (last !== j.mood) (scene.mood(j.mood), (last = j.mood))
    scene.draw(focus(), t / 1000, actors)
  }
  return { focus, draw, refresh: parked.refresh }
}
