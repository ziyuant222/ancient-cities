import { readFileSync, writeFileSync } from 'node:fs'
import { dir, load } from './store.mjs'
import { applyProposal, parseProposal } from '../src/validate.mjs'
const [file, flag] = process.argv.slice(2)
if (!file || (flag && flag !== '--apply'))
  throw Error('npm run proposal -- proposal.json [--apply]')
const p = parseProposal(readFileSync(file, 'utf8'))
const result = applyProposal(load(), p)
const path = dir + result.id + '.json'
console.log(p.action, result.name, p.site?.name ?? '', p.reason)
if (flag === '--apply') {
  writeFileSync(path, JSON.stringify(result, null, 2) + '\n', {
    flag: p.action === 'new' ? 'wx' : 'w',
  })
  console.log('已写入 cities/' + result.id + '.json，请核对 git diff 和来源。')
} else console.log('预检通过，尚未写入。确认后附加 --apply')
