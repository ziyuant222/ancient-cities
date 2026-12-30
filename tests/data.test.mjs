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
      site: { ...s, at: [0, 0], view: [0, 0, ...s.view.slice(2)] },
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
  assert.throws(() => validateSite({ ...s, evidence: [] }, c), /证据/)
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

test('layout proposals are local, source-backed, validated and revision checked', () => {
  const land = {
    version: 1,
    cityId: c.id,
    action: 'layout',
    previous: revision(c.plan),
    source: s.evidence[0],
    reason: '示例',
    edits: [
      {
        layer: 'zones',
        index: c.plan.zones.length,
        value: { kind: 'garden', rect: [-455, 74, 18, 22] },
      },
    ],
  }
  const before = JSON.stringify(c)
  const revised = applyProposal(all, parseProposal(issueBody(land, true)))
  assert.equal(revised.plan.zones.length, c.plan.zones.length + 1)
  assert.deepEqual(revised.plan.evidence.at(-1), s.evidence[0])
  assert.equal(before, JSON.stringify(c))
  assert.throws(() => applyProposal([revised], land), /城图已更新/)
  assert.throws(() => applyProposal(all, { ...land, source: undefined }), /提供依据/)
  assert.throws(() =>
    applyProposal(all, { ...land, edits: [{ layer: '__proto__', index: 0, value: null }] }),
  )
  assert.throws(() =>
    applyProposal(all, {
      ...land,
      edits: [{ layer: 'ways', index: 0, value: { kind: 'river', width: -2, points: [] } }],
    }),
  )
  assert.throws(() =>
    applyProposal(all, { ...land, edits: [{ layer: 'lakes', index: -1, value: null }] }),
  )
  assert.throws(() =>
    applyProposal(all, {
      ...land,
      edits: [{ layer: 'zones', index: 0, value: { kind: 'house', rect: [-2, 0, Infinity, 40] } }],
    }),
  )
  const short = { ...land, source: undefined, edits: [{ layer: 'routes', index: 0, value: null }] }
  assert.equal(applyProposal(all, short).plan.routes.length, c.plan.routes.length - 1)
})
test('unconfirmed copies leave an unchecked data licence box', () => {
  assert.ok(issueBody(p).includes('- [ ]'))
  assert.ok(!issueBody(p, true).includes('- [ ]'))
})

import { evidenceRows, evidenceCsv } from '../scripts/evidence.mjs'
test('evidence table preserves each claim and escapes spreadsheet formulas', () => {
  const rows = evidenceRows(all)
  assert.equal(
    rows.length,
    all.flatMap((c) => [...(c.plan?.evidence ?? []), ...c.sites.flatMap((s) => s.evidence)]).length,
  )
  assert.ok(rows.every((r) => r.license === 'CC-BY-4.0'))
  const csv = evidenceCsv([{ city: '=example()', title: 'one "name", with comma' }])
  assert.ok(csv.includes("'=example()"))
  assert.ok(csv.includes('"one ""name"", with comma"'))
  for (const id of ['index', 'evidence', 'manifest'])
    assert.throws(() => validateCity({ ...c, id }), /保留/)
})

test('every specific roof covering points to a claim at this site', () => {
  const base = { ...s, kind: 'hall', levels: 1, at: [0, 0], view: [0, 0, ...s.view.slice(2)] }
  for (const evidence of [0, 0.5, s.evidence.length + 1, null, '3']) {
    assert.throws(() => validateSite({ ...base, roof: { material: 'grey', evidence } }), /依据/)
  }
  assert.throws(() => validateSite({ ...base, roof: { material: 'asphalt', evidence: 1 } }), /材料/)
  assert.throws(
    () =>
      validateSite({
        ...base,
        roof: { material: 'grey', evidence: 1, url: 'https://example.org' },
      }),
    /未知/,
  )
  assert.throws(() => validateSite({ ...base, kind: 'bow' }), /屋面/)
  const roof = { material: 'greyGreen', evidence: 3 }
  const candidate = { ...p, site: { ...s, roof, levels: 2 } }
  const applied = applyProposal(all, parseProposal(issueBody(candidate)))
  assert.deepEqual(applied.sites[0].roof, roof)
  assert.equal(applied.sites[0].levels, 2)
})

test('gate passage count is distinct from the number of bays', () => {
  const site = all.find((c) => c.id === 'bianjing').sites.find((s) => s.id === 'xuande')
  assert.equal(site.bays, 7)
  assert.equal(site.passages, 5)
  for (const n of [0, 1.5, 8, '2', null])
    assert.throws(() => validateSite({ ...site, passages: n }), /门道数/)
  assert.throws(() => validateSite({ ...site, kind: 'hall' }), /城门/)
})
