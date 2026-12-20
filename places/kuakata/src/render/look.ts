// Shared look: palette, radial ground fog, lamp and fire light, glow in the sea, and the water shader with breakers. Port these to src/render/.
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
/** Water by depth and distance from shore: silty by the land, green in the near ground, blue far out. */
export const SEA = { silt: '#93aea2', near: '#5b9896', far: '#3a7d8f', deep: '#2a617c' }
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
    sky: '#e6e3dc',
    ground: '#8d948a',
    sun: '#ffe6c8',
    sunI: 2.1,
    hemiI: 1.7,
    dir: [-0.9, 0.62, 0.1],
    fog: '#dcdedb',
    tint: [1, 0.985, 0.95],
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
  dusk: {
    sky: '#cddcf0',
    ground: '#9b9a9a',
    sun: '#ffdcbc',
    sunI: 2.05,
    hemiI: 2.1,
    dir: [-0.95, 0.55, 0.42],
    fog: '#c6d2de',
    tint: [0.98, 1, 1.035],
    night: 0.1,
  },
  grey: {
    sky: '#c9d3d5',
    ground: '#7f8a89',
    sun: '#eef0ec',
    sunI: 1.1,
    hemiI: 1.9,
    dir: [-0.5, 1, 0.3],
    fog: '#b3bfc1',
    tint: [0.94, 0.98, 1],
    night: 0,
  },
  night: {
    sky: '#5b7788',
    ground: '#223036',
    sun: '#a9c4d8',
    sunI: 1.15,
    hemiI: 1.2,
    dir: [0.5, 1, 0.35],
    fog: '#101d24',
    tint: [0.62, 0.78, 0.9],
    night: 1,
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
  uHigh: { value: -1000 },
  uTide: { value: 0 },
  uPhase: { value: new THREE.Vector4() },
  uShift: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  uFocus: { value: new THREE.Vector3() },
  uFog: { value: new THREE.Vector2(400, 900) },
  uFogC: { value: C('#cfdcd8') },
  uFogA: { value: 1 },
  uSL: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSLr: { value: 6 },
  uSLc: { value: new THREE.Vector3(3.2, 3.2, 3.2) },
  uFire: { value: new THREE.Vector4(0, 0, 1, 0) },
  uDark: { value: 1 },
  uGlow: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uSurf: { value: 0 },
  uTint: { value: new THREE.Vector3(1, 1, 1) },
}
const FOG_GLSL = `uniform vec3 uFocus; uniform vec2 uFog; uniform vec3 uFogC; uniform float uFogA; uniform vec4 uSL; uniform float uSLr; uniform vec3 uSLc; uniform vec4 uFire; uniform float uDark; uniform vec3 uTint; varying vec3 vW;
float fh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
vec3 grade(vec3 c){ c*=uTint; float d=distance(vW.xz,uSL.xy); float l=uSL.w*(1.-smoothstep(uSLr*.45,uSLr*1.1,d)); float fl=uFire.w*pow(max(0.,1.-distance(vW.xz,uFire.xy)/uFire.z),1.7); float lit=max(l*.8,fl); c*=mix(uDark,1.,lit); c=mix(c,c*uSLc+vec3(.05,.045,.025),l*pow(max(0.,1.-d/(uSLr*1.15)),.8)); c=mix(c,c*vec3(4.4,2.7,1.35)+vec3(.15,.062,.012),fl); float wisp=(fn(vW.xz*.035)+fn(vW.xz*.09+4.)*.5-.75)*(uFog.y-uFog.x)*.75; float f=smoothstep(uFog.x,uFog.y,length(vW.xz-uFocus.xz)+wisp)*uFogA; return mix(c,uFogC,f); }`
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

