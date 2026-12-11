import { filterWeapons, getWeapon, isSelfCast, WEAPONS } from './arsenal.ts'
import { makeRng, clamp, type Rng } from './rng.ts'
import {
  AIR,
  ICE,
  MUD,
  ROCK,
  SOIL,
  THORN,
  applyOp,
  cell,
  groundUnder,
  matOf,
  solidAt,
} from './terrain.ts'
import {
  SIM_H,
  SIM_W,
  TANK_FOOT,
  TANK_R,
  type Effect,
  type Match,
  type MatchStats,
  type Script,
  type ScriptBody,
  type Seat,
  type Settings,
  type ShotInput,
  type Tank,
  type Weapon,
} from './types.ts'
import { generateTerrain } from './terrain.ts'

const G = 430
const DT = 1 / 60
const RNG = new WeakMap<Match, Rng>()

function rng(m: Match): Rng {
  const r = RNG.get(m)
  if (!r) throw new Error('match rng missing')
  return r
}

export function chargesLeft(m: Match, seat: Seat): number {
  let n = 0
  for (const v of Object.values(m.charges[seat])) n += v
  return n
}

function blankStats(): MatchStats {
  return { shots: 0, hits: 0, damage: 0, best: 0, bestWeapon: '', uses: {} }
}

function makeTank(name: string, x: number, facing: 1 | -1, moves: number, grid: Uint8Array): Tank {
  const surf = groundUnder(grid, x, 0)
  return {
    x,
    y: surf - TANK_FOOT,
    hp: 100,
    moves,
    shield: 0,
    reflect: 0,
    reflectMul: 0,
    aimJitter: 0,
    damageMul: 1,
    doubleNext: false,
    skipMove: false,
    facing,
    name: name.slice(0, 18) || 'Gunner',
    aim: 62,
  }
}

export function createMatch(opts: { seed?: number; settings: Settings; lobby?: boolean }): Match {
  const settings = normalizeSettings(opts.settings)
  const seed = (opts.seed ?? ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0)) >>> 0
  const terrain = generateTerrain(seed, settings.biome)
  const r = makeRng(seed ^ 0x9e3779b9)
  const match: Match = {
    seed,
    phase: opts.lobby ? 'lobby' : 'draft',
    settings,
    biome: settings.biome,
    pool: [],
    taken: [],
    draftTurn: 0,
    loadouts: [[], []],
    charges: [{}, {}],
    terrain,
    tanks: [
      makeTank(settings.playerOne, 150, 1, settings.moveTokens, terrain),
      makeTank(settings.playerTwo, SIM_W - 150, -1, settings.moveTokens, terrain),
    ],
    wind: Math.round(r.range(-26, 26)),
    turn: 0,
    shotsFired: [0, 0],
    rounds: settings.rounds,
    scores: [0, 0],
    stats: [blankStats(), blankStats()],
    log: [],
    effects: [],
    winner: -1,
    nextId: 1,
    killAwarded: false,
    rngState: seed,
  }
  RNG.set(match, r)
  if (!opts.lobby) openTable(match)
  return match
}

export function startFromLobby(match: Match) {
  if (match.phase !== 'lobby') return
  openTable(match)
}

function openTable(match: Match) {
  const ids = filterWeapons(match.settings).map((w) => w.id)
  const r = rng(match)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r.float() * (i + 1))
    const tmp = ids[i]
    ids[i] = ids[j]
    ids[j] = tmp
  }
  const cap = Math.max(1, Math.floor(ids.length / 2))
  if (match.settings.weaponsEach > cap) match.settings.weaponsEach = cap
  match.pool = ids
  match.loadouts = [[], []]
  match.taken = []
  if (ids.length < 2) {
    match.phase = 'draft'
    return
  }
  if (match.settings.randomDraft) {
    const k = match.settings.weaponsEach
    match.loadouts[0] = ids.slice(0, k)
    match.loadouts[1] = ids.slice(k, k * 2)
    match.pool = ids.slice(k * 2)
    for (const id of match.loadouts[0]) match.taken.push({ id, seat: 0 })
    for (const id of match.loadouts[1]) match.taken.push({ id, seat: 1 })
    beginBattle(match)
  } else {
    match.phase = 'draft'
    match.draftTurn = 0
  }
}

export function pickWeapon(match: Match, seat: Seat, id: string): { ok: boolean; error?: string } {
  if (match.phase !== 'draft') return { ok: false, error: 'The draft is closed.' }
  if (seat !== match.draftTurn) return { ok: false, error: 'Wait for the other gunner.' }
  if (!match.pool.includes(id)) return { ok: false, error: 'That one is gone.' }
  if (match.loadouts[seat].length >= match.settings.weaponsEach) return { ok: false, error: 'Your crate is full.' }
  match.pool = match.pool.filter((x) => x !== id)
  match.loadouts[seat].push(id)
  match.taken.push({ id, seat })
  const k = match.settings.weaponsEach
  if (match.loadouts[0].length >= k && match.loadouts[1].length >= k) beginBattle(match)
  else {
    const other: Seat = seat === 0 ? 1 : 0
    match.draftTurn = match.loadouts[other].length < k ? other : seat
  }
  return { ok: true }
}

function deal(ids: string[], rounds: number): Record<string, number> {
  const c: Record<string, number> = {}
  for (const id of ids) c[id] = 1
  let extra = rounds - ids.length
  let i = 0
  while (extra > 0 && ids.length) {
    c[ids[i % ids.length]]++
    extra--
    i++
  }
  return c
}

function beginBattle(match: Match) {
  match.charges[0] = deal(match.loadouts[0], match.rounds)
  match.charges[1] = deal(match.loadouts[1], match.rounds)
  match.phase = 'battle'
  match.turn = 0
}

function normalizeSettings(s: Settings): Settings {
  const biome = ['dusk', 'moon', 'storm', 'noon', 'aurora'].includes(s.biome) ? s.biome : 'dusk'
  return {
    ...s,
    weaponsEach: clamp(Math.round(s.weaponsEach || 6), 1, 12),
    rounds: clamp(Math.round(s.rounds || 5), 1, 12),
    moveTokens: clamp(Math.round(s.moveTokens ?? 4), 0, 8),
    biome,
    visuals: s.visuals === 'lean' ? 'lean' : 'full',
    playerOne: (s.playerOne || 'Ada').trim().slice(0, 18) || 'Ada',
    playerTwo: (s.playerTwo || 'Bo').trim().slice(0, 18) || 'Bo',
    randomDraft: !!s.randomDraft,
    packs: s.packs?.length ? s.packs : [],
    categories: s.categories?.length ? s.categories : [],
  }
}

export interface MoveResult {
  ok: boolean
  error?: string
  script?: Script
}

export function moveTank(match: Match, seat: Seat, dir: -1 | 1): MoveResult {
  if (match.phase !== 'battle') return { ok: false, error: 'Not in a duel.' }
  if (match.turn !== seat) return { ok: false, error: 'Not your turn.' }
  const tank = match.tanks[seat]
  if (tank.hp <= 0) return { ok: false, error: 'That gun is done.' }
  if (tank.skipMove) return { ok: false, error: 'Pinned. The anchor spends itself when you fire.' }
  if (tank.moves <= 0) return { ok: false, error: 'No marches left.' }
  const ctx = makeCtx(match, seat)
  const other = match.tanks[seat === 0 ? 1 : 0]
  const step = 58
  const sign = dir < 0 ? -1 : 1
  const startX = tank.x
  let x = tank.x
  const target = clamp(tank.x + sign * step, 36, SIM_W - 36)
  while (Math.abs(target - x) > 1) {
    const nx = x + Math.sign(target - x) * Math.min(8, Math.abs(target - x))
    if (Math.abs(nx - other.x) < 40) break
    const surf = groundUnder(match.terrain, nx, tank.y + TANK_FOOT - 1)
    const newY = surf - TANK_FOOT
    if (tank.y - newY > 20) break
    x = nx
    tank.x = x
    tank.y = newY
  }
  if (Math.abs(tank.x - startX) < 2) {
    return { ok: false, error: 'The ridge will not let you.' }
  }
  tank.moves--
  plant(ctx, seat, null)
  checkMines(ctx, true)
  ctx.script.duration = ctx.t + 0.35
  return { ok: true, script: ctx.script.ops.length || ctx.script.booms.length ? ctx.script : undefined }
}

