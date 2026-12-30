// CLI and browser use the same starting point, without inventing historical records.
import { revision, validateCity } from './validate.mjs'
export function starterCity({ id, name, era, period, theme, summary, intro, site }) {
  const [x, z] = site.at
  const home = [x, z, 9, 193, 25, 23]
  return validateCity({
    id,
    name,
    era,
    period,
    theme,
    summary,
    intro,
    seed: parseInt(revision(id), 36) % 2147483647,
    home,
    walk: [x, z > 420 ? z - 56 : z + 56, z > 420 ? 180 : 0],
    sites: [site],
  })
}
export function issueBody(proposal, consent = false) {
  const json = JSON.stringify(proposal).replaceAll('`', '\\u0060')
  return [
    '这是一份城阙志社区提案，需核实来源、空间关系与再发布许可。',
    '',
    consent
      ? '我确认有权提交自己的描述和数据，同意按 CC BY 4.0 发布这些贡献。'
      : '- [ ] 我确认有权提交自己的描述和数据，同意按 CC BY 4.0 发布这些贡献。',
    '',
    '```json',
    json,
    '```',
  ].join('\n')
}
