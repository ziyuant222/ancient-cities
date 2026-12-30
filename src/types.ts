export type Point = [number, number]
export type Pose = [number, number, number, number, number, number] // focus X,Z,Y; distance, clockwise orbit and elevation (degrees)
export type Kind =
  | 'palace'
  | 'hall'
  | 'gate'
  | 'tower'
  | 'pagoda'
  | 'brick'
  | 'iron'
  | 'temple'
  | 'circle'
  | 'garden'
  | 'market'
  | 'pavilion'
  | 'five'
  | 'seven'
  | 'courtgate'
  | 'stone'
  | 'bow'
  | 'street'
  | 'watergate'
  | 'causeway'
export type Claim = {
  basis: '考古' | '文献' | '研究' | '遗存'
  claim: string
  title: string
  url: string
}
export type Site = {
  id: string
  name: string
  kind: Kind
  at: Point
  text: string
  uncertain: string
  evidence: Claim[]
  size?: number
  levels?: number
  bays?: number
  angle?: number
  view?: Pose
  approach?: [number, number, number] // relative to site: right, front, pitch in degrees
}
export type Way = {
  kind: 'road' | 'avenue' | 'river' | 'wall' | 'moat' | 'causeway'
  width: number
  points: Point[]
}
export type Zone = {
  kind: 'ward' | 'house' | 'bazaar' | 'forest' | 'court' | 'park' | 'garden' | 'plaza'
  rect: [number, number, number, number]
}
export type Route = {
  kind: 'walk' | 'attendants' | 'skiff' | 'sail'
  from: Point
  to: Point
  count: number
}
export type Plan = { ways: Way[]; zones: Zone[]; lakes: Point[][]; routes?: Route[] }
export type City = {
  id: string
  name: string
  era: string
  period: string
  theme: 'tang' | 'song' | 'lake' | 'capital'
  summary: string
  intro: string
  seed: number
  home: Pose
  walk: [number, number, number]
  sites: Site[]
  plan?: Plan
}
export type Proposal = {
  version: 1
  action: 'new' | 'add' | 'edit'
  cityId: string
  previous?: string
  city?: City
  site?: Site
  reason: string
}
