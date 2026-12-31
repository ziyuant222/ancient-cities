import { atlas } from './map'
import { head, cite, esc, icon, repo, openModal, $ } from './base'
import { rangeNote, canCover, roofMaterials, kinds, levelsOf, baysOf } from '../catalog.mjs'
import type { City, Site } from '../types'
export const serial = (n: number) => String(n + 1).padStart(2, '0')
export const cityList = (c: City) =>
  c.sites
    .map(
      (s, i) =>
        `<button class="entry" data-go="${s.id}"><small>${serial(i)}</small><strong>${esc(s.name)}</strong><span>${esc(kinds[s.kind])}</span>${icon('next', 16)}</button>`,
    )
    .join('')
export function openAtlas(c: City) {
  openModal(
    `${head('城图　/　' + c.era, c.name + '城图')}
 <div class="map-cols"><div>
  ${atlas(c, 'full')}<div class="legend"><span>北 ↑</span><span>城垣</span><span>水域</span><span>林地</span><span>街坊</span></div>
  <p class="fine">${rangeNote(c)}</p></div>
  <div class="map-menu">${c.id === 'changan' ? `<button class="line-btn" data-action="cinema">${icon('play')} 镜头游长安　C</button>` : ''}<button class="line-btn" data-action="overview">${icon('scan')} 三维全城鸟瞰</button><button class="line-btn" data-action="evidence">${icon('book')} 史料城图</button>${cityList(c)}</div></div>`,
    'wide',
  )
}
export function info(c: City, s?: Site) {
  if (!s)
    return `${head(c.era + '　/　' + c.period, c.name + '城志')}<div class="body">
 <p>${esc(c.intro)}</p><div class="note">这是跨时段的复原示意。${rangeNote(c)}点击地标查阅依据。</div>
 ${(c.plan?.evidence ?? []).map((e) => `<section class="cite"><p><span>城图 · ${esc(e.basis)}</span>${esc(e.claim)}</p>${cite(e.url, e.title)}</section>`).join('')}
 <div class="row-title"><h3>地标册　${c.sites.length}</h3><button class="text-btn" data-action="atlas">查看城图 ${icon('map', 16)}</button></div>
 ${cityList(c)}
 <div class="panel-actions"><button data-action="download" class="line-btn">${icon('download')}城市数据</button><button class="primary" data-action="add">${icon('addPin')}添加地标</button></div></div>`
  const i = c.sites.indexOf(s),
    levels = s.levels ?? levelsOf(s.kind),
    bays = s.bays ?? baysOf(s.kind)
  return `${head(c.era + ' · ' + c.name + '　/　' + kinds[s.kind], s.name)}
 <div class="body"><p>${esc(s.text)}</p>
 <div class="progress"><button data-action="prev" aria-label="上一处地标">${icon('prev')}</button>
 <button class="text-btn" data-action="list">${serial(i)} / ${c.sites.length}　地标册</button>
 <button data-action="next" aria-label="下一处地标">${icon('next')}</button>
 <button class="plain" data-action="share" title="复制地标链接" aria-label="复制地标链接">${icon('share')}</button>
 </div>
 ${document.getElementById('world') ? `<div class="panel-actions"><button class="line-btn" data-action="horse">从此骑马</button><button class="line-btn" data-action="bird">${icon('bird')}飞越此处</button></div>` : ''}
 ${canCover(s.kind) && !s.roof ? '<p class="fine">屋面用材待考，灰瓦仅作示意。可从「完善地标」补充实物或文献依据。</p>' : ''}
 <h3>史料依据</h3>
 ${s.evidence.map((e, i) => `<section class="cite"><p><span>${esc(e.basis)}</span>${s.roof?.evidence === i + 1 ? '<strong>屋面 · ' + roofMaterials[s.roof.material] + '</strong>　' : ''}${esc(e.claim)}</p>${cite(e.url, e.title)}</section>`).join('')}
 <h3>推演与存疑</h3><p class="note">${esc(s.uncertain)}</p>
 <details><summary>查看场景参数</summary><p>示意坐标　${s.at.join('，')}<br/>生成类型　${kinds[s.kind]} ${levels ? ' · ' + (['hall', 'gate', 'palace'].includes(s.kind) ? (levels === 1 ? '单檐' : '重檐') : levels + ' 层') : ''} ${bays ? ' · ' + bays + ' 间' : ''}${s.kind === 'gate' ? ' · ' + (s.passages ?? 3) + ' 门道' : ''}<br/>场景缩放　${s.size ?? 1} 倍</p><p class="fine">仅用于场景绘制，不代表实测尺寸。</p>${cite(repo + '/blob/main/cities/' + c.id + '.json', '在仓库查看城市数据')}</details>
 <div class="panel-actions"><button class="line-btn" data-action="walk">${icon('walk')}步行</button><button data-action="edit" class="primary">${icon('edit')}完善地标</button></div>
 </div>`
}
export function help() {
  openModal(`${head('浏览指南', '如何游城')}<div class="body">
 <h3>骑马和飞鸟</h3><p>用 F 切换，W / S 进退，A / D 转向，拖动画面环顾，按住 Shift 加速。飞行时 E 上升、Q 下降，滚轮也能升降。选「骑马」降到附近空地。初次入城直接切换会从该城的推荐街道出发。</p>
 <p>手机上用左摇杆前行、转向，右侧按住箭头升降和加速。按 1 到 4 切城，或点左上角城名。M 打开城图，长安可按 C 开始或结束镜头游览，T 逐处游览地标。L 查地标，N 切昼夜，R 回到起点。B 或喇叭按钮开关街巷人声。H 隐藏信息，双击画面可以恢复。P 保存当前画面。</p>
 <h3>自由观察 · V</h3><p>拖动旋转，滚轮或双指缩放。按住右键或 Shift 拖动平移，也可以双指平移。点击指南针朝北。</p>
 <h3>走上街道</h3><p>选择「步行」，用 WASD 或方向键控制移动，按住 Shift 加速，拖动画面环顾。手机上用左下摇杆移动。可以在地标详情选择从此步行。</p>
 <h3>图层与推演</h3><p>菜单中的复原图层可在街市演绎与地标复原之间切换。进入史料城图后可以按来源类别筛选、搜索，并在二维图上修改提案。</p>
 <h3>沿途考订</h3><p>点击场景中的地标名，或从「城图」选择地点查看依据。打开「参与共建」即可预览新增与修订提案。</p>
 <p class="fine">Esc 开关菜单或关闭浮层。昼夜、人物与街市均为艺术演绎。对白为今人创作，由 AI 合成普通话人声。</p></div>`)
}
export function about() {
  openModal(`${head('开源中国古代城市复原', '城阙志')}<div class="body">
 <p>让古城里的每一处门址、街道和屋檐，都能被追问和修订。</p>
 <p>我们用历史记载和考古资料确定地标之间的关系，用程序化建筑填补空白。地标内的「史料依据」只支持对应判断，不代表整幅画面已获考证。</p>
 <p>散布的房屋、庭院、植被、陈设与人物均是示意。各个时代的资料有时并存，不宜把这些城图当作精确地图或断代结论。</p>
 <p>${cite(repo, 'GitHub 开源仓库')}　${cite(repo + '/blob/main/CONTRIBUTING.md', '贡献指南')}</p>
 <div class="fine">软件 MIT · 城市数据 ${cite('https://creativecommons.org/licenses/by/4.0/deed.zh-hans', 'CC BY 4.0')}<br/>© 2026 城阙志贡献者 · ${cite(repo + '/blob/main/NOTICE.md', '第三方鸣谢')}</div>
 <div class="panel-actions"><button class="primary" data-action="contribute">${icon('pen')}参与共建</button></div></div>`)
}
export function showPanel(c: City, s?: Site) {
  const el = $('#panel')
  el.innerHTML = info(c, s)
  el.hidden = false
  el.scrollTop = 0
}
