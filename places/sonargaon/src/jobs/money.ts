let millions = false
export function setMillions(value: boolean) {
  millions = value
}
// Lakh and crore, the way people in Bangladesh say it. 2,860,000 is 28.6 lakh.
export const group = (n: number) => {
  const s = String(Math.round(Math.abs(n))),
    h = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ','),
    t = s.slice(-3)
  return (n < 0 ? '-' : '') + (h ? h + ',' + t : t)
}
const trim = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''))
export const short = (n: number) => {
  const a = Math.abs(n),
    s = n < 0 ? '-' : ''
  if (millions) return a >= 1e6 ? s + trim(a / 1e6) + ' million' : Math.round(n).toLocaleString('en-US')
  return a >= 1e7 ? s + trim(a / 1e7) + ' crore' : a >= 1e5 ? s + trim(a / 1e5) + ' lakh' : group(n)
}
