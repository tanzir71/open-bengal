// Shared look: palette, moods, radial ground fog, street lamps, the ground and water shaders. Port these to src/render/.
import * as THREE from 'three'
export const C = (h: THREE.ColorRepresentation) => new THREE.Color(h)
export const BIOME = {
  1: '#93a271',
  2: '#7a9168',
  3: '#5c7d62',
  4: '#4e6d55',
  5: '#97a381',
  6: '#cfc5aa',
  7: '#9dab82',
  8: '#b5b1a6',
  9: '#dad1ba',
  10: '#98a77c',
}
export const WATER = {
  1: '#344345',
  2: '#a1967f',
  3: '#6d8f88',
  4: '#7d9488',
  5: '#627a66',
  6: '#5d99a0',
  7: '#8aa39d',
  8: '#1f5a78',
  9: '#4fb0b6',
  10: '#948b78',
  11: '#5f8390',
}
export const MOOD = {
  day: {
    sky: '#e3ebe8',
    ground: '#aeb3a4',
    sun: '#fff8ec',
    sunI: 2.2,
    hemiI: 2.05,
    dir: [-0.55, 1, 0.28],
    fog: '#cfdcd8',
    tint: [1, 1, 1],
    night: 0,
  },
  dawn: {
    sky: '#e2e8ea',
    ground: '#959a96',
    sun: '#fff1de',
    sunI: 2.0,
    hemiI: 1.8,
    dir: [-0.9, 0.62, 0.1],
    fog: '#d9dfe0',
    tint: [1, 1, 0.985],
    night: 0,
  },
  fogm: {
    sky: '#dfe5e3',
    ground: '#a4aca6',
    sun: '#f3f1ea',
    sunI: 1.0,
    hemiI: 2.35,
    dir: [-0.5, 1, 0.3],
    fog: '#d4dcda',
    tint: [0.98, 1, 1],
    night: 0,
  },
  night: {
    sky: '#5b7788',
    ground: '#223036',
    sun: '#b4c9d8',
    sunI: 1.2,
    hemiI: 1.3,
    dir: [0.5, 1, 0.35],
    fog: '#101d24',
    tint: [0.7, 0.8, 0.92],
    night: 1,
  },
  dusk: {
    sky: '#b4b9c9',
    ground: '#6d6a70',
    sun: '#ffd2ab',
    sunI: 1.5,
    hemiI: 1.45,
    dir: [-0.95, 0.5, 0.12],
    fog: '#9aa0ad',
    tint: [0.94, 0.9, 0.95],
    night: 0.5,
  },
  storm: {
    sky: '#8fa3aa',
    ground: '#4a585c',
    sun: '#d7e0e2',
    sunI: 1.9,
    hemiI: 1.25,
    dir: [-0.75, 0.7, -0.35],
    fog: '#6f8389',
    tint: [0.86, 0.95, 0.98],
    night: 0.25,
  },
}
export const U = {
  uNight: { value: 0 },
  uTime: { value: 0 },
  uFocus: { value: new THREE.Vector3() },
  uFog: { value: new THREE.Vector2(400, 900) },
  uFogC: { value: C('#cfdcd8') },
  uFogA: { value: 1 },
  uSL: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSLr: { value: 6 },
  uTint: { value: new THREE.Vector3(1, 1, 1) },
  uLamps: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 1, 0)) },
}
/** Street light pools. list: [x, z, radius m, strength 0..1], the 24 nearest to the camera. Walls catch the light up to 10 m. */
export const setLamps = (list: number[][]) =>
  U.uLamps.value.forEach((v, i) => {
    const l = list[i]
    l ? v.set(l[0], l[1], l[2], l[3]) : v.set(0, 0, 1, 0)
  })