// ---- waves: one definition, used by GLSL and by JS for buoyancy
export const WAVES = [
  // dirX, dirZ, length m, steepness share
  [0.86, 0.51, 46, 0.5],
  [0.62, 0.78, 27, 0.28],
  [0.98, -0.17, 15, 0.14],
  [0.3, 0.95, 8.5, 0.08],
]
const offset = [0, 0, 0]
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
  offset[0] = X
  offset[1] = Y
  offset[2] = Z
  return offset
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
  ([x, z, L, a], i) =>
    `g(vec2(${x.toFixed(3)},${z.toFixed(3)}),${L.toFixed(2)},${a.toFixed(3)},uPhase[${i}],p,o,n);`,
).join('\n')
const rgb = (c: string) => 'vec3(' + C(c).toArray().join(',') + ')'
export function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      ...U,
      uAmp: { value: 0 },
      uSun: { value: new THREE.Vector3() },
      uSunC: { value: C(0) },
      uHemi: { value: C(0) },
      uFoam: { value: C('#f4f7f2') },
      uRain: { value: 0 },
    },
    vertexShader: `uniform float uTime,uAmp,uTide; uniform vec4 uPhase;attribute vec4 field; varying vec2 vData; varying vec3 vW,vN; varying float vH;
    void g(vec2 d,float L,float a,float phase,vec2 p,inout vec3 o,inout vec3 n){ float k=6.28318/L,w=sqrt(9.81*k),f=k*dot(d,p)+phase-w*uTime,A=uAmp*a; o+=vec3(d.x*A*.7*cos(f),A*sin(f),d.y*A*.7*cos(f)); n+=vec3(-d.x*k*A*cos(f),0.,-d.y*k*A*cos(f)); }
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 p=w.xz; vec3 o=vec3(0.),n=vec3(0.,1.,0.); ${G_WAVES}
      float s=min(field.x,field.y+24.*uTide); s+=8.*uTide*(1.-smoothstep(60.,120.,abs(s)));vData=vec2(s,field.z); float m=smoothstep(0.,40.,s); w.xyz+=o*m; n=normalize(mix(vec3(0.,1.,0.),n,m)); vW=w.xyz; vN=n; vH=o.y*m; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vData; uniform vec2 uShift; uniform float uTime,uAmp,uRain,uSurf; uniform vec4 uGlow[6]; uniform vec3 uSun,uSunC,uHemi,uFoam; varying vec3 vN; varying float vH; ${FOG_GLSL}
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
    void main(){ float s=vData.x,dist=vData.y;if(s< -1.5)discard; vec3 base=mix(mix(mix(${rgb(SEA.silt)},${rgb(SEA.near)},smoothstep(10.,260.,dist)),${rgb(SEA.far)},smoothstep(350.,1900.,dist)),${rgb(SEA.deep)},smoothstep(3600.,7000.,dist));vec2 wp=mod(vW.xz+uShift+2048.,4096.)-2048.;
      float deep=smoothstep(2.,46.,s); vec3 c=mix(base*1.18+.035,base*.86,deep);
      // calm surface: long soft facets, quantised so it sits with the low poly land
      float fade=1.-smoothstep(1984.,2048.,max(abs(wp.x),abs(wp.y)));
      vec3 plain=c; float a=fb(wp*.045+vec2(uTime*.02,0.)); c*=.955+.09*floor(a*5.)/5.;
      vec3 n=normalize(vN+vec3(vn(wp*.35+uTime*.25)-.5,0.,vn(wp*.35+9.-uTime*.2)-.5)*.10);
      float sea=smoothstep(.5,1.6,uAmp), hN=vH/max(uAmp,.001); n=normalize(mix(n,normalize(vec3(n.x*2.6,n.y,n.z*2.6)),sea)); c=mix(c,mix(c*.62,c*1.42+vec3(.02,.05,.05),smoothstep(-.75,.85,hN)),sea);
      float d=max(dot(n,normalize(uSun)),0.); c*=uHemi*.62+uSunC*d*mix(.40,.62,sea);
      // long swell, seen as soft facets even on a calm day
      float sv=sin(dot(wp,vec2(.86,.51))*.23-uTime*.8+fb(wp*.022)*7.)+.5*sin(dot(wp,vec2(.62,.78))*.41-uTime*1.1+vn(wp*.05)*4.); c*=1.+.042*floor(sv*2.5)/2.5*smoothstep(14.,70.,s);
      // glints
      float gl=smoothstep(.80,.86,vn(vec2((wp.x-wp.y)*.16,(wp.x+wp.y)*1.05)+uTime*.12))*smoothstep(.55,.7,fb(wp*.028+3.))*(1.-smoothstep(.5,1.2,uAmp)); c+=gl*.035*uSunC;
      // shoreline foam: two broken lines that breathe
      float wob=(fb(wp*.22)-.5)*2.6+sin(uTime*.8+wp.x*.05)*.35; float f1=smoothstep(.38,.0,abs(s-.8+wob*.22))*smoothstep(.22,.5,vn(wp*.16+11.)); float f2=smoothstep(.28,.0,abs(s-3.4+wob))*step(.46,vn(wp*.30+5.)); float foam=max(f1*.42,f2*.24);
      // breakers: lines that follow the shore and roll in, broken by noise. uSurf 0 to 1
      if(s>60.)foam=0.;
      float sw=s+(fb(wp*.05)-.5)*13.; float ph=sw/13.5+uTime*.16; float bk=fract(ph); float id=floor(ph); float band=smoothstep(54.,34.,s)*smoothstep(3.,9.,s)*uSurf; float gap=smoothstep(.30,.46,vn(vec2((wp.x-wp.y)*.028+id*7.3,id*3.1)));
      float crest=smoothstep(.80,.97,bk)*smoothstep(1.,.985,bk); float wash=smoothstep(.0,.06,bk)*smoothstep(.55,.0,bk)*step(.40,vn(wp*.55+uTime*.3))*.55; float surf=band*gap*max(crest,wash*smoothstep(44.,16.,s)); c*=1.-.16*band*gap*smoothstep(.55,.82,bk)*smoothstep(.97,.86,bk);
      // open water crests
      vec2 wd=vec2(dot(wp,vec2(.86,.51)),dot(wp,vec2(-.51,.86)));
      float cr=smoothstep(.50,.86,hN+(fb(vec2(wd.x*.34,wd.y*.13)+uTime*.1)-.5)*.75)*step(.40,vn(vec2(wd.x*1.1,wd.y*.32)))*sea;
      float streak=smoothstep(.78,.84,vn(vec2(wd.x*.13,wd.y*2.1)+uTime*.05))*smoothstep(.48,.66,fb(wp*.04))*smoothstep(.9,2.2,uAmp)*.04;
      foam=max(foam,max(max(cr*.85,streak),surf)); c=mix(c,uFoam*(uHemi*.55+.42),foam*.82);
      c=mix(plain*(uHemi*.62+uSunC*.3),c,fade);c=grade(c); for(int i=0;i<6;i++){ vec4 g=uGlow[i]; if(g.w<0.){float q=distance(vW.xz,g.xy)/g.z; c=mix(c,vec3(.012,.05,.07),.4*(1.-smoothstep(.28,1.,q+.45*(fb(wp*.18)-.5))));}else if(g.w>0.){ float q=length((vW.xz-g.xy)*vec2(1.,1.))/g.z; float a=smoothstep(1.,.25,q+(fb(wp*.16+uTime*.05)-.5)*.9); float sp=smoothstep(.58,.80,vn(wp*1.15+uTime*.5))*.75+smoothstep(.35,.9,fb(wp*.42-uTime*.1))*.45; c+=vec3(.10,.62,.60)*a*sp*g.w; } } gl_FragColor=vec4(c,smoothstep(-1.5,-.5,s));
      #include <colorspace_fragment>
    }`,
  })
}
export const WAKE = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: U,
  vertexShader:
    'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u; uniform float uTime,uDark; uniform vec3 uTint; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){ float x=abs(u.x-.5)*2.; float e=smoothstep(.16,.0,abs(x-(.16+.8*u.y)))*(1.-u.y); float m=smoothstep(.22+.25*u.y,.0,x)*pow(1.-u.y,1.6)*step(.42,vn(vec2(u.x*9.,u.y*16.-uTime*2.)))*.8; float a=max(e*step(.30,vn(vec2(u.x*14.,u.y*22.-uTime))),m); gl_FragColor=vec4(vec3(.96,.98,.95)*uTint*uDark,a*.72); }`,
})