interface Body {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  alive: boolean
  owner: Seat
  behavior: string
  kind: string
  gravity: number
  windScale: number
  damage: number
  blast: number
  ex: number
  ey: number
  bounce: number
  rest: number
  roll: number
  dig: number
  shoring: boolean
  fuse: number
  homing: number
  homingDelay: number
  arm: number
  life: number
  wentUp: boolean
  airburst: boolean
  count: number
  spread: number
  child: string
  cluster: boolean
  linger: number
  proximity: number
  quake: number
  force: number
  pattern: string
  generation: number
  weaponName: string
  impact: string
  distort: Weapon['visual']['distort']
  primary: [number, number, number]
  accent: [number, number, number]
  shape: string
  mark: number
  scale: number
  spin: number
  trail: string
  glow: number
  portalCd: number
  didSplit: boolean
  pts: number[]
}

interface Ctx {
  match: Match
  script: Script
  t: number
  shooter: Seat
  dealt: number
  bodies: Body[]
  queue: { at: number; body: Body }[]
  seq: number
}

function emptyScript(): Script {
  return { duration: 0, bodies: [], booms: [], floats: [], beams: [], arcs: [], fx: [], tanks: [], banners: [], ops: [] }
}

function makeCtx(match: Match, shooter: Seat): Ctx {
  return { match, script: emptyScript(), t: 0, shooter, dealt: 0, bodies: [], queue: [], seq: 1 }
}

function commit(ctx: Ctx, op: string, a: number[]) {
  applyOp(ctx.match.terrain, op, a)
  ctx.script.ops.push({ t: ctx.t, op, a: a.slice() })
}

function key(ctx: Ctx, seat?: Seat) {
  const seats: Seat[] = seat === undefined ? [0, 1] : [seat]
  for (const s of seats) {
    const t = ctx.match.tanks[s]
    ctx.script.tanks.push({
      t: ctx.t,
      seat: s,
      x: t.x,
      y: t.y,
      hp: t.hp,
      shield: t.shield,
      reflect: t.reflect,
      score0: ctx.match.scores[0],
      score1: ctx.match.scores[1],
    })
  }
}

export function worldAngle(seat: Seat, elevationDeg: number): number {
  const e = clamp(elevationDeg, 0, 180) * (Math.PI / 180)
  return seat === 0 ? e : Math.PI - e
}

function barrel(match: Match, seat: Seat, elevation: number) {
  const math = worldAngle(seat, elevation)
  const t = match.tanks[seat]
  return {
    x: t.x + Math.cos(math) * 22,
    y: t.y - 8 - Math.sin(math) * 22,
    math,
  }
}

function muzzleSpeed(power: number, mul: number) {
  return (118 + clamp(power, 1, 100) * 4.55) * mul
}

export function resolveShot(match: Match, seat: Seat, input: ShotInput): Script {
  if (match.phase !== 'battle') throw new Error('not in battle')
  if (match.turn !== seat) throw new Error('not your turn')
  const weapon = getWeapon(input.weaponId)
  if ((match.charges[seat][weapon.id] ?? 0) <= 0) throw new Error('no charges')
  if (match.shotsFired[seat] >= match.rounds) throw new Error('no rounds left')
  match.charges[seat][weapon.id]--
  const tank = match.tanks[seat]
  tank.aim = clamp(input.angle, 0, 180)
  let angle = tank.aim
  if (tank.aimJitter > 0) {
    angle = clamp(angle + rng(match).range(-tank.aimJitter, tank.aimJitter), 0, 180)
    tank.aimJitter = 0
  }
  const power = clamp(input.power, 1, 100)
  const mul = tank.damageMul || 1
  tank.damageMul = 1
  const doubles = tank.doubleNext ? 2 : 1
  tank.doubleNext = false
  const ctx = makeCtx(match, seat)
  key(ctx)
  ctx.script.banners.push({ t: 0, text: `${tank.name} fires ${weapon.name}` })
  if (isSelfCast(weapon)) applySelf(ctx, weapon, mul)
  else if (weapon.behavior === 'beam') fireBeam(ctx, weapon, angle, power, mul)
  else if (weapon.behavior === 'airstrike' || weapon.behavior === 'meteor') dropSky(ctx, weapon, angle, power, mul)
  else spawnShot(ctx, weapon, angle, power, mul, doubles)
  simulate(ctx)
  tickWorld(ctx)
  plant(ctx, 0, seat)
  plant(ctx, 1, seat)
  checkMines(ctx, false)
  finishTurn(ctx, weapon)
  for (const b of ctx.bodies) {
    if (b.pts.length < 4) continue
    ctx.script.bodies.push(bodyVisual(b))
  }
  ctx.script.duration = Math.max(0.45, ctx.t + 0.4)
  return ctx.script
}

const ATLAS_OF = new Map(WEAPONS.map((w, i) => [w.name, i]))

function bodyVisual(b: Body): ScriptBody {
  return {
    id: b.id,
    shape: b.shape,
    mark: b.mark,
    scale: b.scale,
    spin: b.spin,
    trail: b.trail,
    distort: b.distort,
    primary: b.primary,
    accent: b.accent,
    glow: b.glow,
    atlas: ATLAS_OF.get(b.weaponName) ?? -1,
    pts: b.pts,
  }
}

function spawnShot(ctx: Ctx, weapon: Weapon, angle: number, power: number, mul: number, doubles: number) {
  const p = weapon.params
  const burst =
    weapon.behavior === 'stream' ||
    (weapon.behavior === 'blast' && p.count > 1) ||
    (weapon.behavior === 'napalm' && p.count > 1) ||
    (weapon.behavior === 'cluster' && false)
  if (burst) {
    const n = Math.min(12, p.count * doubles)
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * (p.spread || 4)
      const body = makeBody(ctx, weapon, angle + off, power, mul)
      body.arm = 0.08 + i * 0.045
      if (weapon.behavior === 'napalm') body.behavior = 'napalm'
      ctx.queue.push({ at: i * 0.06, body })
    }
    return
  }
  for (let d = 0; d < doubles; d++) {
    const off = doubles > 1 ? (d === 0 ? -3.5 : 3.5) : 0
    ctx.bodies.push(makeBody(ctx, weapon, angle + off, power, mul))
  }
}

function makeBody(ctx: Ctx, weapon: Weapon, angle: number, power: number, mul: number): Body {
  const seat = ctx.shooter
  const brel = barrel(ctx.match, seat, angle)
  const p = weapon.params
  const sp = muzzleSpeed(power, p.speed)
  const body: Body = {
    id: ctx.seq++,
    x: brel.x,
    y: brel.y,
    vx: Math.cos(brel.math) * sp,
    vy: -Math.sin(brel.math) * sp,
    alive: true,
    owner: seat,
    behavior: weapon.behavior,
    kind: p.kind,
    gravity: p.gravity,
    windScale: p.wind,
    damage: weapon.damage * mul,
    blast: weapon.radius,
    ex: p.ex,
    ey: p.ey,
    bounce: p.bounces,
    rest: p.restitution,
    roll: p.roll,
    dig: p.dig,
    shoring: p.shoring,
    fuse: p.fuse,
    homing: p.homing,
    homingDelay: p.homingDelay,
    arm: 0.1,
    life: weapon.behavior === 'seeker' ? 4.4 : 7.2,
    wentUp: false,
    airburst: p.airburst,
    count: p.count,
    spread: p.spread,
    child: p.child,
    cluster: weapon.behavior === 'cluster',
    linger: p.linger,
    proximity: p.proximity,
    quake: p.quake,
    force: p.force,
    pattern: p.pattern,
    generation: 0,
    weaponName: weapon.name,
    impact: weapon.visual.impact,
    distort: weapon.visual.distort,
    primary: weapon.visual.primary,
    accent: weapon.visual.accent,
    shape: weapon.visual.shape,
    mark: weapon.visual.mark,
    scale: weapon.visual.scale,
    spin: weapon.visual.spin,
    trail: weapon.visual.trail,
    glow: weapon.visual.glow,
    portalCd: 0,
    didSplit: false,
    pts: [],
  }
  if (weapon.behavior === 'lightning') {
    body.gravity = 1.6
    body.life = 3.2
  }
  return body
}

