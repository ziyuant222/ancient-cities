import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load } from '../scripts/store.mjs'
import {
  validateCatalog,
  validateCity,
  validateSite,
  parseProposal,
  revision,
  applyProposal,
  safeUrl,
  validId,
} from '../src/validate.mjs'
import { starterCity, issueBody } from '../src/shared.mjs'
import { starterPlan, themes } from '../src/catalog.mjs'
const all = load()
const c = all.find((c) => c.id === 'changan'),
  s = c.sites[0]
const p = {
  version: 1,
  cityId: c.id,
  action: 'edit',
  previous: revision(s),
  site: { ...s, text: s.text + ' 增补。' },
  reason: '测试修订',
}
test('the four capitals remain selectable and valid', () => {
  assert.ok(['changan', 'bianjing', 'linan', 'beijing'].every((id) => all.some((c) => c.id === id)))
  for (const city of all) validateCity(city)
})
test('editor round trip and conflict detection', () => {
  const fromIssue = parseProposal(issueBody(p))
  const updated = applyProposal(all, fromIssue)
  assert.deepEqual(fromIssue, p)
  assert.equal(updated.sites[0].text, p.site.text)
  assert.notEqual(updated.sites[0], s)
  assert.throws(() => applyProposal([updated], p), /已变化/)
  assert.throws(() => applyProposal(all, { ...p, site: s }), /没有改动/)
})
test('new settlements use all four seeded layouts, not a fixed allowlist', () => {
  for (const theme of Object.keys(themes)) {
    const next = starterCity({
      id: 'test-town',
      theme,
      name: '示例',
      era: '唐',
      period: '示例',
      summary: '示例',
      intro: '示例',
      site: s,
    })
    const proposal = { version: 1, cityId: next.id, action: 'new', city: next, reason: '新对象' }
    validateCatalog([...all, applyProposal(all, proposal)])
    validateCity({ ...next, plan: starterPlan(theme) })
    assert.throws(() => applyProposal([...all, next], proposal), /已存在/)
  }
})
test('additional site enters city exactly once', () => {
  const a = {
    version: 1,
    cityId: c.id,
    action: 'add',
    site: { ...s, id: 'hall-2' },
    reason: 'test',
  }
  const next = applyProposal(all, a)
  assert.equal(next.sites.length, c.sites.length + 1)
  assert.throws(() => applyProposal([next], a), /已有这个 ID/)
})
test('reject invalid sources, unsafe IDs and nonfinite dimensions', () => {
  for (const id of ['', '../site', 'a/b', 'name.json', 'A', '__proto__', 'a\nb', 'nul', 'a--b'])
    assert.equal(validId(id), false)
  for (const url of [
    'http://example.com',
    'javascript:1',
    'data:,a',
    'https://a:b@abc.com',
    'file:///etc',
    'https://x.abc/#<x>',
  ])
    assert.equal(safeUrl(url), false)
  assert.throws(() => validateSite({ ...s, evidence: [] }), /证据/)
  assert.throws(() => validateCity({ ...c, home: [1, 2, 3, NaN, 5, 6] }))
  assert.throws(() => validateCity({ ...c, sites: [s, s] }), /重复/)
  assert.throws(() =>
    validateCity({
      ...c,
      plan: { ways: [], lakes: [], zones: [{ kind: 'house', rect: [0, 0, 1e9, 32] }] },
    }),
  )
  assert.throws(() => applyProposal(all, { ...p, action: 'delete' }))
  assert.throws(() => applyProposal(all, { ...p, site: { ...p.site, kind: 'constructor' } }))
})
test('JSON in Issue remains one code block with arbitrary backticks', () => {
  const tricky = { ...p, reason: 'test ``` example' }
  assert.deepEqual(parseProposal(issueBody(tricky)), tricky)
})
