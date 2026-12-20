// Loading, flattening and batching, with the far models. From places/sky/src/render/models.ts. Changed: one list for all eight games' models.
import { prefs } from '../ui/preferences'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import clothes from '../../public/person/index.json'
import models from '../../public/models/index.json'
import { propMat } from './look'
const far: Record<string, string> = {
  mango_tree: 'far_tree_a',
  rain_tree: 'far_tree_b',
  coconut_palm: 'far_palm',
  date_palm: 'far_palm',
  sundari_mangrove: 'far_mangrove',
  keora_mangrove: 'far_mangrove',
  house_tin: 'far_house',
  house_thatch: 'far_house',
  town_block_a: 'far_block_a',
  town_block_b: 'far_block_b',
  town_block_c: 'far_block_a',
}
const light: Record<string, string> = {
  far_hill_a: 'far_tree_a',
  far_hill_b: 'far_tree_b',
  banana_clump: 'far_palm',
  bamboo_grove: 'far_tree_b',
  golpata_nypa: 'far_palm',
}
const files = Object.fromEntries(models.map((m) => [m.name, m.file]))
for (const suit of ['road', 'helper'])
  for (const who of ['m', 'f']) files[suit + '_' + who] = 'person/' + suit + '_' + who + '.glb'
for (const set of Object.values(clothes))
  for (const who of ['m', 'f'] as const) {
    files['coat_' + set[who].file] = set[who].file
  }
const loader = new GLTFLoader()
const library = new Map<string, Promise<THREE.Object3D>>()
export function load(name: string) {
  let p = library.get(name)
  if (!p) {
    p = loader.loadAsync('./' + files[name]).then((g) => {
      const obj = g.scene.children[0]
      obj.traverse((o) => {
        if (name.startsWith('coat_') && /head|leg_|hand_|hat/.test(o.name)) o.visible = false
        if (o.name === 'lower_sit') o.visible = false
        if (o instanceof THREE.Mesh) {
          o.material = propMat
          o.castShadow = o.receiveShadow = true
        }
      })
      return obj
    })
    library.set(name, p)
  }
  return p
}
// Flatten a static model including its nested transforms into one vertex-colour batch.
export function flatten(obj: THREE.Object3D) {
  const positions: number[] = [],
    colors: number[] = [],
    v = new THREE.Vector3()
  obj.updateMatrixWorld(true)
  obj.traverseVisible((m) => {
    if (!(m instanceof THREE.Mesh)) return
    const { position, color } = m.geometry.attributes,
      idx = m.geometry.index
    for (let i = 0; i < (idx?.count ?? position.count); i++) {
      const j = idx ? idx.getX(i) : i
      v.fromBufferAttribute(position, j).applyMatrix4(m.matrixWorld)
      positions.push(v.x, v.y, v.z)
      colors.push(color.getX(j), color.getY(j), color.getZ(j))
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
export class Batches {
  groups = new Map<string, THREE.InstancedMesh>()
  loading = new Set<string>()
  dummy = new THREE.Object3D()
  constructor(readonly scene: THREE.Scene) {}
  add(name: string, g: THREE.BufferGeometry) {
    const mesh = new THREE.InstancedMesh(g, propMat, 1024)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    this.groups.set(name, mesh)
    this.scene.add(mesh)
  }
  begin() {
    for (const m of this.groups.values()) m.count = 0
  }
  prop(name: string, x: number, y: number, z: number, ry: number, s: number, high: boolean) {
    this.put((prefs.light && light[name]) || (high && far[name]) || name, x, y, z, ry, s)
  }
  put(name: string, x: number, y: number, z: number, yaw = 0, scale = 1, sz = scale, pitch = 0, roll = 0) {
    let m = this.groups.get(name)
    if (!m) {
      if (!this.loading.has(name)) {
        this.loading.add(name)
        load(name)
          .then((o) => this.add(name, flatten(o)))
          .catch(() => this.loading.delete(name))
      }
      return
    }
    if (m.count >= m.instanceMatrix.count) {
      const bigger = new THREE.InstancedMesh(m.geometry, propMat, m.count * 2)
      bigger.count = m.count
      bigger.instanceMatrix.array.set(m.instanceMatrix.array)
      bigger.castShadow = bigger.receiveShadow = true
      bigger.frustumCulled = false
      this.scene.remove(m)
      m.dispose()
      this.scene.add(bigger)
      this.groups.set(name, bigger)
      m = bigger
    }
    const d = this.dummy
    d.position.set(x, y, z)
    d.rotation.set(pitch, yaw, roll, 'YXZ')
    d.scale.set(scale, scale, sz)
    d.updateMatrix()
    m.setMatrixAt(m.count++, d.matrix)
  }
  end() {
    for (const [name, m] of this.groups) {
      m.castShadow = !prefs.light || !/^(far_|field_|tea|paddy|kash|pond|power_tower)/.test(name)
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
}
