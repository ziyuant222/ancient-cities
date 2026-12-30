import { rangeNote } from '../src/catalog.mjs'
// A row describes a sourced claim. Its coordinates refer to the narrative scene, not the earth.
export function evidenceRows(cities) {
  const rows = []
  for (const c of cities) {
    const add = (source, s) =>
      rows.push({
        cityId: c.id,
        city: c.name,
        era: c.era,
        period: c.period,
        siteId: s?.id ?? '',
        site: s?.name ?? '城图',
        basis: source.basis,
        claim: source.claim,
        title: source.title,
        url: source.url,
        uncertain: s?.uncertain ?? rangeNote(c),
        license: 'CC-BY-4.0',
      })
    for (const e of c.plan?.evidence ?? []) add(e)
    for (const s of c.sites) for (const e of s.evidence) add(e, s)
  }
  return rows
}
export function evidenceCsv(rows) {
  // Prefix spreadsheet formula characters in untrusted contributions and quote every cell.
  const cell = (value) => {
    const s = String(value)
    return '"' + (/^\s*[=+@\-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  const header = [
    '城市ID',
    '城名',
    '朝代',
    '时段',
    '地标ID',
    '地标',
    '依据类型',
    '资料支持的判断',
    '资料题名',
    '来源链接',
    '推演与存疑',
    '自建数据许可',
  ]
  return (
    '\uFEFF' +
    [header, ...rows.map((row) => Object.values(row))]
      .map((row) => row.map(cell).join(','))
      .join('\r\n') +
    '\r\n'
  )
}