const FOG_GLSL = `uniform vec3 uFocus; uniform vec2 uFog; uniform vec3 uFogC; uniform float uFogA; uniform vec4 uSL; uniform float uSLr; uniform vec3 uTint; uniform vec4 uLamps[24]; varying vec3 vW;
float fh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
vec3 grade(vec3 c){ vec3 raw=c; c*=uTint; float lamp=0.; for(int i=0;i<24;i++){ vec4 q=uLamps[i]; if(q.w>0.){ float r=1.-smoothstep(0.,q.z,distance(vW.xz,q.xy)); lamp=max(lamp,q.w*r*r*(1.5-.5*r)); } } lamp*=1.-smoothstep(3.5,10.,vW.y); c=mix(c,raw*vec3(2.05,1.72,1.22)+vec3(.035,.025,.01),lamp); float d=distance(vW.xz,uSL.xy); float l=uSL.w*(1.-smoothstep(uSLr*.86,uSLr,d)); c=mix(c,c*3.2+vec3(.045,.06,.06),l); float wisp=(fn(vW.xz*.035)+fn(vW.xz*.09+4.)*.5-.75)*(uFog.y-uFog.x)*.75; float f=smoothstep(uFog.x,uFog.y,length(vW.xz-uFocus.xz)+wisp)*uFogA; return mix(c,uFogC,f); }`
export function grade<T extends THREE.Material>(mat: T) {
  // radial ground fog + searchlight for any built-in material
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w_=instanceMatrix*w_;\n#endif\n vW=(modelMatrix*w_).xyz;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FOG_GLSL)
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\n gl_FragColor.rgb=grade(gl_FragColor.rgb);',
      )
  }
  return mat
}
export const propMat = grade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
// after dark some windows are lit: glass is found by its colour, and a hash of the window decides
{
  const base = propMat.onBeforeCompile
  U.uNight = { value: 0 }
  propMat.onBeforeCompile = (s, r) => {
    base(s, r)
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
 #ifdef USE_INSTANCING_COLOR
 attribute vec3 limb;
 #endif`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
 #ifdef USE_INSTANCING_COLOR
 vColor.rgb=color.rgb;
 #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 #ifdef USE_INSTANCING_COLOR
 float tilt=limb.x*instanceColor.x;
 if(abs(limb.x)>1.5) tilt=instanceColor.y>.1 ? -(limb.x>0.?instanceColor.y:instanceColor.y*.55) : -tilt*.42;
 float sn=sin(tilt),cs=cos(tilt);
 transformed.yz=mat2(cs,sn,-sn,cs)*(transformed.yz-limb.yz)+limb.yz;
 #endif`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace(
        'gl_FragColor.rgb=grade(gl_FragColor.rgb);',
        `gl_FragColor.rgb=grade(gl_FragColor.rgb);
  #ifdef USE_COLOR
  vec3 gv=vColor.rgb; float gr=max(gv.r,.0005); if(uNight>.4&&vW.y>2.2&&gv.r<.06&&gv.b/gr>2.2&&gv.b/gr<3.2&&gv.g/gr>1.7&&gv.g/gr<2.4&&fh(floor(vec2(vW.x+vW.z*1.7,vW.y*1.3)/3.1))>.5) gl_FragColor.rgb=vec3(.46,.32,.14);
  #endif`,
      )
  }
}

