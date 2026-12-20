import { type Home, makeWorld, type World } from '../rules/world'
import { tile } from './tiles'
export type { Tile } from './tiles'
let world: World
self.onmessage = ({ data }: { data: { home: Home; seed: string; x: number; z: number } }) => {
  if (data.home) {
    world = makeWorld(data)
    return
  }
  const t = tile(data.x, data.z, world)
  self.postMessage(t, { transfer: [t.field.buffer] })
}
