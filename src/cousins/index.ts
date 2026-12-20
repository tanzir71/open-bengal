// Finds every cousin by itself. There is no list to edit.
import { register, type Adapter, type Cousin } from '../life/roles'
const what = import.meta.glob<Cousin>('./*/cousin.json', { eager: true, import: 'default' }),
  how = import.meta.glob<Adapter>('./*/adapter.ts', { eager: true, import: 'default' })
register(Object.entries(what).map(([f, c]) => [c, how[f.replace('cousin.json', 'adapter.ts')]]))
