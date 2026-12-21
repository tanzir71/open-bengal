import * as T from 'three'
import { PATTERNS, NIGHT } from '../tuning'
import { jarLight, lit } from '../sim/jonaki'
import { U } from './look.js'
import type { View } from './view'
export function fireflies(view: View) {
  const geo = new T.BufferGeometry(),
    count = 256,
    xyz = new T.BufferAttribute(new Float32Array(count * 3), 3),
    phase = new T.BufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('position', xyz)
  geo.setAttribute('cycle', phase)
  const u = {
    t: { value: 0 },
    bursts: { value: Array.from({ length: 4 }, () => new T.Vector2()) },
    ratio: { value: view.g.host.renderer.getPixelRatio() },
    alpha: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 cycle;uniform vec2 bursts[4];uniform float t,ratio;varying float on;
 void main(){float p=mod(t+cycle.x,cycle.y);on=0.;
 for(int i=0;i<4;i++){vec2 b=bursts[i];if(p>=b.x&&p<b.x+b.y)on=1.;}
 on*=cycle.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=mix(6.,26.,on)*ratio;}`,
    fragmentShader: `varying float on;uniform float alpha;
 void main(){float d=length(gl_PointCoord-.5)*2.;float h=1.-smoothstep(0.,1.,d);float c=1.-smoothstep(.12,.36,d);gl_FragColor=vec4(mix(vec3(.812,.89,.416),vec3(.933,.969,.627),c),alpha*mix(.28*h,.38*h+.62*c,on));}`,
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  points.renderOrder = 9
  view.scene.add(points)
  return () => {
    const e = view.g.evening,
      s = e.night
    points.visible = !!s
    U.uSL.value.w = 0
    if (!s) return
    const radius = e.lamp ? 3.5 : jarLight(s)
    U.uSL.value.set(view.g.p.x, view.g.p.z, 0, radius ? (e.lamp ? 1 : 0.32) : 0)
    U.uSLr.value = radius || 1
    u.t.value = s.t * (s.slow ? 0.5 : 1)
    u.alpha.value = s.twists.includes('moon') ? 0.6 : 1
    const b = PATTERNS[s.pattern as keyof typeof PATTERNS] || PATTERNS.single
    for (let i = 0; i < 4; i++) u.bursts.value[i].set(b[i]?.[0] || 0, b[i]?.[1] || 0)
    let n = 0,
      litCount = 0
    const atHome = e.atHome && !s.target
    const p = view.g.p,
      h = view.view * 0.5,
      w = h * Math.min(3, innerWidth / innerHeight)
    for (const f of s.flies) {
      if (f.caught || f.dark > 0 || n >= count || (s.twists.includes('rain') && s.t < s.sessionS * 0.3))
        continue
      if (atHome && lit(s, f)) {
        const x = f.x - p.x - view.leanX,
          z = f.z - p.z - view.leanZ
        if (
          Math.abs((x - z) * Math.SQRT1_2) < w + 1 &&
          Math.abs((x + z - 2 * f.y) / Math.sqrt(6)) < h + 4 &&
          ++litCount > NIGHT.maxHomeLit
        )
          continue
      }
      xyz.setXYZ(n, f.x, Math.max(0, view.w.height(f.x, f.z)) + f.y, f.z)
      phase.setXYZ(n++, f.phase, f.period, f.dark ? 0 : 1)
    }
    geo.setDrawRange(0, n)
    xyz.needsUpdate = phase.needsUpdate = true
  }
}
