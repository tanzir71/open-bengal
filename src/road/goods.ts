// From reference/journey/goods.js, TypeScript port with the same rules.
// What travels, where it comes from, who wants it. size: hand (on your lap), roof (bus roof or truck), load (a truck of it).
// freshH: hours before it is worth less. season: only then.
export type Good = {
  en: string
  size: 'hand' | 'roof' | 'load'
  kg: number
  from: string[]
  to: string[]
  freshH?: number
  season?: string[]
}
export const GOODS: Record<string, Good> = {
  hilsa: {
    en: 'Hilsa on ice',
    size: 'roof',
    kg: 40,
    freshH: 16,
    from: ['kuakata', 'barishal', 'daulatdia', 'mongla'],
    to: ['gabtoli', 'sayedabad', 'kolkata', 'bogura', 'cumilla'],
  },
  shutki: {
    en: 'Dried fish',
    size: 'roof',
    kg: 35,
    from: ['coxsbazar', 'teknaf', 'kuakata'],
    to: ['chattogram', 'sylhet', 'sayedabad', 'mymensingh'],
  },
  tea: {
    en: 'Tea chests',
    size: 'roof',
    kg: 50,
    from: ['sreemangal', 'sylhet', 'moulvibazar', 'panchagarh'],
    to: ['chattogram', 'mohakhali', 'kolkata', 'khulna', 'rajshahi'],
  },
  jamdani: {
    en: 'Jamdani saris',
    size: 'hand',
    kg: 4,
    from: ['mograpara'],
    to: ['mohakhali', 'sylhet', 'kolkata', 'chattogram', 'rangpur'],
  },
  doi: {
    en: 'Bogura curd',
    size: 'hand',
    kg: 8,
    freshH: 18,
    from: ['bogura'],
    to: ['mohakhali', 'rangpur', 'rajshahi', 'mymensingh'],
  },
  rosmalai: {
    en: 'Cumilla rosmalai',
    size: 'hand',
    kg: 5,
    freshH: 14,
    from: ['cumilla'],
    to: ['sayedabad', 'chattogram', 'sylhet', 'mograpara'],
  },
  chomchom: {
    en: 'Tangail chomchom',
    size: 'hand',
    kg: 5,
    freshH: 30,
    from: ['tangail'],
    to: ['mohakhali', 'mymensingh', 'bogura', 'jashore'],
  },
  mango: {
    en: 'Rajshahi mangoes',
    size: 'load',
    kg: 5000,
    freshH: 40,
    season: ['summer', 'monsoon'],
    from: ['rajshahi', 'chapai'],
    to: ['gabtoli', 'chattogram', 'sylhet', 'barishal'],
  },
  melon: {
    en: 'Watermelons',
    size: 'load',
    kg: 6000,
    freshH: 60,
    season: ['summer'],
    from: ['kalapara', 'patuakhali'],
    to: ['sayedabad', 'bogura', 'cumilla', 'jashore'],
  },
  pineapple: {
    en: 'Hill pineapples',
    size: 'load',
    kg: 4500,
    freshH: 48,
    season: ['summer', 'monsoon'],
    from: ['rangamati', 'khagrachhari', 'sreemangal'],
    to: ['chattogram', 'sayedabad', 'cumilla'],
  },
  gur: {
    en: 'Date palm gur',
    size: 'roof',
    kg: 30,
    season: ['winter'],
    from: ['jashore', 'jhenaidah', 'faridpur'],
    to: ['gabtoli', 'sylhet', 'chattogram', 'kolkata'],
  },
  rice: {
    en: 'Rice',
    size: 'load',
    kg: 8000,
    from: ['rangpur', 'natore', 'bogura', 'ashuganj', 'thakurgaon'],
    to: ['gabtoli', 'chattogram', 'barishal', 'sylhet', 'coxsbazar'],
  },
  stone: {
    en: 'Sylhet sand',
    size: 'load',
    kg: 9000,
    from: ['jaflong', 'sunamganj'],
    to: ['bhairab', 'mymensingh', 'narsingdi'],
  },
  salt: {
    en: 'Sea salt',
    size: 'load',
    kg: 8000,
    season: ['winter', 'summer'],
    from: ['coxsbazar', 'chakaria'],
    to: ['chattogram', 'narsingdi', 'khulna'],
  },
  medicine: {
    en: 'Medicine',
    size: 'hand',
    kg: 3,
    freshH: 14,
    from: ['mohakhali', 'sayedabad', 'chattogram'],
    to: ['kuakata', 'dighinala', 'sunamganj', 'teknaf', 'tetulia', 'rangamati', 'mongla'],
  },
  books: {
    en: 'College Street books',
    size: 'hand',
    kg: 12,
    from: ['kolkata'],
    to: ['mohakhali', 'rajshahi', 'sylhet', 'khulna'],
  },
  nakshi: {
    en: 'Nakshi quilts',
    size: 'hand',
    kg: 9,
    from: ['jashore', 'rajshahi'],
    to: ['mohakhali', 'coxsbazar', 'kolkata'],
  },
  parts: {
    en: 'Engine parts',
    size: 'hand',
    kg: 14,
    from: ['gabtoli', 'bogura', 'chattogram'],
    to: ['kuakata', 'mongla', 'rangamati', 'sunamganj', 'paturia', 'teknaf'],
  },
}
/** Calm errands anyone can give, at any stop. They keep every place in work. */
export const ERRANDS = [
  'A lunch box',
  'A letter for a brother',
  'Exam papers',
  'A repaired radio',
  'A school bag',
  'Spectacles',
  'A wedding card',
  'A sewing machine head',
  'Seedlings',
  'A goat kid in a basket',
]
