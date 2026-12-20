import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import models from '../../../../public/places/rivers/models/manifest.json'
import { propMat, U } from './look'
import { simplify } from './detail'
import { DETAIL, drawScale } from '../tuning'
const files = Object.fromEntries(models.map((m) => [m.name, m.file]))
const loader = new GLTFLoader()
const library = new Map<string, Promise<THREE.Object3D>>()
export function load(name: string) {
  let p = library.get(name)
  if (!p) {
    p = loader.loadAsync('./models/' + files[name]).then((g) => {
      const obj = g.scene.children[0]
      obj.traverse((o) => {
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
export async function playerBoat(key: string, who: string) {
  const [boat, person] = await Promise.all([load(key), load(who)])
  const hull = boat.clone(),
    crew = person.clone()
  crew.traverse((o) => {
    if (['leg_l', 'leg_r', 'lower_stand', 'hat_mathal'].includes(o.name)) o.visible = false
  })
  crew.position.y = -0.74
  crew.scale.setScalar(1.12)
  crew.getObjectByName('arm_l')?.rotation.set(-0.61, 0, -0.31)
  crew.getObjectByName('arm_r')?.rotation.set(-0.35, 0, 0.17)
  ;(hull.getObjectByName('seat') || hull).add(crew)
  hull.scale.setScalar(drawScale[key] || 1)
  return hull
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
    const mesh = new THREE.InstancedMesh(g, propMat, 512)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    this.groups.set(name, mesh)
    this.scene.add(mesh)
  }
  begin() {
    for (const m of this.groups.values()) m.count = 0
  }
  prop(name: string, x: number, y: number, z: number, ry: number, s: number, d: number) {
    if (d < DETAIL.middleM || !/tree|palm|house|mangrove|town_block/.test(name))
      return this.put(name, x, y, z, ry, s)
    const full = this.groups.get(name)
    if (!full) return this.put(name, x, y, z, ry, s)
    const far = d >= DETAIL.farM
    const key = name + (far ? '_far' : '_mid')
    if (!this.groups.has(key))
      this.add(key, simplify(full.geometry, far ? DETAIL.farGridM : DETAIL.middleGridM))
    this.put(key, x, y, z, ry, s)
  }
  put(name: string, x: number, y: number, z: number, yaw = 0, scale = 1, sz = scale, pitch = 0, roll = 0) {
    const m = this.groups.get(name)
    if (!m) {
      if (!this.loading.has(name)) {
        this.loading.add(name)
        load(name)
          .then((o) => this.add(name, flatten(o)))
          .catch(() => this.loading.delete(name))
      }
      return
    }
    if (m.count >= m.instanceMatrix.count) return
    const d = this.dummy
    d.position.set(x, y, z)
    d.rotation.set(pitch, yaw, roll, 'YXZ')
    d.scale.set(scale, scale, sz)
    d.updateMatrix()
    m.setMatrixAt(m.count++, d.matrix)
  }
  end() {
    for (const m of this.groups.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
}
export const wakeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: U,
  vertexShader:
    'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u; uniform float uTime; uniform vec3 uTint; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ float x=abs(u.x-.5)*2.; float e=smoothstep(.16,.0,abs(x-(.16+.8*u.y)))*(1.-u.y); float m=smoothstep(.22+.25*u.y,.0,x)*pow(1.-u.y,1.6)*step(.42,vn(vec2(u.x*9.,u.y*16.-uTime*2.)))*.8; float a=max(e*step(.30,vn(vec2(u.x*14.,u.y*22.-uTime))),m); gl_FragColor=vec4(vec3(.96,.98,.95)*uTint,a*.72); }`,
})