function simulate(ctx: Ctx) {
  let guard = 0
  while (guard++ < 520 && (ctx.bodies.some((b) => b.alive) || ctx.queue.length)) {
    ctx.t += DT
    while (ctx.queue.length && ctx.queue[0].at <= ctx.t && ctx.bodies.length < 42) {
      const q = ctx.queue.shift()!
      ctx.bodies.push(q.body)
    }
    if (ctx.queue.length && ctx.queue[0].at <= ctx.t) ctx.queue.shift()
    const n = ctx.bodies.length
    for (let i = 0; i < n; i++) {
      const b = ctx.bodies[i]
      if (!b.alive) continue
      stepBody(ctx, b)
    }
  }
  for (const b of ctx.bodies) if (b.alive) detonate(ctx, b)
}

function stepBody(ctx: Ctx, b: Body) {
  b.life -= DT
  b.arm -= DT
  if (b.life <= 0) {
    detonate(ctx, b)
    return
  }
  if (b.fuse > 0 && b.kind === 'timer' && b.arm < 0.05 && solidAt(ctx.match.terrain, b.x, b.y + 1)) {
    b.fuse -= DT
    b.vx *= 0.4
    b.vy *= 0.2
    sample(ctx, b)
    if (b.fuse <= 0) detonate(ctx, b)
    return
  }
  if (b.vy < 0) b.wentUp = true
  if (b.airburst && b.wentUp && b.vy > 20 && b.arm <= 0) {
    detonate(ctx, b)
    return
  }
  if (b.cluster && !b.didSplit && b.arm <= 0 && b.wentUp && b.vy > 10) {
    split(ctx, b)
    return
  }
  if (b.homing > 0 && b.homingDelay <= 0 && b.arm <= 0) {
    const enemy = ctx.match.tanks[b.owner === 0 ? 1 : 0]
    const desired = Math.atan2(-(enemy.y - b.y), enemy.x - b.x)
    let current = Math.atan2(-b.vy, b.vx)
    let diff = desired - current
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    diff = clamp(diff, -b.homing * DT, b.homing * DT)
    current += diff
    const sp = Math.max(40, Math.hypot(b.vx, b.vy))
    b.vx = Math.cos(current) * sp
    b.vy = -Math.sin(current) * sp
  } else if (b.homingDelay > 0) b.homingDelay -= DT

  b.vy += G * b.gravity * DT
  b.vx += ctx.match.wind * 2.4 * b.windScale * DT
  const dist = Math.hypot(b.vx, b.vy) * DT
  const sub = Math.max(1, Math.ceil(dist / 5))
  const h = DT / sub
  for (let s = 0; s < sub && b.alive; s++) {
    b.x += b.vx * h
    b.y += b.vy * h
    if (b.portalCd > 0) b.portalCd -= h
    else tryPortal(ctx, b)
    if (!b.alive) return
    if (b.y > SIM_H + 30 || b.x < -40 || b.x > SIM_W + 40) {
      b.alive = false
      return
    }
    if (b.arm > 0) continue
    if (hitTank(ctx, b)) {
      detonate(ctx, b)
      return
    }
    if (solidAt(ctx.match.terrain, b.x, b.y)) {
      if (b.cluster && !b.didSplit) {
        split(ctx, b)
        return
      }
      if (b.dig > 0 && (b.behavior === 'digger' || b.behavior === 'blast' || b.behavior === 'stream')) {
        bore(ctx, b)
        return
      }
      if (b.roll > 0 && (b.behavior === 'roller' || b.child === 'roller')) {
        b.y -= 3
        roll(ctx, b)
        return
      }
      if (b.bounce > 0) {
        bounce(ctx, b)
        return
      }
      if (b.kind === 'timer' && b.fuse > 0) {
        b.y -= 2
        b.vy = 0
        return
      }
      if (b.kind === 'mine') {
        armMine(ctx, b)
        return
      }
      detonate(ctx, b)
      return
    }
  }
  sample(ctx, b)
}

