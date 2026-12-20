import * as T from 'three'
import { U } from './look.js'
import type { weather } from '../sim/weather'
export class WeatherArt extends T.Group {
  rain = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: '#c8d7df', transparent: true, opacity: 0.52 }),
  )
  constructor() {
    super()
    const v = []
    for (let i = 0; i < 1300; i++) {
      const x = Math.random() * 96 - 48,
        y = Math.random() * 24,
        z = Math.random() * 96 - 48
      v.push(x, y, z, x + 0.28, y - 0.95, z + 0.08)
    }
    this.rain.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    this.rain.visible = false
    this.add(this.rain)
  }
  update(w: ReturnType<typeof weather>, x: number, z: number, t: number) {
    this.rain.visible = w.rain
    this.rain.position.set(x, -((t * 14) % 9), z)
    if (w.fog) U.uFog.value.set(28, 55)
    if (w.night) {
      U.uSL.value.set(x, z, 0, 1)
      U.uSLr.value = 14
    } else U.uSL.value.w = 0
  }
}
