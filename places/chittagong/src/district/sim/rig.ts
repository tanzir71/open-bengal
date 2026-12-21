import * as hook from './hook'
import { HOOK } from '../tuning'
export function hookInfo(h: any) {
  const t = hook.target(h)
  if (!t) return
  const q = hook.loadPos(h),
    dx = t.x - q.x,
    dy = q.y - t.y,
    swing = q.x - h.x
  const ready =
    Math.abs(dx) <= (h.signaller ? HOOK.landTolSignallerM : HOOK.landTolM) &&
    Math.abs(swing) <= HOOK.landSwingM &&
    dy <= 0.02
  return { q, t, dx, dy, swing, ready }
}