function sample(ctx: Ctx, b: Body) {
  const rot = Math.atan2(b.vy, b.vx)
  b.pts.push(round2(ctx.t), round2(b.x), round2(b.y), round2(rot))
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

function tryPortal(ctx: Ctx, b: Body) {
  for (const e of ctx.match.effects) {
    if (e.kind !== 'portal') continue
    if (Math.hypot(b.x - e.x, b.y - e.y) > e.r) continue
    const other = ctx.match.effects.find((o) => o.kind === 'portal' && o.link === e.link && o.id !== e.id)
    if (!other) return
    b.x = other.x + b.vx * 0.03
    b.y = other.y + b.vy * 0.03
    b.portalCd = 0.35
    ctx.script.fx.push({ t: ctx.t, kind: 'portal', x: other.x, y: other.y, r: other.r, life: 0.3, primary: b.primary })
    return
  }
}

function hitTank(ctx: Ctx, b: Body): boolean {
  for (const seat of [0, 1] as Seat[]) {
    if (seat === b.owner && b.arm > -0.05) continue
    const t = ctx.match.tanks[seat]
    if (t.hp <= 0) continue
    if (Math.hypot(t.x - b.x, t.y - b.y) < TANK_R + 2) return true
  }
  return false
}

function bounce(ctx: Ctx, b: Body) {
  const left = solidAt(ctx.match.terrain, b.x - 2, b.y)
  const right = solidAt(ctx.match.terrain, b.x + 2, b.y)
  const below = solidAt(ctx.match.terrain, b.x, b.y + 2)
  if (below) b.vy = -Math.abs(b.vy) * b.rest
  else b.vy *= -b.rest
  if (left || right) b.vx *= -b.rest
  else b.vx *= 0.92
  b.bounce--
  b.y -= below ? 3 : 0
  b.x += left ? 2 : right ? -2 : 0
  sample(ctx, b)
}

function roll(ctx: Ctx, b: Body) {
  const dir = Math.sign(b.vx) || (b.owner === 0 ? 1 : -1)
  const speed = 78
  let guard = 0
  while (b.alive && b.roll > 0 && guard++ < 200) {
    ctx.t += DT
    b.roll -= speed * DT
    b.x += dir * speed * DT
    if (b.x < 8 || b.x > SIM_W - 8) {
      detonate(ctx, b)
      return
    }
    const surf = groundUnder(ctx.match.terrain, b.x, b.y)
    if (surf > b.y + 18) {
      b.vy = 60
      b.vx = dir * 40
      return
    }
    b.y = surf - 2
    sample(ctx, b)
    if (hitTank(ctx, b)) {
      detonate(ctx, b)
      return
    }
  }
  if (b.alive) detonate(ctx, b)
}

function bore(ctx: Ctx, b: Body) {
  let guard = 0
  while (b.alive && b.dig > 0 && guard++ < 240) {
    ctx.t += DT
    b.vy += G * 0.18 * DT
    const sp = Math.max(30, Math.hypot(b.vx, b.vy))
    const dx = b.vx / sp
    const dy = b.vy / sp
    const step = 78 * DT
    b.x += dx * step
    b.y += dy * step
    b.dig -= step
    commit(ctx, 'circ', [b.x, b.y, b.shoring ? 5.5 : 6.5])
    if (b.shoring) commit(ctx, 'liner', [b.x, b.y, 6.2])
    sample(ctx, b)
    if (b.x < 4 || b.x > SIM_W - 4 || b.y > SIM_H - 4) break
  }
  if (b.alive) detonate(ctx, b)
}

function split(ctx: Ctx, b: Body) {
  b.didSplit = true
  b.alive = false
  const base = Math.atan2(-b.vy, b.vx)
  const n = clamp(Math.round(b.count), 2, 10)
  const sp = Math.max(80, Math.hypot(b.vx, b.vy) * 0.82)
  for (let i = 0; i < n && ctx.bodies.length < 42; i++) {
    const ang = base + (i - (n - 1) / 2) * ((b.spread || 12) * Math.PI / 180)
    const c = { ...b, pts: [] as number[], id: ctx.seq++, alive: true, cluster: false, didSplit: true, arm: 0.05, life: 3.5, generation: b.generation }
    c.vx = Math.cos(ang) * sp
    c.vy = -Math.sin(ang) * sp
    c.x = b.x
    c.y = b.y
    c.damage *= 0.7
    c.blast *= 0.58
    c.bounce = 0
    tuneChild(c, b.child)
    ctx.bodies.push(c)
  }
  sample(ctx, b)
}

function tuneChild(b: Body, child: string) {
  if (child === 'napalm') {
    b.behavior = 'napalm'
    b.linger = 2
    b.impact = 'firebloom'
    b.distort = 'heat'
    b.trail = 'fire'
  } else if (child === 'roller') {
    b.behavior = 'roller'
    b.roll = 80
    b.trail = 'dust'
  } else if (child === 'digger') {
    b.behavior = 'digger'
    b.dig = 48
    b.trail = 'dust'
  } else if (child === 'frost') {
    b.behavior = 'frost'
    b.trail = 'ice'
    b.impact = 'iceshatter'
  } else if (child === 'mud') {
    b.behavior = 'slurry'
    b.linger = 2
    b.impact = 'mudslide'
  }
}

function armMine(ctx: Ctx, b: Body) {
  b.alive = false
  const e: Effect = {
    id: ctx.match.nextId++,
    kind: 'mine',
    x: b.x,
    y: b.y,
    r: b.proximity || 28,
    turns: b.linger || 3,
    owner: b.owner,
    power: b.damage,
    link: Math.round(b.blast),
    born: ctx.t,
  }
  ctx.match.effects.push(e)
  ctx.script.fx.push({ t: ctx.t, kind: 'mine', x: b.x, y: b.y, r: 10, life: 0.4, primary: b.primary })
  ctx.script.floats.push({ t: ctx.t, x: b.x, y: b.y - 16, text: 'armed', tone: 'info' })
}

function detonate(ctx: Ctx, b: Body) {
  if (!b.alive && b.behavior !== 'ghost') return
  b.alive = false
  const x = clamp(b.x, 2, SIM_W - 3)
  const y = clamp(b.y, 2, SIM_H - 3)
  if (b.kind === 'mine') {
    armMine(ctx, { ...b, alive: true, x, y })
    return
  }
  const ice = iceFactor(ctx.match.terrain, x, y, b.blast)
  const rad = b.blast * ice
  const dmg = b.damage * (ice > 1.05 ? 1 + (ice - 1) * 0.35 : 1)
  const slow = dmg >= 28 || rad >= 34
  ctx.script.booms.push({
    t: ctx.t,
    x,
    y,
    r: rad,
    impact: b.impact,
    distort: b.distort,
    primary: b.primary,
    accent: b.accent,
    shake: clamp(rad / 10, 2, 16),
    slow,
    damage: dmg,
    owner: b.owner,
    weaponName: b.weaponName,
  })
  const behavior = b.behavior
  if (behavior === 'builder') buildShape(ctx, b, x, y)
  else if (behavior === 'excavator') digShape(ctx, b, x, y)
  else if (behavior === 'slurry') {
    commit(ctx, 'convert', [x, y, rad, MUD])
    commit(ctx, 'mud', [b.force || 3])
    hurtRadius(ctx, x, y, rad * 0.8, dmg, b)
  } else if (behavior === 'frost') {
    commit(ctx, 'convert', [x, y, rad, ICE])
    commit(ctx, 'decal', [x, y, rad, 2])
    if (b.kind === 'shatter') commit(ctx, 'circ', [x, y, rad * 0.55])
    hurtRadius(ctx, x, y, rad * 0.7, dmg, b)
    commit(ctx, 'settle', [x - rad - 10, x + rad + 10])
  } else if (behavior === 'napalm') {
    commit(ctx, 'circ', [x, y, rad * 0.42])
    commit(ctx, 'decal', [x, y, rad, 1])
    addEffect(ctx, 'fire', x, y, rad, b.linger || 3, b.owner, dmg)
    hurtRadius(ctx, x, y, rad, dmg, b)
    commit(ctx, 'settle', [x - rad, x + rad])
  } else if (behavior === 'portal') {
    portalImpact(ctx, b, x, y, dmg)
  } else if (behavior === 'magnet') {
    magnetImpact(ctx, b, x, y, dmg)
  } else if (behavior === 'vortex') {
    commit(ctx, 'warp', [x, y, rad])
    hurtRadius(ctx, x, y, rad * 0.85, dmg, b)
    if (b.kind === 'pull' || b.kind === 'core') shoveToward(ctx, b.owner === 0 ? 1 : 0, x, b.force || 40)
    commit(ctx, 'settle', [x - rad - 8, x + rad + 8])
  } else if (behavior === 'quake') {
    const x0 = x - rad
    const x1 = x + rad
    commit(ctx, 'quake', [x0, x1, b.quake || 8, (rng(ctx.match).float() * 1e9) >>> 0])
    commit(ctx, 'decal', [x, y, rad * 0.6, 4])
    hurtRadius(ctx, x, y, rad * 0.55, dmg, b)
  } else if (behavior === 'briar') {
    commit(ctx, 'mound', [x, Math.max(8, rad * 0.45), 6, THORN, 0])
    addEffect(ctx, 'briar', x, y, rad, b.linger || 3, b.owner, b.force || dmg)
    hurtRadius(ctx, x, y, rad * 0.6, dmg, b)
    commit(ctx, 'settle', [x - rad, x + rad])
  } else if (behavior === 'acid') {
    commit(ctx, 'decal', [x, y, rad, 3])
    addEffect(ctx, 'acid', x, y, rad, b.linger || 4, b.owner, b.force || 14)
    hurtRadius(ctx, x, y, rad * 0.7, dmg, b)
  } else if (behavior === 'lightning') {
    zap(ctx, b, x, y, dmg, rad)
  } else if (behavior === 'utility') {
    utilityImpact(ctx, b, x, y)
  } else if (behavior === 'meteor') {
    commit(ctx, 'circ', [x, y, rad * 0.8])
    commit(ctx, 'mound', [x, rad * 0.35, Math.max(4, rad * 0.18), ROCK, 4])
    if (b.linger > 0) addEffect(ctx, 'fire', x, y, rad * 0.6, b.linger, b.owner, dmg * 0.4)
    hurtRadius(ctx, x, y, rad, dmg, b)
    commit(ctx, 'settle', [x - rad, x + rad])
  } else {
    const rx = rad * b.ex
    const ry = rad * b.ey
    if (Math.abs(b.ex - 1) > 0.05 || Math.abs(b.ey - 1) > 0.05) commit(ctx, 'ell', [x, y, rx, ry])
    else commit(ctx, 'circ', [x, y, rad])
    if (behavior === 'blast' || behavior === 'fuse' || behavior === 'airstrike') commit(ctx, 'lip', [x, y, rad])
    if (b.quake > 0) commit(ctx, 'quake', [x - rad, x + rad, b.quake, (rng(ctx.match).float() * 1e9) >>> 0])
    if (b.linger > 0 && b.behavior === 'roller') addEffect(ctx, 'fire', x, y, rad * 0.5, b.linger, b.owner, dmg * 0.3)
    commit(ctx, 'decal', [x, y, Math.max(rx, ry) * 0.7, b.distort === 'heat' ? 1 : 6])
    hurtRadius(ctx, x, y, Math.max(rx, ry), dmg, b)
    commit(ctx, 'settle', [x - rx - 16, x + rx + 16])
  }
  sample(ctx, b)
}

function iceFactor(grid: Uint8Array, x: number, y: number, r: number) {
  let ice = 0
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    const sx = Math.floor(x + Math.cos(a) * r * 0.55)
    const sy = Math.floor(y + Math.sin(a) * r * 0.45)
    if (matOf(cell(grid, sx, sy)) === ICE) ice++
  }
  return 1 + (ice / 10) * 0.8
}

function hurtRadius(ctx: Ctx, x: number, y: number, r: number, dmg: number, b: Body) {
  for (const seat of [0, 1] as Seat[]) {
    const t = ctx.match.tanks[seat]
    const d = Math.hypot(t.x - x, t.y - y)
    const reach = r + TANK_R
    if (d >= reach || t.hp <= 0) continue
    const fall = 1 - d / reach
    const amt = dmg * (0.34 + 0.66 * fall)
    damageTank(ctx, seat, amt, b.owner, b.weaponName, t.x, t.y - 18, b.generation === 0)
  }
}

