import * as THREE from 'three'
import { load, flatten } from './models'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { propMat } from './look'
import { clamp } from '../world/world'
export const SCALE = 1.35,
  SCALE_HIGH = 1.65 // drawn larger than life so you never lose yourself: more when high, because the camera is further away
/** One see-through disc per rotor. Two soft arcs read as spinning blades at any frame rate. */
function disc(R: number, night: boolean) {
  return new THREE.Mesh(
    new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uA: { value: 0.6 }, uN: { value: night ? 0.55 : 1 } },
      vertexShader:
        'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 p; uniform float uA,uN; void main(){ float r=length(p), a=atan(p.y,p.x)-uA; float arc=pow(abs(cos(a*2.)),10.); float edge=smoothstep(.90,.965,r)*(1.-smoothstep(.985,1.,r)); float body=.13+.34*arc*smoothstep(.08,.3,r); vec3 c=mix(vec3(.20,.26,.27),vec3(.95,.74,.30),edge*.85); gl_FragColor=vec4(c*uN,(body+edge*.62)*(1.-smoothstep(.985,1.,r))); }',
    }),
  )
}

export async function helicopter(key: string) {
  const o = (await load(key)).clone()
  const group = new THREE.Group()
  const doors: THREE.Object3D[] = []
  const guns: THREE.Object3D[] = []
  o.traverse((e) => {
    if (e.name.startsWith('disc_')) {
      const m = disc(parseInt(e.name.slice(5)) / 10, false)
      m.position.copy(e.position)
      m.position.y += 0.12
      m.renderOrder = 6
      group.add(m)
    }
    if (/^rotor(_b)?$/.test(e.name)) e.visible = false
    if (e.name.startsWith('gun_') || e.name.startsWith('door_')) {
      const part = e.clone()
      e.visible = false
      part.userData.z = e.position.z
      group.add(part)
      if (e.name.startsWith('door')) doors.push(part)
      else guns.push(part)
    }
  })
  const pilot = (await load('pilot')).clone()
  pilot.traverse((p) => {
    if (['lower_stand', 'leg_l', 'leg_r'].includes(p.name)) p.visible = false
    if (p.name === 'lower_sit') p.visible = true
  })
  pilot.position.y = -0.72
  o.getObjectByName('pilot')?.add(pilot)
  const body = new THREE.Mesh(flatten(o), propMat)
  body.castShadow = body.receiveShadow = true
  group.add(body)
  return { group, doors, guns }
}
export function ring(r: number, n = 16, color = '#86C5AE') {
  const pieces = Array.from({ length: n }, (_, i) =>
    new THREE.RingGeometry(r - r * 0.065, r, 5, 1, (2 * Math.PI * i) / n, (Math.PI * 1.25) / n).rotateX(
      -Math.PI / 2,
    ),
  )
  const m = new THREE.Mesh(
    mergeGeometries(pieces),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      depthTest: false,
    }),
  )
  m.renderOrder = 5
  return m
}
export class Landing {
  zone = ring(16)
  marker = ring(5.2, 12)
  line = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 1.1, 0.3), this.marker.material, 32)
  dust = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, depthWrite: false }),
    46,
  )
  dummy = new THREE.Object3D()
  constructor(scene: THREE.Scene) {
    scene.add(this.zone, this.marker, this.line, this.dust)
    this.dust.frustumCulled = this.line.frustumCulled = false
    this.line.renderOrder = 5
  }
  update(x: number, z: number, y: number, g: number, safe: boolean, t: number, bio: number) {
    const up = y - g,
      d = this.dummy
    this.marker.visible = up > 0.5
    this.marker.position.set(x, g + 0.35, z)
    this.marker.material.color.set(safe ? '#F1EDDD' : '#E2502F')
    this.line.count = clamp(Math.floor(up / 2.4), 0, 32)
    for (let i = 0; i < this.line.count; i++) {
      d.position.set(x, g + 1.1 + i * 2.4, z)
      d.scale.setScalar(1)
      d.updateMatrix()
      this.line.setMatrixAt(i, d.matrix)
    }
    this.line.instanceMatrix.needsUpdate = true
    this.dust.visible = up < 11 && up > 0.05
    if (!this.dust.visible) return
    this.dust.material.color.set(g <= 0 ? '#DCE8E8' : bio === 1 ? '#adb678' : '#D8CCAC')
    this.dust.material.opacity = 0.5 * (1 - up / 11)
    for (let i = 0; i < 46; i++) {
      const a = i * 2.399,
        q = 7 + (((i * 0.37 + t) * 6) % 7),
        s = 0.9 + ((i * 53) % 10) / 7
      d.position.set(x + Math.cos(a) * q, g + 0.7, z + Math.sin(a) * q)
      d.scale.set(s, s * 0.5, s)
      d.updateMatrix()
      this.dust.setMatrixAt(i, d.matrix)
    }
    this.dust.instanceMatrix.needsUpdate = true
  }
}
