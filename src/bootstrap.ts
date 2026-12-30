import './style.css'
import { $, esc } from './ui/base'
async function start() {
  const query = new URLSearchParams(location.search)
  if (query.get('view') === 'evidence') {
    const { reader } = await import('./reader')
    reader(false)
    return
  }
  // Keep the text-and-map path usable with WebGL disabled, without downloading Three.js.
  const canvas = $<HTMLCanvasElement>('#world')
  if (
    !canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
  ) {
    const { reader } = await import('./reader')
    reader(true)
    return
  }
  await import('./main')
}
start().catch((err) => {
  $('#loading').innerHTML =
    `<p>本次加载未完成。${esc(err?.message)}</p><a href="?view=evidence">进入史料城图</a><a href="https://github.com/ziyuant222/ancient-cities/tree/main/cities">阅读开放数据</a>`
})
