import type { City } from './types'
import { validateCatalog } from './validate.mjs'
const rows = Object.values(
  import.meta.glob<City>('../cities/*.json', { eager: true, import: 'default' }),
)
const names = ['changan', 'bianjing', 'linan', 'beijing']
const pos = (id: string) => (names.includes(id) ? names.indexOf(id) : names.length)
export const cities: City[] = validateCatalog(
  rows.sort((a, b) => pos(a.id) - pos(b.id) || a.id.localeCompare(b.id)),
)
