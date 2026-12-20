import * as T from 'three'
import { MOOD, U } from './look'
import { type Scene } from './scene'
import { type Run } from '../sim/run'
import { conditions } from '../sim/weather'
import { hash, distance } from '../world/world'
import { DAY, WEATHER } from '../tuning'
export class Sky {
  rain: T.LineSegments
  lamps = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.64, 0),
    new T.MeshBasicMaterial({ color: '#ffdb80' }),
    300,
  )
  obj = new T.Object3D()
  constructor(view: Scene) {
    const pts = []
    for (let i = 0; i < 1400; i++) {
      const x = hash(i, 3) * 380 - 190,
        z = hash(i, 19) * 380 - 190,
        y = hash(i, 7) * 100 - 40
      pts.push(x, y, z, x + 1.6, y - 4, z + 0.8)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    this.rain = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color: '#DCE8E8', transparent: true, opacity: 0.5 }),
    )
    this.lamps.frustumCulled = false
    view.scene.add(this.rain, this.lamps)
  }
  light(x: number, y: number, z: number) {
    if (this.lamps.count >= 300) return
    this.obj.position.set(x, y, z)
    this.obj.updateMatrix()
    this.lamps.setMatrixAt(this.lamps.count++, this.obj.matrix)
  }
  draw(v: Scene, r: Run) {
    const { f, D } = r,
      t = D.t,
      { fog, dark, rain, cloud } = conditions(r)
    const m = dark
      ? MOOD.night
      : rain
        ? MOOD.storm
        : fog || cloud
          ? MOOD.fogm
          : t < DAY.lengthS * WEATHER.dawnUntil || t > DAY.duskAt * DAY.lengthS
            ? MOOD.dawn
            : MOOD.day
    const sky = v.sky,
      sun = v.sun
    sky.color.set(m.sky)
    sky.groundColor.set(m.ground)
    sky.intensity = m.hemiI
    sun.color.set(m.sun)
    sun.intensity = m.sunI
    U.uTint.value.fromArray(m.tint)
    U.uFogC.value.set(m.fog)
    if (fog || cloud) U.uFog.value.set(45, 115)
    else if (rain || dark) U.uFog.value.set(94, 210)
    else U.uFog.value.set(180, 300)
    U.uSL.value.set(f.x, f.z, 0, r.lamp && dark ? 1 : 0)
    U.uSLr.value = 18 + f.up * 0.55
    this.rain.visible = rain
    this.rain.position.set(f.x, f.y - ((t * 40) % 12), f.z)
    v.water.mesh.material.uniforms.uRain.value = rain ? 1 : 0
    this.lamps.count = 0
    if (dark) {
      for (const p of v.world.front.sites)
        if (distance(f, p) < 240)
          for (let i = 0; i < 12; i++)
            this.light(
              p.x + Math.sin((Math.PI * i) / 6) * 16,
              p.height + 2,
              p.z + Math.cos((Math.PI * i) / 6) * 16,
            )
      for (const tile of v.tiles.values())
        for (const p of tile.props)
          if (/house|town_block/.test(p.name) && distance(f, p) < 150) this.light(p.x + 2, p.y + 2, p.z + 2)
    }
    this.lamps.instanceMatrix.needsUpdate = true
    for (const p of r.birds)
      if (p.on && distance(f, p) < 255) {
        const y = Math.max(0, v.world.ground(p.u, p.v))
        if (p.kite) v.batches.put('paper_kite', p.u, y + 14, p.v, t, 1.5)
        else
          for (let i = -3; i <= 3; i++)
            v.batches.put('goose', p.u + i * 4, y + 34, p.v - Math.abs(i) * 4, t * 0.24, 1.5)
      }
  }
}
