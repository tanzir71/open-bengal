// From ../kolkata/src/ui/export.ts
import type { makeSaves } from '../jobs/save'
type Game = { saves: ReturnType<typeof makeSaves>; importReport: string; revision: number }
function download(data: string, name: string) {
  const a = document.createElement('a')
  a.download = name
  a.href = data
  a.click()
}
export function backup(g: Game) {
  download('data:text/plain;charset=utf-8,' + encodeURIComponent(g.saves.exportAll()), 'madhumas.txt')
}
export function restore(g: Game, update: () => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.txt'
  input.onchange = async () => {
    try {
      const file = input.files?.[0]
      if (!file || file.size > 2000000) throw Error()
      const result = g.saves.importAll(await file.text())
      if (!result.ok) throw Error()
      g.importReport = result.added + ' runs added'
    } catch {
      g.importReport = 'Could not read this backup.'
    }
    g.revision++
    update()
  }
  input.click()
}
