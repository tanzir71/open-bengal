import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { propMat } from './look.js'
const loader = new GLTFLoader()
const files: Record<string, string> = {}
const cache = new Map<string, Promise<T.Group>>()
export async function catalog() {
  for (const m of await (await fetch('./models/manifest.json')).json()) files[m.name] = m.file
}
export function model(name: string) {
  let hit = cache.get(name)
  if (!hit) {
    hit = loader.loadAsync('./models/' + files[name]).then(({ scene }) => {
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material = propMat
          o.castShadow = o.receiveShadow = true
        }
        if (['lower_sit', 'hat_mathal'].includes(o.name)) o.visible = false
      })
      scene.updateMatrixWorld(true)
      return scene
    })
    cache.set(name, hit)
  }
  return hit
}
const rigid = new Map<string, T.BufferGeometry>()
export async function shape(name: string) {
  const group = await model(name)
  if (!rigid.has(name)) {
    const parts: T.BufferGeometry[] = []
    group.traverseVisible((o) => {
      if (o instanceof T.Mesh) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
        g.applyMatrix4(o.matrixWorld)
        parts.push(g)
      }
    })
    rigid.set(name, parts.length === 1 ? parts[0] : mergeGeometries(parts))
  }
  return rigid.get(name)!
}
export function pose(o: T.Object3D, s: number) {
  for (const [key, scale] of Object.entries({ leg_l: 1, leg_r: -1, arm_l: -0.8, arm_r: 0.8 })) {
    const limb = o.getObjectByName(key)
    if (limb) limb.rotation.x = s * scale * 0.55
  }
}
const matrix = new T.Object3D()
export function put(
  mesh: T.InstancedMesh,
  i: number,
  x: number,
  y: number,
  z: number,
  ry: number,
  s = 1,
  tilt = 0,
) {
  matrix.position.set(x, y, z)
  matrix.rotation.set(tilt, ry, 0, 'YXZ')
  matrix.scale.setScalar(s)
  matrix.updateMatrix()
  mesh.setMatrixAt(i, matrix.matrix)
}
