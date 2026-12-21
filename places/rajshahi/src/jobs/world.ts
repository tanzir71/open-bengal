// From reference/missions/world.js
// Job sites from public/world/places.json. Pure: no Three.js, no fetch. The game passes the parsed file in.
/** Which part of the mango belt a place is in. The big job moves between these and does not repeat the last two. */
export const AREA = {
  rajshahi: 'rajshahi',
  baneshwar: 'rajshahi',
  puthia: 'rajshahi',
  charghat: 'rajshahi',
  bagha: 'rajshahi',
  natore: 'rajshahi',
  mohanpur: 'rajshahi',
  chapai: 'chapai',
  shibganj: 'chapai',
  kansat: 'chapai',
  sona_masjid: 'chapai',
  bholahat: 'chapai',
  rohanpur: 'chapai',
  godagari: 'barind',
  tanore: 'barind',
  amnura: 'barind',
  nachole: 'barind',
  niamatpur: 'naogaon',
  porsha: 'naogaon',
  sapahar: 'naogaon',
  naogaon: 'naogaon',
}
export const AREA_EN = {
  rajshahi: 'Rajshahi side',
  chapai: 'Chapai side',
  barind: 'the Barind',
  naogaon: 'Naogaon side',
}
/** What each place can host, read from its parts. */
export function sitesFrom(places: import('../world/map').Place[]) {
  return places.map((p) => ({
    id: p.id,
    key: p.key,
    name: p.en,
    bn: p.bn,
    kind: p.kind,
    area: AREA[p.key as keyof typeof AREA],
    x: p.board[0],
    z: p.board[1],
    links: p.links,
    haat: !!p.arots,
    station: !!p.station,
    courier: !!p.courier,
    sight: p.sight?.en || null,
    packhouse: ['rajshahi', 'shibganj', 'sapahar'].includes(p.key),
    old: (p.baguns || []).filter((b) => !b.young).length,
    young: (p.baguns || []).filter((b) => b.young).length,
    baguns: (p.baguns || []).map((b, i) => ({ i, x: b.x, z: b.z, young: b.young })),
  }))
}