export function terrainMaterial() {
  const m = grade(new THREE.MeshLambertMaterial({ flatShading: true }))
  const compile = m.onBeforeCompile.bind(m)
  m.onBeforeCompile = (shader, r) => {
    compile(shader, r)
    shader.vertexShader =
      'attribute vec4 field; uniform float uTide,uHigh; varying float vHigh; varying vec3 vGround;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
 vHigh=field.x+uHigh; float s=min(field.x,field.y+24.*uTide);s+=8.*uTide*(1.-smoothstep(60.,120.,abs(s)));
 vec3 transformed=position;
 transformed.y=s > -1.6 ? -min(6.,.10+(s+1.6)*.10):.02+1.17*smoothstep(1.6,14.,-s)+.5*smoothstep(16.,40.,-s);
 vec3 dry=${rgb('#d5cab0')};
 vec3 tone=dry;
 ${['#d5cab0', '#d5cab0', BIOME[3], BIOME[4], '#a3ad86', BIOME[8], BIOME[2], BIOME[1]].map((c, i) => 'if(abs(field.w-' + i + '.)<.5)tone=' + rgb(c) + ';').join('')}
 vGround=mix(mix(${rgb('#9d8f73')},dry,smoothstep(3.,8.,-s)),tone,smoothstep(9.,15.,-s));
 `,
      )
    shader.fragmentShader =
      'varying float vHigh; varying vec3 vGround;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb*=mix(vGround,vec3(.95,.94,.88),1.-smoothstep(.12,.35,abs(vHigh)));',
      )
  }
  return m
}