function damageTank(
  ctx: Ctx,
  victim: Seat,
  amount: number,
  attacker: Seat,
  weaponName: string,
  x: number,
  y: number,
  reflectable: boolean,
) {
  if (amount <= 0 || !Number.isFinite(amount)) return
  const tank = ctx.match.tanks[victim]
  let dmg = amount
  if (reflectable && tank.reflect > 0 && victim !== attacker) {
    const back = dmg * (tank.reflectMul || 0.7)
    dmg -= back
    tank.reflect--
    if (tank.reflect <= 0) tank.reflectMul = 0
    ctx.script.floats.push({ t: ctx.t, x: tank.x, y: tank.y - 28, text: 'returned', tone: 'info' })
    spawnReturn(ctx, victim, back, weaponName)
  }
  if (tank.shield > 0 && dmg > 0) {
    const soak = Math.min(tank.shield, dmg)
    tank.shield -= soak
    dmg -= soak
    ctx.script.floats.push({ t: ctx.t, x: tank.x, y: tank.y - 34, text: `shield ${Math.round(soak)}`, tone: 'info' })
  }
  dmg = Math.max(0, dmg)
  if (dmg <= 0) {
    key(ctx, victim)
    return
  }
  tank.hp = clamp(tank.hp - dmg, 0, 100)
  const dealt = Math.round(dmg)
  if (victim !== attacker) {
    ctx.match.scores[attacker] += dealt
    ctx.match.stats[attacker].damage += dealt
    if (attacker === ctx.shooter) ctx.dealt += dealt
    if (dealt > ctx.match.stats[attacker].best) {
      ctx.match.stats[attacker].best = dealt
      ctx.match.stats[attacker].bestWeapon = weaponName
    }
  } else {
    const other: Seat = attacker === 0 ? 1 : 0
    ctx.match.scores[other] += dealt
  }
  ctx.script.floats.push({
    t: ctx.t,
    x,
    y,
    text: String(dealt),
    tone: victim === attacker ? 'self' : 'hit',
  })
  key(ctx, victim)
}

function spawnReturn(ctx: Ctx, from: Seat, damage: number, name: string) {
  if (ctx.bodies.length > 40 || damage < 4) return
  const to: Seat = from === 0 ? 1 : 0
  const a = ctx.match.tanks[from]
  const b = ctx.match.tanks[to]
  const ang = Math.atan2(-(b.y - a.y), b.x - a.x)
  const ghost: Body = {
    id: ctx.seq++,
    x: a.x + Math.cos(ang) * 20,
    y: a.y - Math.sin(ang) * 10,
    vx: Math.cos(ang) * 280,
    vy: -Math.sin(ang) * 280,
    alive: true,
    owner: from,
    behavior: 'blast',
    kind: 'standard',
    gravity: 0.8,
    windScale: 0.4,
    damage,
    blast: 14,
    ex: 1,
    ey: 1,
    bounce: 0,
    rest: 0.5,
    roll: 0,
    dig: 0,
    shoring: false,
    fuse: 0,
    homing: 0,
    homingDelay: 0,
    arm: 0.05,
    life: 2.4,
    wentUp: false,
    airburst: false,
    count: 1,
    spread: 0,
    child: 'shell',
    cluster: false,
    linger: 0,
    proximity: 0,
    quake: 0,
    force: 0,
    pattern: 'line',
    generation: 1,
    weaponName: `${name} returned`,
    impact: 'mirrorflash',
    distort: 'ripple',
    primary: [236, 244, 255],
    accent: [255, 220, 140],
    shape: 'shard',
    mark: 3,
    scale: 0.8,
    spin: 2,
    trail: 'echo',
    glow: 0.8,
    portalCd: 0,
    didSplit: true,
    pts: [],
  }
  ctx.bodies.push(ghost)
}

function addEffect(
  ctx: Ctx,
  kind: Effect['kind'],
  x: number,
  y: number,
  r: number,
  turns: number,
  owner: Seat,
  power: number,
  link = 0,
) {
  const e: Effect = {
    id: ctx.match.nextId++,
    kind,
    x,
    y,
    r,
    turns,
    owner,
    power,
    link,
    born: ctx.t,
  }
  ctx.match.effects.push(e)
  ctx.script.fx.push({
    t: ctx.t,
    kind,
    x,
    y,
    r,
    life: 1.4,
    primary: kind === 'fire' ? [255, 120, 40] : kind === 'acid' ? [150, 230, 60] : kind === 'briar' ? [90, 180, 70] : [180, 140, 255],
  })
}

function buildShape(ctx: Ctx, b: Body, x: number, y: number) {
  const h = b.force || 16
  const mat = b.kind === 'wall' || b.kind === 'pillar' ? ROCK : SOIL
  const mode = b.kind === 'wall' ? 1 : b.kind === 'rampR' ? 2 : b.kind === 'rampL' ? 3 : b.kind === 'pillar' ? 4 : 0
  const r = b.kind === 'pillar' ? Math.max(6, b.blast * 0.35) : b.blast
  commit(ctx, 'mound', [x, r, h, mat, mode])
  hurtRadius(ctx, x, y, r * 0.5, b.damage, b)
  commit(ctx, 'settle', [x - r - 8, x + r + 8])
}

function digShape(ctx: Ctx, b: Body, x: number, y: number) {
  const depth = b.force || 24
  if (b.kind === 'shaft') commit(ctx, 'shaft', [x, y, depth, 4])
  else if (b.kind === 'slice') commit(ctx, 'slice', [x, y, b.blast * 2, 8])
  else if (b.kind === 'bowl' || b.kind === 'wide') commit(ctx, 'ell', [x, y + 4, b.blast, depth * 0.45])
  else if (b.kind === 'notch') commit(ctx, 'trench', [x, b.blast * 0.35, depth])
  else commit(ctx, 'trench', [x, b.blast * 0.55, Math.max(10, depth * 0.5)])
  hurtRadius(ctx, x, y, b.blast * 0.45, b.damage, b)
  commit(ctx, 'settle', [x - b.blast - 10, x + b.blast + 10])
}

function portalImpact(ctx: Ctx, b: Body, x: number, y: number, dmg: number) {
  const enemy: Seat = b.owner === 0 ? 1 : 0
  if (b.kind === 'step') {
    shoveToward(ctx, b.owner, x, Math.min(b.force || 140, 200))
  } else if (b.kind === 'banish') {
    const e = ctx.match.tanks[enemy]
    if (Math.hypot(e.x - x, e.y - y) < b.blast * 1.8 + 20) {
      const dir = Math.sign(e.x - ctx.match.tanks[b.owner].x) || 1
      shoveDir(ctx, enemy, dir, b.force || 80)
    }
    hurtRadius(ctx, x, y, b.blast, dmg, b)
  } else {
    const link = ctx.match.nextId++
    const e = ctx.match.tanks[enemy]
    const dx = e.x - x
    const dy = e.y - 70 - y
    const len = Math.hypot(dx, dy) || 1
    const dist = clamp(b.force || 80, 50, 220)
    const bx = clamp(x + (dx / len) * dist, 24, SIM_W - 24)
    const by = clamp(y + (dy / len) * dist, 16, SIM_H - 40)
    addEffect(ctx, 'portal', x, y, 16, b.linger || 3, b.owner, 0, link)
    addEffect(ctx, 'portal', bx, by, 16, b.linger || 3, b.owner, 0, link)
    hurtRadius(ctx, x, y, 12, dmg, b)
  }
}

function magnetImpact(ctx: Ctx, b: Body, x: number, y: number, dmg: number) {
  const enemy: Seat = b.owner === 0 ? 1 : 0
  hurtRadius(ctx, x, y, b.blast * 0.45, dmg, b)
  if (b.dig > 0) commit(ctx, 'circ', [ctx.match.tanks[enemy].x, ctx.match.tanks[enemy].y + 10, b.dig * 0.4])
  if (b.kind === 'push') shoveDir(ctx, enemy, Math.sign(ctx.match.tanks[enemy].x - x) || 1, b.force || 40)
  else shoveToward(ctx, enemy, x, b.force || 40)
  commit(ctx, 'settle', [x - 40, x + 40])
}

