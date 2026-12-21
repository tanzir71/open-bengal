import type { Host } from '../../district'
import type { Run } from './run'
// Let the original run arithmetic use the host wallet, without storing a second balance.
export function bindWallet(run: Run, wallet: Host['wallet']) {
  Object.defineProperty(run, 'money', {
    configurable: true,
    enumerable: false,
    get: () => wallet.money(),
    set: (value: number) => {
      const delta = value - wallet.money()
      if (delta > 0) wallet.add(delta, run.job?.type || 'Khulna haat')
      else if (delta < 0) wallet.spend(-delta, 'Khulna purchase')
    },
  })
}
