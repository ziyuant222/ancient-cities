import { fit, cast } from './actors.mjs'
import { Cloth } from './weave.mjs'
import { skin } from './skin.mjs'
import { dressHair } from './hair.mjs'
import { sew } from './robes.mjs'
import { bundle } from './pack.mjs'
for (const era of (process.env.ERA || 'tang,song,qing').split(',')) {
  const people = (process.env.ACTORS?.split(',') || Object.keys(cast)).map((id) => {
    const g = new Cloth(fit(id))
    skin(g, era)
    dressHair(g, era)
    sew(g, era)
    return g
  })
  bundle(era, people, process.env.OUT || 'src/scene/people/bundles')
}
