import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { load } from './store.mjs'
import { isDeepStrictEqual } from 'node:util'

// Report changed records in the Actions job summary without posting as the reviewer.
function differences(a, b, except = []) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((k) => !except.includes(k) && !isDeepStrictEqual(a[k], b[k]))
    .join(', ')
}
function index(rows) {
  return new Map(rows.map((row) => [row.id, row]))
}
function safe(value) {
  return String(value).replace(/[\x00-\x1f|<>\[\]\\*!`]/g, ' ')
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8e6 })
const base = process.argv[2] ?? process.env.BASE_SHA ?? git('rev-parse', 'HEAD').trim()
if (!/^[0-9a-f]{40,64}$/i.test(base)) throw Error('请提供完整的基线提交 SHA')
const before = index(
  git('ls-tree', '-r', '--name-only', base, 'cities/')
    .trim()
    .split('\n')
    .filter((path) => /^cities\/[a-z0-9-]+\.json$/.test(path))
    .map((path) => JSON.parse(git('show', base + ':' + path))),
)
const after = index(load())
const rows = []
function report(city, name, action, fields, counts) {
  rows.push([city, name, action, fields || '—', counts].map(safe))
}
for (const id of new Set([...before.keys(), ...after.keys()])) {
  const a = before.get(id),
    b = after.get(id)
  if (!a || !b)
    report(
      id,
      (b ?? a).name,
      b ? '新城市' : '移除城市',
      '城市记录',
      (b ?? a).sites.length + ' 处地标',
    )
  else {
    const fields = differences(a, b, ['plan', 'sites'])
    if (fields) report(id, b.name, '城志', fields, '')
    const layers = differences(a.plan ?? {}, b.plan ?? {})
    if (layers)
      report(
        id,
        b.name,
        '城图',
        layers,
        (a.plan?.evidence?.length ?? 0) + ' → ' + (b.plan?.evidence?.length ?? 0),
      )
    const ids = (c) => c.sites.map((s) => s.id).join('/')
    if (ids(a) !== ids(b))
      report(id, b.name, '导览顺序或清单', 'sites', a.sites.length + ' → ' + b.sites.length)
  }
  const first = index(a?.sites ?? []),
    second = index(b?.sites ?? [])
  for (const key of new Set([...first.keys(), ...second.keys()])) {
    const s = first.get(key),
      t = second.get(key)
    if (isDeepStrictEqual(s, t)) continue
    report(
      id,
      (t ?? s).name + ' (' + key + ')',
      s ? (t ? '修订' : '移除') : '新增',
      s && t ? differences(s, t) : '地标记录',
      (s?.evidence?.length ?? 0) + ' → ' + (t?.evidence?.length ?? 0),
    )
  }
}
const msg = [
  '## 城市数据变更',
  '',
  rows.length
    ? '| 城市 | 对象 | 变更 | 涉及字段 | 依据数或规模 |\n| --- | --- | --- | --- | --- |'
    : '本次没有改动城市记录。',
  ...rows.slice(0, 300).map((row) => '| ' + row.join(' | ') + ' |'),
  rows.length > 300 ? '另有 ' + (rows.length - 300) + ' 条变化，请按文件核对。' : '',
  '请核实资料支持的具体判断、适用年代、推演范围、再发布授权与实际画面。',
  '',
].join('\n')
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, msg)
console.log(msg)
