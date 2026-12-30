import { load } from './store.mjs'
const cities = load()
for (const c of cities)
  console.log(
    c.name,
    c.sites.length,
    '处地标',
    c.sites.reduce((n, f) => n + f.evidence.length, c.plan?.evidence?.length ?? 0),
    '条依据',
  )
console.log(cities.length, '座城市，结构检查完成。具体史料与图像由人工审核。')
