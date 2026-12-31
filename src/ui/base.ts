import {
  createElement,
  Volume2,
  VolumeX,
  Menu,
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  Bird,
  Camera,
  BookOpen,
  Feather,
  Compass,
  Boxes,
  Share2,
  Route,
  Pause,
  Play,
  ArrowRight,
  Scan,
  ScanLine,
  ScanEye,
  Mouse,
  Check,
  Sun,
  Moon,
  Eye,
  EyeOff,
  SquarePen,
  FilePlus2,
  MapPinPlus,
  FileInput,
  CloudUpload,
  Plus,
  Minus,
  ArrowLeft,
  ExternalLink,
  Map as MapIcon,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
  Search,
  Footprints,
  Layers,
  Navigation,
  Maximize,
  Minimize,
  BookOpenText,
  CalendarDays,
  MapPin,
  MapPinOff,
  Copy,
  Download,
  CodeXml,
  HelpCircle,
  Expand,
  LocateFixed,
  Power,
  RotateCcw,
  Landmark,
  PanelRightOpen,
  Info,
} from 'lucide'
export const repo = 'https://github.com/ziyuant222/ancient-cities'
export const icons = {
  menu: Menu,
  rise: ArrowUp,
  sink: ArrowDown,
  fast: ChevronsUp,
  bird: Bird,
  camera: Camera,
  pen: Feather,
  book: BookOpen,
  compass: Compass,
  share: Share2,
  route: Route,
  pause: Pause,
  play: Play,
  right: ArrowRight,
  left: ArrowLeft,
  scan: Scan,
  art: Boxes,
  reveal: ScanLine,
  show: ScanEye,
  mouse: Mouse,
  ok: Check,
  sun: Sun,
  moon: Moon,
  speaking: Volume2,
  silent: VolumeX,
  eye: Eye,
  hide: EyeOff,
  edit: SquarePen,
  add: FilePlus2,
  addPin: MapPinPlus,
  open: FileInput,
  upload: CloudUpload,
  plus: Plus,
  minus: Minus,
  outside: ExternalLink,
  map: MapIcon,
  down: ChevronDown,
  next: ChevronRight,
  prev: ChevronLeft,
  x: X,
  search: Search,
  walk: Footprints,
  layers: Layers,
  point: Navigation,
  expand: Maximize,
  shrink: Minimize,
  article: BookOpenText,
  calendar: CalendarDays,
  pin: MapPin,
  unpin: MapPinOff,
  copy: Copy,
  download: Download,
  code: CodeXml,
  help: HelpCircle,
  fit: Expand,
  home: LocateFixed,
  power: Power,
  undo: RotateCcw,
  place: Landmark,
  panel: PanelRightOpen,
  info: Info,
}
export type SymbolName = keyof typeof icons
export const icon = (name: SymbolName, size = 18) =>
  createElement(icons[name], {
    width: size,
    height: size,
    'stroke-width': 1.7,
    'aria-hidden': 'true',
  }).outerHTML
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )
export const $ = <T extends HTMLElement = HTMLElement>(
  selector: string,
  scope: ParentNode = document,
) => scope.querySelector<T>(selector)!
export const modal = $<HTMLDialogElement>('#modal')
export function head(label: string, title: string) {
  return `<div class="panelhead"><div><div class="eyebrow">${esc(label)}</div><h2>${esc(title)}</h2></div><button class="plain" data-action="close" aria-label="关闭">${icon('x', 21)}</button></div>`
}
export function openModal(contents: string, style = '') {
  modal.className = style
  modal.innerHTML = contents
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
export function cite(href: string, title: string) {
  return `<a target="_blank" rel="noopener noreferrer" href="${esc(href)}">${esc(title)} ${icon('outside', 14)}</a>`
}
export function downloadJson(obj: unknown, title: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' }),
    )
  a.download = title + '.json'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2500)
}
let message: number
export function status(msg: string) {
  const el = modal.open && modal.querySelector('.warning') ? $('.warning', modal) : $('#status')
  el.textContent = msg
  el.hidden = false
  clearTimeout(message)
  message = window.setTimeout(
    () => (el.id === 'status' ? (el.hidden = true) : (el.textContent = '')),
    3500,
  )
}
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    status('已复制到剪贴板')
  } catch {
    const t = document.createElement('textarea')
    t.value = value
    ;(modal.open ? modal : document.body).append(t)
    t.select()
    const success = document.execCommand('copy')
    t.remove()
    status(success ? '已复制到剪贴板' : '无法自动复制，请选择文本手动复制')
  }
}
export function errorText(err: unknown) {
  return err instanceof Error ? err.message : '发生未知错误'
}