// ---- the ground: one material that reads the baked street map. road = metres to the kerb, kinds = soft masks (park, water, square or ghat, block)
export const GROUND = {
  asphalt: '#6b7173',
  worn: '#757a7a',
  kerb: '#d9d4c5',
  walk: '#b9b4a8',
  slab: '#a7a297',
  block: '#a39b8d',
  park: '#8ea26f',
  park2: '#9caf7d',
  stone: '#c3bdae',
  line: '#E0B23A',
  wet: '#50585c',
  puddle: '#8fa5ad',
  flood: '#7d8a82',
}
export const G = {
  uRoad: { value: null as THREE.Texture | null },
  uKinds: { value: null as THREE.Texture | null },
  uBox: { value: new THREE.Vector4() },
  uWet: { value: 0 },
  uFlood: { value: 0 },
}
export function groundMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: '#fff' }),
    c = (k: keyof typeof GROUND) => {
      const q = C(GROUND[k])
      return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`
    }
  grade(m)
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base(s, r)
    Object.assign(s.uniforms, G)
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uRoad,uKinds; uniform vec4 uBox; uniform float uWet,uFlood; uniform float uTime;',
      )
      .replace(
        '#include <color_fragment>',
        `
      vec2 p=vW.xz, uv=(p-uBox.xy)/uBox.zw; float s=(texture2D(uRoad,uv).r*255.-128.)/8.; vec4 K=texture2D(uKinds,uv); if(K.g>.5&&s<-.3) discard;
      float aa=fwidth(s)+.02; float n=fn(p*.35), n2=fn(p*.07+9.);
      vec3 road=mix(${c('asphalt')},${c('worn')},smoothstep(.35,.8,n2)*.8)*(.97+.06*n); road*=1.-.22*(1.-smoothstep(0.,.7,s)); road=mix(road,vec3(.62,.63,.60),(1.-smoothstep(.05,.05+aa,abs(s-4.3)))*smoothstep(.42,.56,fn(p*.55+21.))*.55);      // worn lane line
     
      vec2 sl=abs(fract(p/1.5)-.5); float joint=smoothstep(.470,.492,max(sl.x,sl.y)); float tone=fh(floor(p/1.5)); vec3 walk=mix(${c('walk')}*(.965+.07*tone),${c('slab')},joint*.8);
      vec3 block=${c('block')}*(.96+.08*n); vec3 park=mix(${c('park')},${c('park2')},smoothstep(.4,.6,n2+n*.15)); vec2 s2=abs(fract(p/2.4)-.5); vec3 stone=mix(${c('stone')}*(.97+.05*fh(floor(p/2.4))),${c('slab')},smoothstep(.478,.494,max(s2.x,s2.y))*.7);
      vec3 off=block; off=mix(off,park,smoothstep(.42,.58,K.r)); off=mix(off,stone,smoothstep(.42,.58,K.b)); 
      vec3 g=mix(off,walk,smoothstep(-8.-aa,-8.+aa,s)); g=mix(g,${c('line')},(1.-smoothstep(.05,.05+aa,abs(s+2.67)))*.9);      // the yellow line: stalls stay on the kerb side of it
      g=mix(g,${c('kerb')},smoothstep(-.42-aa,-.42+aa,s)); g=mix(g,road*.62,smoothstep(-.10-aa,-.10+aa,s)); g=mix(g,road,smoothstep(.12,.12+aa,s));
      float pud=smoothstep(.60,.64,fn(p*.16+3.)+.12*fn(p*.6))*uWet; g*=1.-.20*uWet; g=mix(g,${c('puddle')},pud*.62*smoothstep(-9.,-7.,s));
      float edge=s+1.6*(fn(p*.22)-.5)+.8; float f=smoothstep(0.,.25,edge)*uFlood; float rip=smoothstep(.80,.86,fn(vec2((p.x-p.y)*.22,(p.x+p.y)*1.2)+uTime*.2)); vec3 fl=${c('flood')}*(.95+.08*floor(fn(p*.12+uTime*.05)*4.)/4.)+rip*.06; g=mix(g,mix(fl,vec3(.86,.9,.88),(1.-smoothstep(.05,.4,abs(edge-.35)))*.5),f);
      diffuseColor.rgb=g;`,
      )
  }
  return m
}
// ---- waves: one definition, used by GLSL and by JS for buoyancy
export const WAVES = [
  // dirX, dirZ, length m, steepness share
  [0.86, 0.51, 46, 0.5],
  [0.62, 0.78, 27, 0.28],
  [0.98, -0.17, 15, 0.14],
  [0.3, 0.95, 8.5, 0.08],
]
export function wave(x: number, z: number, t: number, amp: number) {
  // returns [dx, y, dz]
  let X = 0,
    Y = 0,
    Z = 0
  for (const [dx, dz, L, a] of WAVES) {
    const k = (2 * Math.PI) / L,
      w = Math.sqrt(9.81 * k),
      p = k * (dx * x + dz * z) - w * t,
      A = amp * a
    X += dx * A * 0.7 * Math.cos(p)
    Z += dz * A * 0.7 * Math.cos(p)
    Y += A * Math.sin(p)
  }
  return [X, Y, Z]
}
export function heightAt(x: number, z: number, t: number, amp: number) {
  let px = x,
    pz = z,
    w
  for (let i = 0; i < 3; i++) {
    w = wave(px, pz, t, amp)
    px = x - w[0]
    pz = z - w[2]
  }
  return wave(px, pz, t, amp)[1]
}
const G_WAVES = WAVES.map(
  ([x, z, L, a]) => `g(vec2(${x.toFixed(3)},${z.toFixed(3)}),${L.toFixed(2)},${a.toFixed(3)},p,o,n);`,
).join('\n')
export function waterMaterial({
  sdf,
  tint,
  origin,
  size,
  amp,
  sun,
  sunC,
  hemi,
  foamC = '#f4f7f2',
}: {
  sdf: THREE.Texture
  tint: THREE.Texture
  origin: THREE.Vector2
  size: number
  amp: number
  sun: THREE.Vector3
  sunC: THREE.Color
  hemi: THREE.Color
  foamC?: string
}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      ...U,
      uS: { value: sdf },
      uT: { value: tint },
      uO: { value: origin },
      uSize: { value: size },
      uAmp: { value: amp },
      uSun: { value: sun },
      uSunC: { value: sunC },
      uHemi: { value: hemi },
      uFoam: { value: C(foamC) },
      uRain: { value: 0 },
    },
    vertexShader: `uniform float uTime,uAmp,uSize; uniform vec2 uO; uniform sampler2D uS; varying vec3 vW,vN; varying float vH;
    void g(vec2 d,float L,float a,vec2 p,inout vec3 o,inout vec3 n){ float k=6.28318/L,w=sqrt(9.81*k),f=k*dot(d,p)-w*uTime,A=uAmp*a; o+=vec3(d.x*A*.7*cos(f),A*sin(f),d.y*A*.7*cos(f)); n+=vec3(-d.x*k*A*cos(f),0.,-d.y*k*A*cos(f)); }
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 p=w.xz; vec3 o=vec3(0.),n=vec3(0.,1.,0.); ${G_WAVES}
      float s=texture2D(uS,(p-uO)/uSize).r; float m=smoothstep(0.,40.,s); w.xyz+=o*m; n=normalize(mix(vec3(0.,1.,0.),n,m)); vW=w.xyz; vN=n; vH=o.y*m; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uS,uT; uniform vec2 uO; uniform float uSize,uTime,uAmp,uRain; uniform vec3 uSun,uSunC,uHemi,uFoam; varying vec3 vN; varying float vH; ${FOG_GLSL}
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
    void main(){ vec2 uv=(vW.xz-uO)/uSize; float s=texture2D(uS,uv).r; vec4 T=texture2D(uT,uv); vec3 base=T.rgb; vec2 fl=normalize(T.aa*0.+vec2(.8,.6));
      float deep=smoothstep(2.,46.,s); vec3 c=mix(base*1.18+.035,base*.86,deep);
      // calm surface: long soft facets, quantised so it sits with the low poly land
      float a=fb(vW.xz*.045+vec2(uTime*.02,0.)); c*=.955+.09*floor(a*5.)/5.;
      vec3 n=normalize(vN+vec3(vn(vW.xz*.35+uTime*.25)-.5,0.,vn(vW.xz*.35+9.-uTime*.2)-.5)*.10);
      float sea=smoothstep(.5,1.6,uAmp), hN=vH/max(uAmp,.001); n=normalize(mix(n,normalize(vec3(n.x*2.6,n.y,n.z*2.6)),sea)); c=mix(c,mix(c*.62,c*1.42+vec3(.02,.05,.05),smoothstep(-.75,.85,hN)),sea);
      float d=max(dot(n,normalize(uSun)),0.); c*=uHemi*.62+uSunC*d*mix(.40,.62,sea);
      // glints
      float gl=smoothstep(.80,.86,vn(vec2((vW.x-vW.z)*.16,(vW.x+vW.z)*1.05)+uTime*.12))*smoothstep(.55,.7,fb(vW.xz*.028+3.))*(1.-smoothstep(.5,1.2,uAmp)); c+=gl*.035*uSunC;
      // shoreline foam: two broken lines that breathe
      float wob=(fb(vW.xz*.22)-.5)*2.6+sin(uTime*.8+vW.x*.05)*.35; float f1=smoothstep(.38,.0,abs(s-.8+wob*.22))*smoothstep(.22,.5,vn(vW.xz*.16+11.)); float f2=smoothstep(.28,.0,abs(s-3.4+wob))*step(.46,vn(vW.xz*.30+5.)); float foam=max(f1*.42,f2*.24);
      // open water crests
      vec2 wd=vec2(dot(vW.xz,vec2(.86,.51)),dot(vW.xz,vec2(-.51,.86)));
      float cr=smoothstep(.50,.86,hN+(fb(vec2(wd.x*.34,wd.y*.13)+uTime*.1)-.5)*.75)*step(.40,vn(vec2(wd.x*1.1,wd.y*.32)))*sea;
      float streak=smoothstep(.78,.84,vn(vec2(wd.x*.13,wd.y*2.1)+uTime*.05))*smoothstep(.48,.66,fb(vW.xz*.04))*smoothstep(.9,2.2,uAmp)*.11;
      foam=max(foam,max(cr*.85,streak)); c=mix(c,uFoam*(uHemi*.55+.42),foam*.82);
      c=grade(c); gl_FragColor=vec4(c,1.); 
      #include <colorspace_fragment>
    }`,
  })
}
