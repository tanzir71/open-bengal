// The contract between High Water and open-bengal. High Water is built as one district module that a host runs.
// In this repo the host is a small standalone one (host.mock.js shows its shape). Later open-bengal is the host, and nothing
// inside the district has to change. Keep this file as the only place the two meet.
import type * as THREE from 'three'

/** Real ground. Every handover between host and district is in longitude and latitude, never in either side's metres. */
export interface LonLat {
  lon: number
  lat: number
}

/** What the host lends the district. The district never makes its own renderer, loop, wallet, clock or storage. */
export interface Host {
  readonly renderer: THREE.WebGLRenderer // one renderer for the whole game. three 0.187.0 on both sides
  readonly uiRoot: HTMLElement // an empty layer above the canvas. The host keeps the tanziro.com mark above it
  readonly clock: {
    /** game minutes since the host's run began. 1 game minute = 1 real second on both sides */
    now(): number
    /** where the tide table starts for this run, 0 to 1. The host keeps it so the tide matches everywhere on the coast */
    tidePhase(): number
  }
  readonly wallet: {
    money(): number
    /** why: a short line for the host's logbook, such as "Lash at J-3" */
    add(taka: number, why: string): void
    /** false if there is not enough. Nothing is spent then */
    spend(taka: number, why: string): boolean
  }
  /** Energy and fuel belong to the player, so they live in the host. 0 to 1 */
  readonly needs: {
    get(): { energy: number; fuel: number }
    set(n: Partial<{ energy: number; fuel: number }>): void
  }
  /** Local storage, already prefixed by the host. The district uses its own keys under it: "ctg-port.run.a" and so on */
  readonly storage: {
    getItem(k: string): string | null
    setItem(k: string, v: string): void
    removeItem(k: string): void
  }
  /** Actions, not keys. The host owns remapping, touch and gamepad. */
  readonly input: {
    axis(name: 'moveX' | 'moveZ' | 'trolley' | 'hoist'): number
    pressed(name: string): boolean
    held(name: string): boolean
  }
  /** Paths under public/ are served by the host. The district asks for its own files through this. */
  readonly assets: { url(path: string): string } // url('ctg-port/world/manifest.json')
  readonly events: {
    emit(name: HostEvent, data?: unknown): void
    on(name: HostEvent, fn: (data?: unknown) => void): () => void
  }
  readonly lang: 'en' | 'bn'
}

/** What the district tells the host, and the host may tell the district. */
export type HostEvent =
  | 'district:ready'
  | 'district:leave' // the player walked or drove out through a door: data is a Door and a LonLat
  | 'job:done'
  | 'job:failed' // data: { title, pay, score }
  | 'pass:punched'
  | 'pass:taken' // the gate pass. Taken means barred from port jobs, see 07-open-bengal.md
  | 'storm:signal' // data: { signal: 3..10, alert: 1..4 }. The host may raise it, the district must obey it
  | 'host:pause'
  | 'host:resume'

/** A way in or out of the district, at the edge of its map. */
export interface Door {
  id: string
  kind: 'road' | 'rail' | 'water'
  at: LonLat
  game: [number, number]
  to: string
}

export interface DistrictModule {
  readonly id: 'ctg-port'
  readonly name: { en: 'Chittagong Port'; bn: 'চট্টগ্রাম বন্দর' }
  /** The real box around the district: about 91.680 to 91.948 east, 22.136 to 22.413 north. The lens bends its edges, so use contains() */
  readonly bounds: { west: number; east: number; north: number; south: number }
  /** true if this real point is inside the district's map. The host stops drawing its own ground there */
  contains(at: LonLat): boolean
  readonly doors: Door[]
  /** Load world data and models. Called once, before the first enter() */
  load(host: Host): Promise<void>
  /** The player arrives. at: where the host last had them, snapped by the district to the nearest door or quay */
  enter(at: LonLat, from: Door['id'] | 'start'): void
  /** One fixed step, 1/60 s. The district moves its own world */
  step(dt: number): void
  /** Draw. The host calls render(), the district fills its own scene and camera */
  render(alpha: number): { scene: THREE.Scene; camera: THREE.Camera }
  /** Plain JSON, small. The host stores it inside its own save */
  save(): unknown
  restore(data: unknown): void
  leave(): LonLat
  dispose(): void
}
