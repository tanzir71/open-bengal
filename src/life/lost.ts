// Is the player lost? Pure: told what happens, says when a reminder is due. It is meant to be right rarely rather than often:
// a reminder that comes while you are busy is worse than none.
export const LOST = {
  settleS: 40, // after arriving, leave them alone
  stillS: 25, // no key and no progress for this long: standing and wondering
  awayS: 120, // no key for this long: gone for tea. Say nothing to an empty chair
  stuckS: 80, // playing, but nothing has come of it
  windingShare: 0.35, // and they end up within this share of the way they covered: going in circles
  longS: 300, // nothing for this long, whatever they do
  gapS: 180, // between two reminders
  most: 3, // in one visit
}
export type Lost = ReturnType<typeof makeLost>
export function makeLost() {
  let born = 0,
    moved = 0, // last time something came of it
    touched = 0,
    told = -1e9,
    n = 0,
    mark = '',
    path: { t: number; x: number; z: number }[] = []
  return {
    /** A new place, or a new goal */
    arrive(t: number) {
      born = moved = touched = t
      told = -1e9
      n = 0
      mark = ''
      path = []
    },
    /** Any key, tap or stick */
    touch(t: number) {
      touched = t
    },
    /** A map, a card or the pause screen was open until t: that time does not count */
    quiet(t: number) {
      moved = Math.max(moved, t - LOST.stillS * 0.5)
      touched = t
    },
    /** Call once a second or so. Returns 0, or which reminder this is: 1, 2, 3 */
    look(t: number, progress: string, at: [number, number] | null) {
      if (progress !== mark) ((mark = progress), (moved = t), (path = []))
      if (at && (!path.length || t - path.at(-1)!.t >= 5)) path.push({ t, x: at[0], z: at[1] })
      while (path.length && t - path[0].t > LOST.stuckS) path.shift()
      const since = t - moved,
        idle = t - touched
      if (n >= LOST.most || t - born < LOST.settleS || t - told < LOST.gapS || idle > LOST.awayS) return 0
      let way = 0
      for (let i = 1; i < path.length; i++) way += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
      const net = path.length > 1 ? Math.hypot(path.at(-1)!.x - path[0].x, path.at(-1)!.z - path[0].z) : 0
      const still = idle > LOST.stillS && since > LOST.stillS,
        circling = idle < LOST.stillS && since > LOST.stuckS && net <= way * LOST.windingShare
      if (!still && !circling && since < LOST.longS) return 0
      told = t
      return ++n
    },
  }
}