function shoveToward(ctx: Ctx, seat: Seat, x: number, dist: number) {
  const tank = ctx.match.tanks[seat]
  const dir = x === tank.x ? 1 : Math.sign(x - tank.x)
  shoveDir(ctx, seat, dir, dist)
}

function shoveDir(ctx: Ctx, seat: Seat, dir: number, dist: number) {
  const tank = ctx.match.tanks[seat]
  const other = ctx.match.tanks[seat === 0 ? 1 : 0]
  const sign = dir < 0 ? -1 : 1
  let left = Math.abs(dist)
  while (left > 0) {
    const nx = clamp(tank.x + sign * Math.min(6, left), 28, SIM_W - 28)
    if (Math.abs(nx - other.x) < 38) break
    const surf = groundUnder(ctx.match.terrain, nx, tank.y + TANK_FOOT - 1)
    const newY = surf - TANK_FOOT
    if (tank.y - newY > 22) break
    if (Math.abs(nx - tank.x) < 0.5) break
    tank.x = nx
    tank.y = newY
    left -= 6
  }
  plant(ctx, seat, ctx.shooter)
}

function zap(ctx: Ctx, b: Body, x: number, y: number, dmg: number, rad: number) {
  const enemy = ctx.match.tanks[b.owner === 0 ? 1 : 0]
  const originY = 8
  const pts = jagged(ctx, x, originY, x, y, 6)
  if (b.kind === 'chain' || b.kind === 'storm') {
    pts.push(...jagged(ctx, x, y, enemy.x, enemy.y, 5))
  }
  ctx.script.arcs.push({ t: ctx.t, pts, primary: b.primary, life: 0.28 })
  const carveR = b.kind === 'sheet' ? rad * 0.45 : 8
  commit(ctx, 'circ', [x, y, Math.max(6, carveR * 0.3)])
  if (b.dig > 20) commit(ctx, 'shaft', [x, y, b.dig, 2])
  const reach = b.kind === 'sheet' ? rad : rad * 1.15
  hurtRadius(ctx, x, y, reach * 0.55, dmg, b)
  if (b.kind === 'chain' || b.kind === 'storm') hurtRadius(ctx, enemy.x, enemy.y, 18, dmg * (b.force || 1) * 0.85, b)
  if (b.kind === 'storm') {
    for (let i = 0; i < (b.count || 3); i++) {
      const sx = x + (i - 1) * 28
      commit(ctx, 'circ', [sx, y, 6])
      hurtRadius(ctx, sx, y, 16, dmg * 0.4, b)
    }
  }
  commit(ctx, 'settle', [x - rad, x + rad])
}

function jagged(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, n: number): number[] {
  const r = rng(ctx.match)
  const pts = [x0, y0]
  for (let i = 1; i < n; i++) {
    const t = i / n
    const x = x0 + (x1 - x0) * t + r.range(-16, 16)
    const y = y0 + (y1 - y0) * t + r.range(-12, 12)
    pts.push(x, y)
  }
  pts.push(x1, y1)
  return pts
}

function fireBeam(ctx: Ctx, weapon: Weapon, angle: number, power: number, mul: number) {
  const p = weapon.params
  const n = clamp(Math.round(p.count || 1), 1, 5)
  const spread = p.spread || 0
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread
    const math = worldAngle(ctx.shooter, angle + off)
    const origin = barrel(ctx.match, ctx.shooter, angle + off)
    const dx = Math.cos(math)
    const dy = -Math.sin(math)
    const length = (150 + power * 5.2) * (p.force || 1)
    let endX = origin.x
    let endY = origin.y
    let hit = false
    const width = Math.max(3, weapon.radius)
    const pierce = p.kind === 'pierce' || p.kind === 'lattice'
    for (let d = 8; d < length; d += 3) {
      const x = origin.x + dx * d
      const y = origin.y + dy * d
      endX = x
      endY = y
      if (x < 2 || x > SIM_W - 3 || y < 2 || y > SIM_H - 3) break
      for (const seat of [0, 1] as Seat[]) {
        const t = ctx.match.tanks[seat]
        if (Math.hypot(t.x - x, t.y - y) < TANK_R + width * 0.4 && !hit) {
          damageTank(ctx, seat, weapon.damage * mul * (p.kind === 'focus' ? 1.15 : 1), ctx.shooter, weapon.name, t.x, t.y - 16, true)
          hit = true
        }
      }
      if (solidAt(ctx.match.terrain, x, y)) {
        commit(ctx, 'circ', [x, y, pierce ? width * 0.45 : width * 0.7])
        if (!pierce) break
      }
    }
    ctx.script.beams.push({
      t: ctx.t + i * 0.05,
      x0: origin.x,
      y0: origin.y,
      x1: endX,
      y1: endY,
      w: width,
      primary: weapon.visual.primary,
      duration: p.kind === 'pulse' ? 0.18 : 0.32,
    })
    ctx.t += 0.05
  }
  commit(ctx, 'settle', [0, SIM_W - 1])
  ctx.script.booms.push({
    t: ctx.t,
    x: ctx.match.tanks[ctx.shooter].x,
    y: ctx.match.tanks[ctx.shooter].y,
    r: 8,
    impact: weapon.visual.impact,
    distort: 'heat',
    primary: weapon.visual.primary,
    accent: weapon.visual.accent,
    shake: 3,
    slow: false,
    damage: 0,
    owner: ctx.shooter,
    weaponName: weapon.name,
  })
}

function dropSky(ctx: Ctx, weapon: Weapon, angle: number, power: number, mul: number) {
  const path = flyPath(ctx.match, ctx.shooter, angle, power, weapon.params.gravity || 1, weapon.params.speed || 1, weapon.params.wind || 1)
  const last = path[path.length - 1] || { x: ctx.match.tanks[ctx.shooter].x, y: 40 }
  const targetX = last.x
  const n = clamp(Math.round(weapon.params.count || 1), 1, 9)
  const spread = weapon.params.spread || 16
  const xs: number[] = []
  for (let i = 0; i < n; i++) {
    let x = targetX
    if (weapon.params.pattern === 'cross') {
      const signs = [0, -1, 1, -0.5, 0.5]
      x = targetX + (signs[i % signs.length] || 0) * spread * (1 + Math.floor(i / 5))
    } else if (weapon.params.pattern === 'chevron') {
      x = targetX + (i - (n - 1) / 2) * spread * 0.8
    } else if (weapon.params.pattern === 'random' || weapon.params.pattern === 'scatter' || weapon.params.pattern === 'hail') {
      x = targetX + Math.sin(i * 2.3 + weapon.radius) * spread * 1.4
    } else if (weapon.params.pattern === 'walk') {
      x = targetX + (i - (n - 1) / 2) * spread * 1.3
    } else {
      x = targetX + (i - (n - 1) / 2) * spread
    }
    xs.push(clamp(x, 20, SIM_W - 20))
  }
  xs.forEach((x, i) => {
    const body = makeBody(ctx, weapon, 90, 40, mul)
    body.x = x
    body.y = -12 - i * 6
    body.vx = weapon.behavior === 'meteor' ? Math.sin(i) * 20 : 0
    body.vy = weapon.behavior === 'meteor' ? 220 : 260
    body.gravity = 0.35
    body.windScale = 0.15
    body.arm = 0.05
    body.behavior = weapon.behavior
    if (weapon.params.pattern === 'fire') body.linger = weapon.params.linger
    ctx.queue.push({ at: 0.12 + i * 0.07, body })
  })
  ctx.script.fx.push({
    t: 0,
    kind: 'mark',
    x: targetX,
    y: last.y,
    r: 18,
    life: 0.8,
    primary: weapon.visual.primary,
  })
}

