// __NAME__: the smallest game that already fits into Open Bengal. Replace what it does, keep how it starts, saves and stops.
// The lines marked CONTRACT are what Open Bengal relies on. See ADDING_A_GAME.md there.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { panelCss } from './pixel'
import './pixel.css'
import './game.css'
import { newSeed } from './rng'
import { next, newRun, step, type Run } from './run'
import { autosave, makeSaves } from './save'

document.head.append(Object.assign(document.createElement('style'), { textContent: panelCss() }))
const ui = document.querySelector<HTMLElement>('#ui')!,
  saves = makeSaves(),
  down = new Set<string>()
let run: Run | null = null,
  stopped = false

// ---- the world
const renderer = new T.WebGLRenderer({ antialias: true }),
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400),
  sun = new T.DirectionalLight('#fff8ec', 2.2)
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
scene.background = new T.Color('#cfdcd8')
sun.position.set(-30, 55, 15)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 })
sun.shadow.mapSize.setScalar(1024)
scene.add(sun, new T.HemisphereLight('#e3ebe8', '#aeb3a4', 2))
const land = new T.Mesh(new T.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#93a271' })),
  thing = new T.Mesh(new T.IcosahedronGeometry(0.6, 0), new T.MeshLambertMaterial({ color: '#f0b32e', flatShading: true })),
  me = new T.Group()
land.receiveShadow = thing.castShadow = true
scene.add(land, thing, me)

/** CONTRACT: the player is loaded by name from models/manifest.json, one model for a man and one for a woman. Open Bengal hands over its own person here */
async function dress(who: 'm' | 'f') {
  const kit: { name: string; file: string }[] = await (await fetch('./models/manifest.json')).json(),
    g = await new GLTFLoader().loadAsync('./models/' + kit.find((m) => m.name === 'me_' + who)!.file),
    cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  g.scene.traverse((o) => {
    if (o instanceof T.Mesh) Object.assign(o, { material: cloth, castShadow: true })
  })
  me.clear()
  me.add(g.scene)
}

// ---- screens
const button = (act: string, text: string, main = false) => `<button class="btn ${main ? 'p-mustard' : 'p-ink'}" data-act="${act}"><span>${text}</span></button>`
function title() {
  run = null
  // CONTRACT: the title shows data-act="new", and data-act="resume" if there is a run to go on with. No other screen shows "new" without "play"
  ui.innerHTML = `<div class="home"><span class="t-big">__NAME__</span>${saves.loadRun() ? button('resume', 'Continue', true) : ''}${button('new', 'New game')}</div>`
}
function setup() {
  ui.innerHTML = `<div class="home"><span class="t-head">Who are you</span>${button('play-m', 'A man', true)}${button('play-f', 'A woman')}<span hidden data-act="play"></span></div>`
}
async function play(r: Run) {
  await dress(r.who)
  run = r
  stopped = false
  hud()
}
function hud() {
  ui.innerHTML = `<div class="hud p-ink" style="padding:8px 14px"><span class="t-title" id="tk"></span></div>`
}
/** CONTRACT: the pause card has one button that goes back to play, and no "new". Open Bengal shows the goal beside it */
function pause() {
  saved.now()
  stopped = true
  ui.innerHTML = `<div class="home"><span class="t-head">Paused</span>${button('play', 'Back', true)}${button('title', 'Save and quit')}</div>`
}
const acts: Record<string, () => void> = {
  play: () => ((stopped = false), hud()),
  title,
  new: setup,
  resume: () => void play(saves.loadRun() as Run),
  'play-m': () => void play(newRun(newSeed(), 'm')),
  'play-f': () => void play(newRun(newSeed(), 'f')),
}
ui.addEventListener('click', (e) => acts[(e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act ?? '']?.())
// CONTRACT: K is never used. It opens the regional map
addEventListener('keydown', (e) => (e.code === 'Escape' && run ? (stopped ? acts.play() : pause()) : down.add(e.code)))
addEventListener('keyup', (e) => down.delete(e.code))
addEventListener('blur', () => down.clear())

/** CONTRACT: saves the whole run as plain JSON, in two slots, and at once when the page is hidden. save.ts does all of it */
const saved = autosave(saves, () => run)

// ---- the loop: fixed steps, one drawing a frame
const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight)
}
resize()
addEventListener('resize', resize)
let then = performance.now(),
  owed = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  owed += Math.min(0.1, (now - then) / 1000)
  then = now
  for (; owed >= 1 / 60; owed -= 1 / 60)
    if (run && !stopped) step(run, 1 / 60, +(down.has('KeyD') || down.has('ArrowRight')) - +(down.has('KeyA') || down.has('ArrowLeft')), +(down.has('KeyW') || down.has('ArrowUp')))
  const p = run?.pose ?? { x: 0, z: 0, yaw: 0.8 },
    h = 24,
    w = (h * innerWidth) / innerHeight
  me.position.set(p.x, 0, p.z)
  me.rotation.y = p.yaw
  if (run) {
    const n = next(run)
    thing.position.set(n.x, 0.8, n.z)
    const tk = ui.querySelector('#tk')
    if (tk) tk.textContent = `Tk ${run.money} · ${run.found} found`
  }
  Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
  cam.updateProjectionMatrix()
  cam.position.set(p.x + 60, 60, p.z + 60)
  cam.lookAt(p.x, 0, p.z)
  renderer.render(scene, cam)
}
title()
requestAnimationFrame(frame)
