// The contract between Jonaki and Open Bengal. Jonaki is built as one district module that a host runs.
// In this repo the host is a small standalone one (host.mock.js shows its shape). Later Open Bengal is the host, and nothing
// inside the district has to change. Keep this file as the only place the two meet.
// Host is the same shape as in the Chittagong handover (game-stack/chittagong/reference/integration), so one Open Bengal host runs both.
// The only additions are optional: clock.season() and the farm events. A host without them still works.
import type * as THREE from 'three'

/** Real ground. Every handover between host and district is in longitude and latitude, never in either side's metres. */
export interface LonLat {
  lon: number
  lat: number
}

export type Season = 'winter' | 'spring' | 'monsoon' | 'autumn' // the same four names in every game-stack region

/** What the host lends the district. The district never makes its own renderer, loop, wallet, clock or storage. */
export interface Host {
  readonly options?: { slow: boolean; reduced: boolean; keys: Record<string, string> }
  readonly flags?: { barJobs?: boolean }
  readonly outfit?: (name: 'khulna-farmer' | 'khulna-night' | null) => void
  readonly renderer: THREE.WebGLRenderer // one renderer for the whole game. three 0.187.0 on both sides
  readonly uiRoot: HTMLElement // an empty layer above the canvas. The host keeps the tanziro.com mark above it
  readonly clock: {
    /** game minutes since the host's run began. 1 game minute = 1 real second on both sides */
    now(): number
    advance?(minutes: number): void
    /** where the tide table starts for this run, 0 to 1. Jonaki times high water at a breached bandh from it */
    tidePhase(): number
    /** optional. If missing, the district counts seasons itself: six game days each, from the season the run started in */
    season?(): Season
  }
  readonly wallet: {
    money(): number
    /** why: a short line for the host's logbook, such as "Coconuts at Kharnia" */
    add(taka: number, why: string): void
    /** false if there is not enough. Nothing is spent then */
    spend(taka: number, why: string): boolean
  }
  /** Energy and fuel belong to the player, so they live in the host. 0 to 1. Fuel is the motor van's diesel; the pedal van needs none */
  readonly needs: {
    get(): { energy: number; fuel: number }
    set(n: Partial<{ energy: number; fuel: number }>): void
  }
  /** Local storage, already prefixed by the host. The district uses its own keys under it: "khulna.run.a", "khulna.cards" and so on */
  readonly storage: {
    getItem(k: string): string | null
    setItem(k: string, v: string): void
    removeItem(k: string): void
  }
  /** Actions, not keys. The host owns remapping, touch and gamepad. Jonaki reads moveX, moveZ and the actions in handover/01-game.md */
  readonly input: {
    axis(name: 'moveX' | 'moveZ'): number
    pressed(name: string): boolean
    held(name: string): boolean
  }
  /** Paths under public/ are served by the host. The district asks for its own files through this. */
  readonly assets: { url(path: string): string } // url('khulna/world/manifest.json')
  readonly events: {
    emit(name: HostEvent, data?: unknown): void
    on(name: HostEvent, fn: (data?: unknown) => void): () => void
  }
  readonly lang: 'en' | 'bn'
}

/** What the district tells the host, and the host may tell the district. */
export type HostEvent =
  | 'district:ready'
  | 'district:leave' // the player rode, rowed or took a bus out through a door: data is a Door and a LonLat
  | 'job:done'
  | 'job:failed' // data: { title, pay, score }
  | 'name:marked'
  | 'name:lost' // the good name. Lost means barred from Khulna jobs, see 07-joining-open-bengal.md
  | 'farm:report' // data: what the homestead did while the player was away, for the host's logbook
  | 'card:new' // data: { place, pattern }. A new firefly card, kept across runs
  | 'audio:cue'
  | 'audio:mood'
  | 'host:save'
  | 'host:pause'
  | 'host:resume'

/** A way in or out of the district: at the edge of its map, or a station in Khulna city. */
export interface Door {
  id: string
  kind: 'road' | 'rail' | 'water'
  at: LonLat
  game: [number, number]
  to: string
}

export interface DistrictModule {
  readonly id: 'khulna'
  readonly name: { en: 'Khulna'; bn: 'খুলনা' }
  /** The real box around the map: about 89.20 to 89.70 east, 22.28 to 23.02 north. Only Khulna district is playable inside it, so use contains() */
  readonly bounds: { west: number; east: number; north: number; south: number }
  /** true if this real point is on ground the district plays: inside the map and a ground id under 128 */
  contains(at: LonLat): boolean
  readonly doors: Door[]
  /** Load world data and models. Called once, before the first enter() */
  load(host: Host): Promise<void>
  /** The player arrives. at: where the host last had them, snapped by the district to the nearest door or road.
   *  The homestead catches up first: the farm runs the game minutes since the last leave(), a whole game day at a time */
  enter(at: LonLat, from: Door['id'] | 'start'): void
  /** One fixed step, 1/60 s. The district moves its own world */
  step(dt: number): void
  /** Draw. The host calls render(), the district fills its own scene and camera */
  render(alpha: number): { scene: THREE.Scene; camera: THREE.Camera }
  /** Plain JSON, small: the farm, the job, the live skill, streak, marks, tools, cards, recent places. Under 60 KB */
  save(): unknown
  restore(data: unknown): void
  /** Wait for streamed terrain at a restored pose before revealing the district. */
  prepareView?(): Promise<void>
  leave(): LonLat
  dispose(): void
}
