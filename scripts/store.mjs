import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateCatalog } from '../src/validate.mjs'
export const dir = fileURLToPath(new URL('../cities/', import.meta.url))
export function load() {
  const cities = readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.name.endsWith('.json'))
    .map((file) => {
      if (!file.isFile()) throw Error('城市数据只允许普通文件')
      const data = JSON.parse(readFileSync(dir + file.name, 'utf8'))
      if (file.name !== data.id + '.json') throw Error('文件名和城市 ID 不一致 ' + file.name)
      return data
    })
  if (!cities.length) throw Error('请至少提供一个城市')
  return validateCatalog(cities)
}
