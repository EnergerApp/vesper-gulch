export const SIM_W = 960
export const SIM_H = 540
export const TANK_FOOT = 16
export const TANK_R = 14

export type Seat = 0 | 1
export type Phase = 'lobby' | 'draft' | 'battle' | 'done'
export type BiomeId = 'dusk' | 'moon' | 'storm' | 'noon' | 'aurora'
export type VisualMode = 'full' | 'lean'

export interface Settings {
  weaponsEach: number
  rounds: number
  moveTokens: number
  packs: string[]
  categories: string[]
  randomDraft: boolean
  biome: BiomeId
  visuals: VisualMode
  playerOne: string
  playerTwo: string
}

export interface WeaponParams {
  gravity: number
  speed: number
  wind: number
  bounces: number
  restitution: number
  roll: number
  dig: number
  fuse: number
  homing: number
  homingDelay: number
  count: number
  spread: number
  linger: number
  ex: number
  ey: number
  airburst: boolean
  shoring: boolean
  quake: number
  proximity: number
  kind: string
  child: string
  pattern: string
  force: number
}

export interface WeaponVisual {
  shape: string
  mark: number
  trail: string
  impact: string
  primary: [number, number, number]
  accent: [number, number, number]
  glow: number
  scale: number
  spin: number
  distort: 'none' | 'heat' | 'lens' | 'jitter' | 'ripple'
}

export interface WeaponSound {
  fire: string
  impact: string
  pitch: number
}

export interface Weapon {
  id: string
  name: string
  pack: string
  category: string
  blurb: string
  damage: number
  radius: number
  behavior: string
  params: WeaponParams
  visual: WeaponVisual
  sound: WeaponSound
}

export interface Tank {
  x: number
  y: number
  hp: number
  moves: number
  shield: number
  reflect: number
  reflectMul: number
  aimJitter: number
  damageMul: number
  doubleNext: boolean
  skipMove: boolean
  facing: 1 | -1
  name: string
  aim: number
}

export interface Effect {
  id: number
  kind: 'fire' | 'acid' | 'briar' | 'mine' | 'portal'
  x: number
  y: number
  r: number
  turns: number
  owner: Seat
  power: number
  link: number
  born: number
}

export interface MatchStats {
  shots: number
  hits: number
  damage: number
  best: number
  bestWeapon: string
  uses: Record<string, number>
}

export interface LogLine {
  seat: Seat
  weaponId: string
  weaponName: string
  damage: number
  hit: boolean
}

export interface ScriptOp {
  t: number
  op: string
  a: number[]
}

export interface ScriptBody {
  id: number
  shape: string
  mark: number
  scale: number
  spin: number
  trail: string
  distort: WeaponVisual['distort']
  primary: [number, number, number]
  accent: [number, number, number]
  glow: number
  /** Index into the weapon atlas, or -1 for a procedural shard. */
  atlas: number
  /** interleaved t, x, y, rot */
  pts: number[]
}

export interface ScriptBoom {
  t: number
  x: number
  y: number
  r: number
  impact: string
  distort: WeaponVisual['distort']
  primary: [number, number, number]
  accent: [number, number, number]
  shake: number
  slow: boolean
  damage: number
  owner: Seat
  weaponName: string
}

export interface ScriptFloat {
  t: number
  x: number
  y: number
  text: string
  tone: 'hit' | 'self' | 'heal' | 'info'
}

export interface ScriptBeam {
  t: number
  x0: number
  y0: number
  x1: number
  y1: number
  w: number
  primary: [number, number, number]
  duration: number
}

export interface ScriptArc {
  t: number
  pts: number[]
  primary: [number, number, number]
  life: number
}

export interface ScriptFx {
  t: number
  kind: string
  x: number
  y: number
  r: number
  life: number
  primary: [number, number, number]
}

export interface ScriptTank {
  t: number
  seat: Seat
  x: number
  y: number
  hp: number
  shield: number
  reflect: number
  score0: number
  score1: number
}

export interface ScriptBanner {
  t: number
  text: string
}

export interface Script {
  duration: number
  bodies: ScriptBody[]
  booms: ScriptBoom[]
  floats: ScriptFloat[]
  beams: ScriptBeam[]
  arcs: ScriptArc[]
  fx: ScriptFx[]
  tanks: ScriptTank[]
  banners: ScriptBanner[]
  ops: ScriptOp[]
}

export interface Match {
  seed: number
  phase: Phase
  settings: Settings
  biome: BiomeId
  pool: string[]
  taken: { id: string; seat: Seat }[]
  draftTurn: Seat
  loadouts: [string[], string[]]
  charges: [Record<string, number>, Record<string, number>]
  terrain: Uint8Array
  tanks: [Tank, Tank]
  wind: number
  turn: Seat
  shotsFired: [number, number]
  rounds: number
  scores: [number, number]
  stats: [MatchStats, MatchStats]
  log: LogLine[]
  effects: Effect[]
  winner: Seat | -1
  nextId: number
  killAwarded: boolean
  rngState: number
}

export interface ShotInput {
  weaponId: string
  angle: number
  power: number
}

export interface NetView {
  id: string
  seed: number
  phase: Phase
  biome: BiomeId
  settings: Settings
  yourSeat: Seat
  names: [string, string]
  wind: number
  turn: Seat
  scores: [number, number]
  shots: [number, number]
  rounds: number
  hp: [number, number]
  shield: [number, number]
  moves: [number, number]
  reflect: [number, number]
  x: [number, number]
  y: [number, number]
  aim: [number, number]
  loadout: string[]
  charges: Record<string, number>
  enemyLeft: number
  pool: string[]
  taken: { id: string; seat: Seat }[]
  effects: Effect[]
  winner: number
  log: LogLine[]
  stats: [MatchStats, MatchStats]
  terrain?: string
  script?: Script
  bothLoadouts?: [string[], string[]]
  guest?: string
}

export const BIOMES: { id: BiomeId; name: string; line: string }[] = [
  { id: 'dusk', name: 'Dusk Amber', line: 'Long light, warm stone, a wind that smells like matches.' },
  { id: 'moon', name: 'Moonwell', line: 'Indigo quiet. Impacts read as silver.' },
  { id: 'storm', name: 'Storm Glass', line: 'Low cloud, wet dirt, a sky that flinches.' },
  { id: 'noon', name: 'Chalk Noon', line: 'Hard sun, pale grass, no excuse for a miss.' },
  { id: 'aurora', name: 'Aurora Rift', line: 'Night hills under a curtain of green fire.' },
]
