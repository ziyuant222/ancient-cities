import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { starterCity } from '../src/shared.mjs'
import { validId } from '../src/validate.mjs'
import { load, dir } from './store.mjs'
const [id, file] = process.argv.slice(2)
if (!validId(id)) throw Error('npm run city:new -- city-id [brief.json]，ID 用小写英文或短横线。')
if (load().some((c) => c.id === id)) throw Error('城市 ID 已存在')
if (!file) {
  const brief = {
    name: '',
    era: '',
    period: '',
    theme: 'tang',
    summary: '',
    intro: '',
    site: {
      id: 'first-site',
      name: '',
      kind: 'hall',
      at: [0, 0],
      text: '',
      uncertain: '',
      evidence: [{ basis: '文献', claim: '', title: '', url: '' }],
    },
  }
  mkdirSync('.local', { recursive: true })
  writeFileSync(resolve('.local', id + '.json'), JSON.stringify(brief, null, 2) + '\n', {
    flag: 'wx',
  })
  console.log(
    '请补齐 .local/' +
      id +
      '.json 里的空白，包含资料来源。完成后运行 npm run city:new -- ' +
      id +
      ' .local/' +
      id +
      '.json',
  )
} else {
  const c = starterCity({ ...JSON.parse(readFileSync(file, 'utf8')), id })
  writeFileSync(dir + id + '.json', JSON.stringify(c, null, 2) + '\n', { flag: 'wx' })
  console.log('已添加 cities/' + id + '.json，运行 npm run dev 预览')
}