function applySelf(ctx: Ctx, weapon: Weapon, mul: number) {
  const seat = ctx.shooter
  const tank = ctx.match.tanks[seat]
  const enemy: Seat = seat === 0 ? 1 : 0
  const foe = ctx.match.tanks[enemy]
  const kind = weapon.behavior === 'mirror' ? 'reflect' : weapon.params.kind
  const v = weapon.visual
  ctx.script.booms.push({
    t: 0.12,
    x: tank.x,
    y: tank.y,
    r: 20,
    impact: v.impact,
    distort: v.distort,
    primary: v.primary,
    accent: v.accent,
    shake: 1.5,
    slow: false,
    damage: 0,
    owner: seat,
    weaponName: weapon.name,
  })
  ctx.t = 0.2
  if (kind === 'shield') tank.shield = clamp(tank.shield + (weapon.params.force || 48), 0, 90)
  else if (kind === 'mend') {
    const gain = Math.min(weapon.params.force || 28, 100 - tank.hp)
    tank.hp = clamp(tank.hp + gain, 0, 100)
    ctx.script.floats.push({ t: ctx.t, x: tank.x, y: tank.y - 20, text: `+${Math.round(gain)}`, tone: 'heal' })
  } else if (kind === 'march') tank.moves = clamp(tank.moves + (weapon.params.force || 2), 0, 10)
  else if (kind === 'gale') {
    const dir = Math.sign(foe.x - tank.x) || 1
    ctx.match.wind = dir * (weapon.params.force || 36)
  } else if (kind === 'calm') ctx.match.wind = 0
  else if (kind === 'anchor') foe.skipMove = true
  else if (kind === 'overcharge') tank.damageMul = weapon.params.force || 1.35
  else if (kind === 'smoke') foe.aimJitter = weapon.params.force || 14
  else if (kind === 'primer') tank.doubleNext = true
  else if (kind === 'reflect') {
    tank.reflect += weapon.params.count || 1
    tank.reflectMul = Math.max(tank.reflectMul, weapon.params.force || 0.7)
    if (weapon.params.linger > 0) tank.shield = clamp(tank.shield + weapon.params.linger, 0, 90)
    if (weapon.damage > 0) {
      const gain = Math.min(8, 100 - tank.hp)
      tank.hp += gain
    }
  }
  ctx.script.fx.push({ t: ctx.t, kind, x: tank.x, y: tank.y, r: 22, life: 0.8, primary: v.primary })
  key(ctx)
}

function utilityImpact(ctx: Ctx, b: Body, x: number, y: number) {
  if (b.kind === 'blink') shoveToward(ctx, b.owner, x, b.force || 160)
  else if (b.kind === 'flare') {
    hurtRadius(ctx, x, y, b.blast + 10, b.damage, b)
    const enemy = ctx.match.tanks[b.owner === 0 ? 1 : 0]
    enemy.aimJitter = Math.max(enemy.aimJitter, 10)
    commit(ctx, 'decal', [x, y, 14, 1])
  } else if (b.kind === 'syphon') {
    hurtRadius(ctx, x, y, b.blast + 8, b.damage, b)
    const self = ctx.match.tanks[b.owner]
    const gain = Math.min(b.force || 16, 100 - self.hp)
    self.hp += gain
    ctx.script.floats.push({ t: ctx.t, x: self.x, y: self.y - 18, text: `+${Math.round(gain)}`, tone: 'heal' })
    key(ctx, b.owner)
  }
}

function plant(ctx: Ctx, seat: Seat, cause: Seat | null) {
  const tank = ctx.match.tanks[seat]
  if (tank.hp <= 0) return
  const surf = groundUnder(ctx.match.terrain, tank.x, tank.y + TANK_FOOT - 1)
  const newY = surf - TANK_FOOT
  const drop = newY - tank.y
  tank.y = newY
  if (drop > 8 && cause !== null) {
    const dmg = Math.min(40, (drop - 8) * 0.42)
    damageTank(ctx, seat, dmg, cause, 'the fall', tank.x, tank.y - 10, false)
  } else key(ctx, seat)
}

function checkMines(ctx: Ctx, fromMove: boolean) {
  const list = [...ctx.match.effects]
  for (const e of list) {
    if (e.kind !== 'mine') continue
    let close = false
    for (const t of ctx.match.tanks) {
      if (Math.hypot(t.x - e.x, t.y - e.y) < e.r) close = true
    }
    if (close || (!fromMove && e.turns <= 0)) {
      ctx.match.effects = ctx.match.effects.filter((x) => x.id !== e.id)
      const fake = dummy(ctx, e.owner, e.x, e.y, e.power, e.link || 18, 'Mine')
      fake.behavior = 'blast'
      fake.alive = true
      detonate(ctx, fake)
    }
  }
}

function dummy(ctx: Ctx, owner: Seat, x: number, y: number, damage: number, blast: number, name: string): Body {
  return {
    id: ctx.seq++,
    x,
    y,
    vx: 0,
    vy: 0,
    alive: true,
    owner,
    behavior: 'blast',
    kind: 'standard',
    gravity: 1,
    windScale: 1,
    damage,
    blast,
    ex: 1,
    ey: 1,
    bounce: 0,
    rest: 0.5,
    roll: 0,
    dig: 0,
    shoring: false,
    fuse: 0,
    homing: 0,
    homingDelay: 0,
    arm: 0,
    life: 1,
    wentUp: false,
    airburst: false,
    count: 1,
    spread: 0,
    child: 'shell',
    cluster: false,
    linger: 0,
    proximity: 0,
    quake: 0,
    force: 0,
    pattern: 'line',
    generation: 1,
    weaponName: name,
    impact: 'crater',
    distort: 'none',
    primary: [255, 170, 80],
    accent: [255, 240, 200],
    shape: 'orb',
    mark: 0,
    scale: 1,
    spin: 0,
    trail: 'smoke',
    glow: 0.5,
    portalCd: 0,
    didSplit: true,
    pts: [],
  }
}

function tickWorld(ctx: Ctx) {
  ctx.t += 0.12
  const next: Effect[] = []
  for (const e of ctx.match.effects) {
    if (e.kind === 'fire') {
      hurtRadius(ctx, e.x, e.y, e.r, e.power * 0.28, dummy(ctx, e.owner, e.x, e.y, e.power * 0.28, e.r, 'cinders'))
      commit(ctx, 'decal', [e.x, e.y, e.r * 0.7, 1])
      e.r *= 0.78
      e.turns--
      ctx.script.fx.push({ t: ctx.t, kind: 'fire', x: e.x, y: e.y, r: e.r, life: 0.6, primary: [255, 110, 30] })
      if (e.turns > 0 && e.r > 6) next.push(e)
    } else if (e.kind === 'acid') {
      commit(ctx, 'erode', [e.x, e.y, e.r, e.power, (rng(ctx.match).float() * 1e9) >>> 0])
      hurtRadius(ctx, e.x, e.y, e.r * 0.8, 6, dummy(ctx, e.owner, e.x, e.y, 6, e.r, 'acid'))
      e.turns--
      if (e.turns > 0) next.push(e)
    } else if (e.kind === 'briar') {
      e.r += 4
      commit(ctx, 'mound', [e.x, Math.min(18, e.r * 0.3), 3, THORN, 0])
      hurtRadius(ctx, e.x, e.y, e.r, e.power, dummy(ctx, e.owner, e.x, e.y, e.power, e.r, 'briar'))
      commit(ctx, 'decal', [e.x, e.y, e.r, 5])
      e.turns--
      if (e.turns > 0) next.push(e)
    } else if (e.kind === 'portal') {
      e.turns--
      ctx.script.fx.push({ t: ctx.t, kind: 'portal', x: e.x, y: e.y, r: e.r, life: 0.5, primary: [190, 140, 255] })
      if (e.turns > 0) next.push(e)
    } else if (e.kind === 'mine') {
      e.turns--
      if (e.turns > 0) next.push(e)
    }
  }
  ctx.match.effects = next
  commit(ctx, 'mud', [2])
}

