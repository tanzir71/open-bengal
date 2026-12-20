// Every cousin.json, in order. The tools and the tests all start from this.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
export const cousins = (root = '.') =>
  readdirSync(root + '/src/cousins', { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${root}/src/cousins/${d.name}/cousin.json`))
    .map((d) => JSON.parse(readFileSync(`${root}/src/cousins/${d.name}/cousin.json`, 'utf8')))
    .sort((a, b) => a.order - b.order)
