// From reference/missions/text.en.js
// Every line the job loop shows, in one place so a translation is one file. Fill {at}, {kg} and the rest from job.p.
export const TITLE = {
  pick: 'Pick {trees} {variety} trees for {owner}',
  haul: 'Carry {kg} kg from {from} to {to}',
  spray: 'Spray {trees} trees in bloom for {owner}',
  bag: 'Bag {trees} trees for {owner}',
  water: 'Water {trees} trees for {owner}',
  salvage: 'Gather {kg} kg of storm drop at {from}',
  courier: '{boxes} boxes to the courier at {to}',
  night: "Watch {owner}'s orchard tonight",
  gift: 'A gift box to {sight}',
  supply: 'Carry {what} to {to}',
  train: '{kg} kg on the mango train at {at}',
  truck: "Fill {buyer}'s truck at {at}",
  export: '{kg} kg of bagged {variety} for export',
  lease: 'Count the bloom at {at} and bid for the crop',
}
export const STAGE = {
  reach: 'Drive to {at}',
  crew: 'Pick up {n} pickers at {at}',
  pick: 'Pick {trees} trees',
  load: 'Load {kg} kg',
  deliver: 'Unload at {at}',
  spray: 'Spray {trees} trees',
  bag: 'Bag {trees} trees',
  water: 'Water {trees} basins',
  gather: 'Gather the fallen fruit',
  pack: 'Pack {boxes} boxes',
  guard: 'Keep watch for {hours} hours',
  transfer: 'Ride the {by} to {at}',
  train: 'Load before the train leaves at {leaveH}:00',
  inspect: 'Show the lot to the inspector',
  count: 'Walk the rows and count the bloom',
  bid: 'Make your bid',
}
export const TWIST = {
  jam: 'Trucks back up at the haat',
  puncture: 'A tyre is going soft',
  heat: 'A hot day: fruit softens fast',
  norwester: "A nor'wester this afternoon",
  check: 'The calendar check at the gate',
  rain: 'Rain on and off',
  short: 'One picker short',
}
export const SLOT = ['Calm', 'Fair', 'Bold']
export const MORNING = {
  hopper: 'Hoppers took {kg} kg of the set',
  heat: 'The heat dropped {kg} kg of fruit',
  storm: 'The wind brought down {kg} kg',
  thief: 'Someone picked {kg} kg in the night',
}
export const SETTLE = {
  paid: 'Dues paid. The orchard is yours for another year.',
  short: 'Short by Tk {short}. One mark against the orchard.',
  over: 'Three short years. The orchard goes to the lessee.',
}
export const fill = (s: string, p: Record<string, unknown>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) =>
    typeof p[k] === 'number' ? p[k].toLocaleString('en-US') : String(p[k] ?? ''),
  )

export const homeName = (home: string) => home.charAt(0).toUpperCase() + home.slice(1)
export const count = (n: number, unit: string) => n + ' ' + unit + (n === 1 ? '' : 's')