function finishTurn(ctx: Ctx, weapon: Weapon) {
  const match = ctx.match
  const seat = ctx.shooter
  match.stats[seat].shots++
  match.stats[seat].uses[weapon.id] = (match.stats[seat].uses[weapon.id] ?? 0) + 1
  if (ctx.dealt > 0) match.stats[seat].hits++
  match.log.push({
    seat,
    weaponId: weapon.id,
    weaponName: weapon.name,
    damage: Math.round(ctx.dealt),
    hit: ctx.dealt > 0,
  })
  match.shotsFired[seat]++
  const text = ctx.dealt > 0 ? `${Math.round(ctx.dealt)} on the mark` : 'The hill kept it'
  ctx.script.banners.push({ t: Math.max(0.2, ctx.t - 0.05), text })
  const dead0 = match.tanks[0].hp <= 0
  const dead1 = match.tanks[1].hp <= 0
  if (!match.killAwarded && (dead0 || dead1)) {
    match.killAwarded = true
    if (dead0 && !dead1) match.scores[1] += 30
    if (dead1 && !dead0) match.scores[0] += 30
    ctx.script.banners.push({ t: ctx.t, text: 'A gun goes quiet' })
    key(ctx)
  }
  match.tanks[seat].skipMove = false
  match.wind = clamp(match.wind + rng(match).range(-14, 14), -42, 42)
  const done = (s: Seat) =>
    match.tanks[s].hp <= 0 || match.shotsFired[s] >= match.rounds || chargesLeft(match, s) <= 0
  if ((dead0 || dead1) || (done(0) && done(1))) {
    match.phase = 'done'
    if (dead0 && !dead1) match.winner = 1
    else if (dead1 && !dead0) match.winner = 0
    else if (match.scores[0] > match.scores[1]) match.winner = 0
    else if (match.scores[1] > match.scores[0]) match.winner = 1
    else match.winner = -1
  } else {
    const other: Seat = seat === 0 ? 1 : 0
    match.turn = done(other) ? seat : other
  }
}

export interface Preview {
  path: { x: number; y: number }[]
  x: number
  y: number
  hitEnemy: boolean
}

export function previewShot(match: Match, seat: Seat, angle: number, power: number, weaponId: string): Preview {
  let weapon: Weapon
  try {
    weapon = getWeapon(weaponId)
  } catch {
    return { path: [], x: match.tanks[seat].x, y: match.tanks[seat].y, hitEnemy: false }
  }
  if (isSelfCast(weapon)) {
    const t = match.tanks[seat]
    return { path: [], x: t.x, y: t.y, hitEnemy: false }
  }
  if (weapon.behavior === 'beam') {
    const math = worldAngle(seat, angle)
    const o = barrel(match, seat, angle)
    const dx = Math.cos(math)
    const dy = -Math.sin(math)
    const length = 150 + power * 5.2
    const path: { x: number; y: number }[] = []
    let x = o.x
    let y = o.y
    for (let d = 0; d < length; d += 8) {
      x = o.x + dx * d
      y = o.y + dy * d
      path.push({ x, y })
      if (solidAt(match.terrain, x, y)) break
    }
    const enemy = match.tanks[seat === 0 ? 1 : 0]
    const hitEnemy = path.some((p) => Math.hypot(p.x - enemy.x, p.y - enemy.y) < TANK_R + 8)
    return { path, x, y, hitEnemy }
  }
  const path = flyPath(match, seat, angle, power, weapon.params.gravity, weapon.params.speed, weapon.params.wind, weapon)
  const last = path[path.length - 1] || { x: match.tanks[seat].x, y: match.tanks[seat].y }
  const enemy = match.tanks[seat === 0 ? 1 : 0]
  return {
    path,
    x: last.x,
    y: last.y,
    hitEnemy: Math.hypot(last.x - enemy.x, last.y - enemy.y) < weapon.radius + TANK_R,
  }
}

function flyPath(
  match: Match,
  seat: Seat,
  angle: number,
  power: number,
  gravity: number,
  speedMul: number,
  windScale: number,
  weapon?: Weapon,
): { x: number; y: number }[] {
  const o = barrel(match, seat, angle)
  const math = worldAngle(seat, angle)
  const sp = muzzleSpeed(power, speedMul || 1)
  let x = o.x
  let y = o.y
  let vx = Math.cos(math) * sp
  let vy = -Math.sin(math) * sp
  const path: { x: number; y: number }[] = []
  const enemy = match.tanks[seat === 0 ? 1 : 0]
  let homingDelay = weapon?.params.homingDelay ?? 0
  const homing = weapon?.params.homing ?? 0
  let wentUp = false
  for (let i = 0; i < 240; i++) {
    if (vy < 0) wentUp = true
    if (weapon?.params.airburst && wentUp && vy > 20 && i > 8) break
    if (homing > 0 && homingDelay <= 0) {
      const desired = Math.atan2(-(enemy.y - y), enemy.x - x)
      let current = Math.atan2(-vy, vx)
      let diff = desired - current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      diff = clamp(diff, -homing * DT, homing * DT)
      current += diff
      const spd = Math.max(40, Math.hypot(vx, vy))
      vx = Math.cos(current) * spd
      vy = -Math.sin(current) * spd
    } else homingDelay -= DT
    vy += G * (gravity || 1) * DT
    vx += match.wind * 2.4 * (windScale || 1) * DT
    x += vx * DT
    y += vy * DT
    if (i % 2 === 0) path.push({ x, y })
    if (y > SIM_H || x < -20 || x > SIM_W + 20) break
    if (i > 6 && (solidAt(match.terrain, x, y) || Math.hypot(enemy.x - x, enemy.y - y) < TANK_R)) break
  }
  if (weapon && weapon.params.roll > 0 && path.length) {
    const dir = Math.sign(vx) || 1
    let rx = x
    let ry = y
    const steps = Math.round(weapon.params.roll / 8)
    for (let s = 0; s < steps; s++) {
      rx += dir * 8
      ry = groundUnder(match.terrain, rx, ry) - 2
      if (s % 2 === 0) path.push({ x: rx, y: ry })
    }
  }
  return path
}

export function cpuIntent(match: Match, seat: Seat): { weaponId: string; angle: number; power: number; move: -1 | 0 | 1 } {
  const r = makeRng((match.seed + match.shotsFired[0] * 17 + match.shotsFired[1] * 31 + seat * 97 + match.turn * 13) >>> 0)
  const me = match.tanks[seat]
  const enemy = match.tanks[seat === 0 ? 1 : 0]
  let move: -1 | 0 | 1 = 0
  if (me.moves > 0 && !me.skipMove) {
    const dist = Math.abs(enemy.x - me.x)
    if (dist > 640 && r.float() < 0.85) move = enemy.x > me.x ? 1 : -1
    else if (dist < 180 && r.float() < 0.6) move = enemy.x > me.x ? -1 : 1
  }
  const options = match.loadouts[seat].filter((id) => (match.charges[seat][id] ?? 0) > 0)
  if (!options.length) return { weaponId: WEAPONS[0].id, angle: 60, power: 50, move: 0 }
  let bestId = options[0]
  let bestScore = -1e9
  for (const id of options) {
    const w = getWeapon(id)
    let s = r.float()
    if (w.params.kind === 'mend' && me.hp < 58) s += 6
    if (w.params.kind === 'shield' && me.shield < 8) s += 3
    if (w.params.kind === 'primer' || w.params.kind === 'overcharge') s += 1.4
    if (w.behavior === 'seeker') s += 0.8
    if (s > bestScore) {
      bestScore = s
      bestId = id
    }
  }
  const weapon = getWeapon(bestId)
  if (isSelfCast(weapon)) return { weaponId: bestId, angle: 70, power: 50, move }
  let best = { angle: 55, power: 70, score: -1e9 }
  const samples: { a: number; p: number }[] = []
  for (let i = 0; i < 14; i++) samples.push({ a: r.range(18, 88), p: r.range(32, 100) })
  for (const s of samples) {
    const prev = previewShot(match, seat, s.a, s.p, bestId)
    let score = -Math.hypot(prev.x - enemy.x, (prev.y - enemy.y) * 0.45)
    if (prev.hitEnemy) score += 800
    if (score > best.score) best = { angle: s.a, power: s.p, score }
  }
  for (let i = 0; i < 8; i++) {
    const a = clamp(best.angle + r.range(-8, 8), 5, 100)
    const p = clamp(best.power + r.range(-12, 12), 15, 100)
    const prev = previewShot(match, seat, a, p, bestId)
    let score = -Math.hypot(prev.x - enemy.x, (prev.y - enemy.y) * 0.45)
    if (prev.hitEnemy) score += 800
    if (score > best.score) best = { angle: a, power: p, score }
  }
  return { weaponId: bestId, angle: best.angle, power: best.power, move }
}

export function availableWeapons(match: Match, seat: Seat): string[] {
  return match.loadouts[seat].filter((id) => (match.charges[seat][id] ?? 0) > 0)
}

export { RNG }
