import '@fontsource/fraunces/600.css'
import '@fontsource/fraunces/700-italic.css'
import '@fontsource/outfit/400.css'
import '@fontsource/outfit/600.css'
import './style.css'
import { CATEGORIES, PACKS, WEAPONS, defaultSettings, filterWeapons, getWeapon, isSelfCast } from '../../shared/arsenal.ts'
import { base64ToBytes, rleDecode } from '../../shared/codec.ts'
import {
  availableWeapons,
  chargesLeft,
  cpuIntent,
  createMatch,
  moveTank,
  pickWeapon,
  previewShot,
  resolveShot,
  worldAngle,
} from '../../shared/sim.ts'
import { applyOp } from '../../shared/terrain.ts'
import { BIOMES, SIM_H, SIM_W, type Match, type NetView, type Script, type ScriptBody, type Seat, type Settings } from '../../shared/types.ts'
import { sfx } from './audio.ts'
import { Renderer, type DrawBeam, type DrawArc, type Well } from './render.ts'
import { CELL, COLS, atlasCanvas } from './sprites.ts'

type Screen = 'title' | 'setup' | 'lobby' | 'draft' | 'battle' | 'summary' | 'armory' | 'stats'
type Mode = 'hotseat' | 'cpu' | 'online'

const ui = document.getElementById('ui')!
const canvas = document.getElementById('view') as HTMLCanvasElement
const toastEl = document.getElementById('toast')!
const bannerEl = document.getElementById('banner')!
const floatsEl = document.getElementById('floats')!

let renderer: Renderer
try {
  renderer = new Renderer(canvas)
} catch (err) {
  ui.innerHTML = `<div class="menu panel"><h2>WebGL2 is required</h2><p>${err instanceof Error ? err.message : err}</p></div>`
  throw err
}

let screen: Screen = 'title'
let mode: Mode = 'hotseat'
let settings: Settings = loadSettings()
let match: Match | null = null
let cine: Match | null = null
let visual: Uint8Array = new Uint8Array(SIM_W * SIM_H)
let dirty = 1
let mySeat: Seat = 0
let curtain = ''
let built = ''
let play: Playback | null = null
let windHold: number | null = null
let online = false
let roomId = ''
let roomToken = ''
let shareUrl = ''
let ws: WebSocket | null = null
let wantNet = false
let cpuTimer = 0
let cineTimer = 0
const aim = [
  { angle: 66, power: 70, index: 0 },
  { angle: 66, power: 70, index: 0 },
]
const recoil = [0, 0]
const seenNote = new WeakSet<object>()
let pointer: { x: number; y: number; down: boolean } | null = null
let pending = false

interface Playback {
  script: Script
  t: number
  scale: number
  op: number
  boom: number
  seat: Seat
  onDone: () => void
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem('vesper-settings')
    if (raw) return { ...defaultSettings(), ...JSON.parse(raw) }
  } catch { /* keep defaults */ }
  return defaultSettings()
}

function saveSettings() {
  localStorage.setItem('vesper-settings', JSON.stringify(settings))
}

interface Profile {
  name: string
  games: number
  wins: number
  losses: number
  draws: number
  shots: number
  hits: number
  damage: number
  topScore: number
  bestShot: number
  bestWeapon: string
  uses: Record<string, number>
}

function profiles(): Record<string, Profile> {
  try {
    return JSON.parse(localStorage.getItem('vesper-profiles') || '{}')
  } catch {
    return {}
  }
}

function saveLocalResult() {
  if (!match || online) return
  const all = profiles()
  for (const seat of [0, 1] as Seat[]) {
    const name = match.tanks[seat].name
    const key = name.toLowerCase()
    const p = all[key] ?? {
      name, games: 0, wins: 0, losses: 0, draws: 0, shots: 0, hits: 0, damage: 0, topScore: 0, bestShot: 0, bestWeapon: '', uses: {},
    }
    p.games++
    if (match.winner === seat) p.wins++
    else if (match.winner === (seat === 0 ? 1 : 0)) p.losses++
    else p.draws++
    p.shots += match.stats[seat].shots
    p.hits += match.stats[seat].hits
    p.damage += Math.round(match.stats[seat].damage)
    const score = Math.round(match.scores[seat])
    if (score > p.topScore) p.topScore = score
    if (match.stats[seat].best > p.bestShot) {
      p.bestShot = Math.round(match.stats[seat].best)
      p.bestWeapon = match.stats[seat].bestWeapon
    }
    for (const [id, n] of Object.entries(match.stats[seat].uses)) p.uses[id] = (p.uses[id] ?? 0) + n
    all[key] = p
  }
  localStorage.setItem('vesper-profiles', JSON.stringify(all))
}

function toast(message: string) {
  toastEl.textContent = message
  toastEl.classList.add('show')
  window.setTimeout(() => toastEl.classList.remove('show'), 2200)
}

function battlefieldBox() {
  const h = window.innerHeight
  const panels = [...document.querySelectorAll('.hud .top, .hud .card, .hud .sliders, .hud .firebox')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 8 && r.height > 8)
  let minY = 16
  let maxY = h - 16
  for (const r of panels) {
    if (r.bottom < h * 0.5) minY = Math.max(minY, r.bottom + 12)
    if (r.top > h * 0.42) maxY = Math.min(maxY, r.top - 12)
  }
  if (maxY < minY + 36) {
    minY = 56
    maxY = h * 0.7
  }
  return { minY, maxY }
}

function banner(text: string, world?: { x: number; y: number }) {
  if (screen !== 'battle') return
  bannerEl.textContent = text
  const box = battlefieldBox()
  let x = window.innerWidth / 2
  let y = (box.minY + box.maxY) / 2
  if (world) {
    const s = renderer.worldToScreen(world.x, world.y)
    x = s.x
    y = s.y - 96
    const center = window.innerWidth / 2
    if (Math.abs(x - center) > window.innerWidth * 0.28) x += Math.sign(center - x) * 48
  }
  x = Math.max(24, Math.min(window.innerWidth - 24, x))
  y = Math.max(box.minY + 28, Math.min(box.maxY - 28, y))
  bannerEl.style.left = `${x}px`
  bannerEl.style.top = `${y}px`
  bannerEl.classList.add('show')
  window.setTimeout(() => bannerEl.classList.remove('show'), 1400)
}

function floatAt(x: number, y: number, text: string, tone: string) {
  const s = renderer.worldToScreen(x, y)
  const el = document.createElement('div')
  el.className = `float ${tone}`
  el.style.left = `${s.x}px`
  el.style.top = `${s.y}px`
  el.textContent = text
  floatsEl.appendChild(el)
  window.setTimeout(() => el.remove(), 900)
}

function icon(id: string, size = 42) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const i = WEAPONS.findIndex((w) => w.id === id)
  if (i >= 0) {
    const g = c.getContext('2d')!
    g.drawImage(atlasCanvas(), (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL, 0, 0, size, size)
  }
  return c
}

function seatNow(): Seat {
  if (!match) return 0
  if (mode === 'online') return mySeat
  return match.turn
}

function canAct() {
  return !!match && match.phase === 'battle' && !play && !pending && !curtain && (mode !== 'online' || match.turn === mySeat) && (mode !== 'cpu' || match.turn === 0)
}

function currentWeapon() {
  if (!match) return WEAPONS[0]
  const seat = activeAim()
  const ids = match.loadouts[seat]
  const a = aim[seat]
  a.index = Math.max(0, Math.min(ids.length - 1, a.index))
  const id = ids[a.index]
  return id ? getWeapon(id) : WEAPONS[0]
}

function go(next: Screen) {
  screen = next
  built = ''
  paint()
}

function paint() {
  const key = `${screen}|${curtain}|${match?.phase}|${match?.taken.length}|${match?.loadouts[0].length}|${match?.loadouts[1].length}|${mySeat}|${online}|${match?.tanks[1].name}|${match?.turn}`
  if (built === key) return
  built = key
  if (screen === 'title') title()
  else if (screen === 'setup') setup()
  else if (screen === 'lobby') lobby()
  else if (screen === 'draft') draft()
  else if (screen === 'battle') battle()
  else if (screen === 'summary') summary()
  else if (screen === 'armory') armory()
  else stats()
}

function title() {
  ui.innerHTML = `<aside class="menu panel">
    <div class="kicker">A field duel</div>
    <h1>Vesper Gulch</h1>
    <p class="sub">Two guns, one ridge, and a crate of three hundred arguments. Take turns. Leave a crater.</p>
    <div class="stack">
      <button class="btn primary" id="hot">Local duel</button>
      <button class="btn" id="cpu">Firing range</button>
      <button class="btn" id="host">Host a link</button>
      <button class="btn" id="armory">Armory</button>
      <button class="btn" id="stats">Records</button>
    </div>
    <div class="grow"></div>
    <div class="row">
      <button class="btn small" id="mute">${sfx.muted ? 'Sound off' : 'Sound on'}</button>
    </div>
  </aside>`
  document.getElementById('hot')!.onclick = () => { mode = 'hotseat'; online = false; go('setup') }
  document.getElementById('cpu')!.onclick = () => { mode = 'cpu'; online = false; settings.playerTwo = 'The Gulch'; go('setup') }
  document.getElementById('host')!.onclick = () => { mode = 'online'; go('setup') }
  document.getElementById('armory')!.onclick = () => go('armory')
  document.getElementById('stats')!.onclick = () => go('stats')
  document.getElementById('mute')!.onclick = () => { sfx.muted = !sfx.muted; sfx.ensure(); built = ''; paint() }
}

function setup() {
  const packs = PACKS.map((p) => `<button class="chip ${settings.packs.includes(p.id) ? 'on' : ''}" data-pack="${p.id}">${p.name}</button>`).join('')
  const cats = CATEGORIES.map((c) => `<button class="chip ${settings.categories.includes(c.id) ? 'on' : ''}" data-cat="${c.id}">${c.name}</button>`).join('')
  ui.innerHTML = `<aside class="menu panel">
    <div class="kicker">${mode === 'online' ? 'Host a gulch' : mode === 'cpu' ? 'Firing range' : 'Local duel'}</div>
    <h2>${mode === 'online' ? 'Open the ridge' : 'Who is shooting'}</h2>
    <div class="scroll">
      <div class="row">
        <label class="field">Left gun<input id="n1" type="text" maxlength="18" value="${esc(settings.playerOne)}"></label>
        ${mode === 'hotseat' ? `<label class="field">Right gun<input id="n2" type="text" maxlength="18" value="${esc(settings.playerTwo)}"></label>` : ''}
      </div>
      <label class="field">Weapons each <b id="wev">${settings.weaponsEach}</b><input id="we" type="range" min="1" max="12" value="${settings.weaponsEach}"></label>
      <label class="field">Rounds <b id="rov">${settings.rounds}</b><input id="ro" type="range" min="1" max="12" value="${settings.rounds}"></label>
      <label class="field">Marches <b id="mov">${settings.moveTokens}</b><input id="mo" type="range" min="0" max="8" value="${settings.moveTokens}"></label>
      <label class="field"><span><input id="rand" type="checkbox" ${settings.randomDraft ? 'checked' : ''}> Random draft</span></label>
      <div class="kicker">Light</div>
      <div class="checks">${BIOMES.map((b) => `<button class="chip ${settings.biome === b.id ? 'on' : ''}" data-biome="${b.id}">${b.name}</button>`).join('')}</div>
      <label class="field"><span><input id="lean" type="checkbox" ${settings.visuals === 'lean' ? 'checked' : ''}> Lean visuals</span></label>
      <div class="kicker">Packs</div>
      <div class="checks" id="packs">${packs}</div>
      <div class="kicker">Categories</div>
      <div class="checks" id="cats">${cats}</div>
      <p class="hint" id="poolhint"></p>
    </div>
    <div class="row">
      <button class="btn" id="back">Back</button>
      <button class="btn" id="quick">Quick gulch</button>
      <button class="btn primary" id="begin">${mode === 'online' ? 'Create link' : 'Begin'}</button>
    </div>
  </aside>`
  const hint = () => {
    const n = filterWeapons(settings).length
    const el = document.getElementById('poolhint')
    if (el) el.textContent = n < settings.weaponsEach * 2
      ? `${n} weapons in the crate. Enable more, or lower the draft.`
      : `${n} weapons available. Draft ${settings.weaponsEach} each, fire ${settings.rounds} apiece.`
  }
  hint()
  const bindRange = (id: string, key: 'weaponsEach' | 'rounds' | 'moveTokens', out: string) => {
    const el = document.getElementById(id) as HTMLInputElement
    el.oninput = () => {
      settings[key] = Number(el.value)
      document.getElementById(out)!.textContent = el.value
      hint()
    }
  }
  bindRange('we', 'weaponsEach', 'wev')
  bindRange('ro', 'rounds', 'rov')
  bindRange('mo', 'moveTokens', 'mov')
  ;(document.getElementById('n1') as HTMLInputElement).oninput = (e) => { settings.playerOne = (e.target as HTMLInputElement).value }
  const n2 = document.getElementById('n2') as HTMLInputElement | null
  if (n2) n2.oninput = (e) => { settings.playerTwo = (e.target as HTMLInputElement).value }
  ;(document.getElementById('rand') as HTMLInputElement).onchange = (e) => { settings.randomDraft = (e.target as HTMLInputElement).checked }
  ;(document.getElementById('lean') as HTMLInputElement).onchange = (e) => { settings.visuals = (e.target as HTMLInputElement).checked ? 'lean' : 'full' }
  document.getElementById('packs')!.onclick = (e) => toggleChip(e, 'pack')
  document.getElementById('cats')!.onclick = (e) => toggleChip(e, 'cat')
  ui.querySelectorAll('[data-biome]').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings.biome = (btn as HTMLElement).dataset.biome as Settings['biome']
      built = ''
      paint()
    })
  })
  document.getElementById('back')!.onclick = () => go('title')
  document.getElementById('quick')!.onclick = () => {
    settings.weaponsEach = 3
    settings.rounds = 2
    settings.randomDraft = true
    beginMatch()
  }
  document.getElementById('begin')!.onclick = () => beginMatch()
}

function toggleChip(e: Event, kind: 'pack' | 'cat') {
  const btn = (e.target as HTMLElement).closest('button')
  if (!btn) return
  const id = kind === 'pack' ? btn.dataset.pack! : btn.dataset.cat!
  const list = kind === 'pack' ? settings.packs : settings.categories
  const i = list.indexOf(id)
  if (i >= 0) list.splice(i, 1)
  else list.push(id)
  built = ''
  paint()
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

async function beginMatch() {
  settings.playerOne = settings.playerOne.trim().slice(0, 18) || 'Ada'
  settings.playerTwo = settings.playerTwo.trim().slice(0, 18) || 'Bo'
  if (filterWeapons(settings).length < settings.weaponsEach * 2) {
    toast('The crate is too small for that draft.')
    return
  }
  saveSettings()
  sfx.ensure()
  play = null
  if (mode === 'online') {
    const res = await fetch('/api/matches', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: settings.playerOne, settings }) })
    const data = await res.json()
    if (!res.ok) return toast(data.error || 'Could not open a gulch')
    roomId = data.id
    roomToken = data.token
    shareUrl = publicShareUrl(data.url, roomId)
    sessionStorage.setItem('vg:' + roomId, roomToken)
    history.replaceState({}, '', '/?m=' + roomId)
    online = true
    connect()
    return
  }
  online = false
  match = createMatch({ settings })
  visual = match.terrain.slice()
  dirty++
  mySeat = 0
  curtain = mode === 'hotseat' ? `${match.tanks[0].name}, the ridge is yours` : ''
  go(match.phase === 'draft' ? 'draft' : 'battle')
}

function publicShareUrl(fromServer: unknown, id: string): string {
  if (typeof fromServer === 'string' && /^https?:\/\//.test(fromServer)) {
    try {
      const host = new URL(fromServer).hostname
      if (host !== 'localhost' && host !== '127.0.0.1') return fromServer
    } catch { /* use the page origin */ }
  }
  return `${location.origin}/?m=${id}`
}

function lobby() {
  const link = shareUrl || publicShareUrl(undefined, roomId)
  ui.innerHTML = `<aside class="menu panel">
    <div class="kicker">Share the ridge</div>
    <h2>${esc(roomId)}</h2>
    <p class="sub">Send this link. The other gun joins on their own screen. Turns stay in step.</p>
    <input id="link" type="text" readonly value="${esc(link)}">
    <p class="hint">${match?.tanks[1].name && match.tanks[1].name !== 'Bo' ? `${esc(match.tanks[1].name)} is here.` : 'Waiting for the other gun…'}</p>
    <div class="row">
      <button class="btn" id="copy">Copy link</button>
      ${mySeat === 0 ? '<button class="btn primary" id="start">Begin draft</button>' : '<p class="hint">Waiting for the host to open the draft.</p>'}
      <button class="btn" id="leave">Leave</button>
    </div>
  </aside>`
  document.getElementById('copy')!.onclick = async () => {
    await navigator.clipboard.writeText(link)
    toast('Link copied')
  }
  const start = document.getElementById('start')
  if (start) start.onclick = () => ws?.send(JSON.stringify({ t: 'start' }))
  document.getElementById('leave')!.onclick = leaveOnline
}

function draft() {
  if (!match) return
  if (curtain && mode === 'hotseat') {
    ui.innerHTML = `<div class="curtain"><div class="panel"><div class="kicker">Pass the device</div><h2>${esc(curtain)}</h2><button class="btn primary" id="ready">I'm at the ridge</button></div></div>`
    document.getElementById('ready')!.onclick = () => { curtain = ''; built = ''; paint() }
    return
  }
  const seat: Seat = mode === 'online' ? mySeat : match.draftTurn
  const mine = match.loadouts[seat]
  ui.innerHTML = `<div class="draft">
    <div class="side panel">
      <div class="kicker">${mode === 'online' ? 'Your crate' : esc(match.tanks[match.draftTurn].name)}</div>
      <h2>Draft</h2>
      <p class="sub">Pick ${settings.weaponsEach}. You will fire ${match.rounds}. Unused tools stay in the crate.</p>
      <div id="mine"></div>
      <button class="btn" id="leave">Menu</button>
    </div>
    <div class="pool panel"><div class="kicker">${match.pool.length} still in the crate</div><div class="grid" id="pool"></div></div>
  </div>`
  const mineEl = document.getElementById('mine')!
  for (const id of mine) {
    const w = getWeapon(id)
    const row = document.createElement('div')
    row.className = 'cardbtn'
    row.append(icon(id, 36))
    const label = document.createElement('div')
    label.innerHTML = `<b>${esc(w.name)}</b><span>${esc(w.category)}</span>`
    row.append(label)
    mineEl.append(row)
  }
  const pool = document.getElementById('pool')!
  const yours = mode === 'online' && match.draftTurn !== mySeat
  for (const id of match.pool) {
    const w = getWeapon(id)
    const btn = document.createElement('button')
    btn.className = 'cardbtn'
    btn.append(icon(id, 36))
    const label = document.createElement('div')
    label.innerHTML = `<b>${esc(w.name)}</b><span>${esc(CATEGORIES.find((c) => c.id === w.category)?.name || w.category)}</span>`
    btn.append(label)
    btn.disabled = yours
    btn.onclick = () => choose(id)
    pool.append(btn)
  }
  document.getElementById('leave')!.onclick = () => mode === 'online' ? leaveOnline() : go('title')
}

function choose(id: string) {
  if (!match) return
  sfx.play('tick', 'ui', 1)
  if (mode === 'online') {
    ws?.send(JSON.stringify({ t: 'pick', weaponId: id }))
    return
  }
  const seat = match.draftTurn
  const res = pickWeapon(match, seat, id)
  if (!res.ok) return toast(res.error || 'No')
  if (match.phase === 'battle') {
    curtain = mode === 'hotseat' ? `${match.tanks[0].name}, first shot` : ''
    go('battle')
    return
  }
  curtain = mode === 'hotseat' ? `Hand the gulch to ${match.tanks[match.draftTurn].name}` : ''
  built = ''
  paint()
}

function battle() {
  if (curtain) {
    ui.innerHTML = `<div class="curtain"><div class="panel"><div class="kicker">Your turn</div><h2>${esc(curtain)}</h2><p class="sub">The last shot is on the hill. Set your angle where they cannot see it.</p><button class="btn primary" id="ready">I'm at the ridge</button></div></div>`
    document.getElementById('ready')!.onclick = () => { curtain = ''; built = ''; paint() }
    return
  }
  ui.innerHTML = `<div class="hud">
    <div class="top">
      <div class="who p1" id="p1"></div>
      <div class="wind" id="wind"></div>
      <div class="who p2 right" id="p2"></div>
    </div>
    <div class="bottom">
      <div class="card">
        <div class="kicker" id="turnlabel"></div>
        <div id="wepname" style="font-family:var(--serif);font-size:22px"></div>
        <div class="hint" id="blurb"></div>
        <div class="wep-row">
          <button type="button" class="btn small nudge" id="wep-prev" aria-label="Previous weapon">‹</button>
          <div class="weapons" id="weps"></div>
          <button type="button" class="btn small nudge" id="wep-next" aria-label="Next weapon">›</button>
        </div>
      </div>
      <div class="sliders">
        <label class="field">Angle <b id="angv"></b>
          <span class="nudge-row">
            <button type="button" class="btn small nudge" id="ang-minus" aria-label="Angle down">−</button>
            <input id="ang" type="range" min="0" max="180" value="66">
            <button type="button" class="btn small nudge" id="ang-plus" aria-label="Angle up">+</button>
          </span>
        </label>
        <label class="field">Power <b id="powv"></b>
          <span class="nudge-row">
            <button type="button" class="btn small nudge" id="pow-minus" aria-label="Power down">−</button>
            <input id="pow" type="range" min="1" max="100" value="70">
            <button type="button" class="btn small nudge" id="pow-plus" aria-label="Power up">+</button>
          </span>
        </label>
        <div class="moves">
          <button class="btn small" id="left">◀ Move</button>
          <button class="btn small" id="right">Move ▶</button>
          <button class="btn small" id="fit">Fit</button>
          <span class="hint" id="marches"></span>
        </div>
      </div>
      <div class="firebox">
        <button class="btn primary" id="fire">Fire</button>
        <button class="btn small" id="menu">Menu</button>
        <div class="hint">Drag to aim, release to fire. Sliders stay in step. Pinch to look closer.</div>
      </div>
    </div>
  </div>`
  const seat = mode === 'online' ? mySeat : 0
  ;(document.getElementById('ang') as HTMLInputElement).value = String(aim[mode === 'online' ? mySeat : (match?.turn ?? 0)].angle)
  ;(document.getElementById('pow') as HTMLInputElement).value = String(aim[mode === 'online' ? mySeat : (match?.turn ?? 0)].power)
  document.getElementById('ang')!.oninput = (e) => { aim[activeAim()].angle = Number((e.target as HTMLInputElement).value); updateHud() }
  document.getElementById('pow')!.oninput = (e) => { aim[activeAim()].power = Number((e.target as HTMLInputElement).value); updateHud() }
  document.getElementById('ang-minus')!.onclick = () => nudgeAim('angle', -1)
  document.getElementById('ang-plus')!.onclick = () => nudgeAim('angle', 1)
  document.getElementById('pow-minus')!.onclick = () => nudgeAim('power', -1)
  document.getElementById('pow-plus')!.onclick = () => nudgeAim('power', 1)
  document.getElementById('left')!.onclick = () => doMove(-1)
  document.getElementById('right')!.onclick = () => doMove(1)
  document.getElementById('fit')!.onclick = () => resetView()
  document.getElementById('fire')!.onclick = () => doFire()
  document.getElementById('wep-prev')!.onclick = () => cycleWeapon(-1)
  document.getElementById('wep-next')!.onclick = () => cycleWeapon(1)
  const moves = document.querySelector('.moves')
  if (moves) bindSwipe(moves, (dx) => { if (dx > 40) doMove(1); else if (dx < -40) doMove(-1) })
  const weps = document.getElementById('weps')
  if (weps) bindSwipe(weps, (dx) => { if (Math.abs(dx) > 48) cycleWeapon(dx < 0 ? 1 : -1) })
  document.getElementById('menu')!.onclick = () => mode === 'online' ? leaveOnline() : go('title')
  buildWeaponStrip()
  updateHud()
  void seat
}

function activeAim(): Seat {
  if (play) return play.seat
  if (mode === 'online') return mySeat
  return match?.turn ?? 0
}

function nudgeAim(which: 'angle' | 'power', dir: number) {
  if (!canAct()) return
  const seat = activeAim()
  if (which === 'angle') aim[seat].angle = Math.max(0, Math.min(180, aim[seat].angle + dir))
  else aim[seat].power = Math.max(1, Math.min(100, aim[seat].power + dir))
  updateHud()
}

function cycleWeapon(dir: number) {
  if (!match || !canAct()) return
  const seat = activeAim()
  const n = match.loadouts[seat].length
  if (n < 1) return
  aim[seat].index = (aim[seat].index + dir + n) % n
  buildWeaponStrip()
  updateHud()
}

function bindSwipe(el: Element, onSwipe: (dx: number) => void) {
  let x = 0
  let y = 0
  el.addEventListener('pointerdown', (ev) => {
    const e = ev as PointerEvent
    x = e.clientX
    y = e.clientY
  })
  el.addEventListener('pointerup', (ev) => {
    const e = ev as PointerEvent
    if (Math.abs(e.clientY - y) > 48) return
    onSwipe(e.clientX - x)
  })
}

function buildWeaponStrip() {
  const el = document.getElementById('weps')
  if (!el || !match) return
  el.innerHTML = ''
  const seat = activeAim()
  match.loadouts[seat].forEach((id, i) => {
    const w = getWeapon(id)
    const b = document.createElement('button')
    b.className = 'wep' + (i === aim[seat].index ? ' on' : '')
    b.append(icon(id, 36))
    const t = document.createElement('div')
    t.innerHTML = `<b>${esc(w.name)}</b><small>${match!.charges[seat][id] ?? 0} left</small>`
    b.append(t)
    b.onclick = () => { aim[seat].index = i; buildWeaponStrip(); updateHud() }
    el.append(b)
  })
}

function updateHud() {
  if (!match || screen !== 'battle' || curtain) return
  const scores = shownScores()
  const t0 = shownTank(0)
  const t1 = shownTank(1)
  const wind = windHold ?? match.wind
  const p1 = document.getElementById('p1')
  const p2 = document.getElementById('p2')
  if (!p1 || !p2) return
  p1.innerHTML = whoHtml(t0.name, scores[0], t0.hp, t0.shield, match.shotsFired[0])
  p2.innerHTML = whoHtml(t1.name, scores[1], t1.hp, t1.shield, match.shotsFired[1])
  const arrow = wind === 0 ? '·' : wind > 0 ? '→' : '←'
  document.getElementById('wind')!.innerHTML = `<div class="kicker">Wind</div><b>${arrow} ${Math.abs(Math.round(wind))}</b>`
  const seat = activeAim()
  const w = currentWeapon()
  const a = aim[seat]
  document.getElementById('turnlabel')!.textContent = play ? 'In the air' : match.phase === 'done' ? 'Quiet' : `${match.tanks[match.turn].name} to fire`
  document.getElementById('wepname')!.textContent = w.name
  document.getElementById('blurb')!.textContent = isSelfCast(w) ? `${w.blurb} Acts where you stand.` : w.blurb
  document.getElementById('angv')!.textContent = `${Math.round(a.angle)}°`
  document.getElementById('powv')!.textContent = String(Math.round(a.power))
  const ang = document.getElementById('ang') as HTMLInputElement | null
  const pow = document.getElementById('pow') as HTMLInputElement | null
  if (ang && document.activeElement !== ang) ang.value = String(a.angle)
  if (pow && document.activeElement !== pow) pow.value = String(a.power)
  const me = match.tanks[mode === 'cpu' ? 0 : match.turn]
  document.getElementById('marches')!.textContent = `${(mode === 'online' ? match.tanks[mySeat] : me).moves} marches`
  const fire = document.getElementById('fire') as HTMLButtonElement | null
  if (fire) fire.disabled = !canAct() || (match.charges[seat][w.id] ?? 0) <= 0
}

function whoHtml(name: string, score: number, hp: number, shield: number, shots: number) {
  return `<div class="name">${esc(name)}</div><div class="meta">${Math.round(score)} pts · ${shots}/${match?.rounds ?? 0} fired${shield ? ` · shield ${Math.round(shield)}` : ''}</div><div class="bar"><i style="width:${Math.max(0, hp)}%"></i></div>`
}

function shownTank(seat: Seat) {
  if (!match) throw new Error('no match')
  if (!play) return match.tanks[seat]
  const keys = play.script.tanks.filter((k) => k.seat === seat && k.t <= play!.t)
  const k = keys[keys.length - 1]
  if (!k) return match.tanks[seat]
  return { ...match.tanks[seat], x: k.x, y: k.y, hp: k.hp, shield: k.shield }
}

function shownScores(): [number, number] {
  if (!match) return [0, 0]
  if (!play) return match.scores
  const keys = play.script.tanks.filter((k) => k.t <= play!.t)
  const k = keys[keys.length - 1]
  return k ? [k.score0, k.score1] : match.scores
}

function doMove(dir: -1 | 1) {
  if (!match || !canAct()) return
  const seat = match.turn
  if (mode === 'online') {
    pending = true
    ws?.send(JSON.stringify({ t: 'move', dir }))
    return
  }
  const pre = visual.slice()
  const res = moveTank(match, seat, dir)
  if (!res.ok) return toast(res.error || 'No')
  sfx.play('whoosh', 'fire', 0.5)
  if (res.script) startPlayback(pre, res.script, () => { visual.set(match!.terrain); dirty++ })
  recoil[seat] = 0
}

function doFire() {
  if (!match || !canAct()) return
  const seat = match.turn
  const w = currentWeapon()
  const a = aim[seat]
  if ((match.charges[seat][w.id] ?? 0) <= 0) return toast('That one is spent.')
  sfx.ensure()
  sfx.play(w.sound.fire, 'fire', w.sound.pitch)
  if (mode === 'online') {
    pending = true
    ws?.send(JSON.stringify({ t: 'fire', weaponId: w.id, angle: a.angle, power: a.power }))
    return
  }
  windHold = match.wind
  const pre = visual.slice()
  try {
    const script = resolveShot(match, seat, { weaponId: w.id, angle: a.angle, power: a.power })
    startPlayback(pre, script, () => finishLocal(), seat)
  } catch (err) {
    toast(err instanceof Error ? err.message : 'The shot refused')
  }
}

function finishLocal() {
  if (!match) return
  visual.set(match.terrain)
  dirty++
  windHold = null
  if (match.phase === 'done') {
    saveLocalResult()
    go('summary')
    return
  }
  if (mode === 'hotseat') curtain = `${match.tanks[match.turn].name}, the ridge is yours`
  built = ''
  paint()
}

function startPlayback(pre: Uint8Array, script: Script, onDone: () => void, seat: Seat = 0) {
  visual = pre
  dirty++
  play = { script, t: 0, scale: 1, op: 0, boom: 0, seat, onDone }
  const first = script.banners[0]
  if (first) banner(first.text)
}

function stepPlay(dt: number) {
  if (!play) return
  const slow = play.script.booms.some((b) => b.slow && Math.abs(b.t - play!.t) < 0.05)
  play.scale = slow ? 0.3 : Math.min(1, play.scale + dt)
  play.t += dt * play.scale
  while (play.op < play.script.ops.length && play.script.ops[play.op].t <= play.t) {
    const op = play.script.ops[play.op++]
    applyOp(visual, op.op, op.a)
    dirty++
  }
  while (play.boom < play.script.booms.length && play.script.booms[play.boom].t <= play.t) {
    const b = play.script.booms[play.boom++]
    renderer.burst(b.impact, b.x, b.y, b.primary, b.r, b.distort)
    const w = WEAPONS.find((x) => x.name === b.weaponName)
    if (screen === 'battle') sfx.play(w?.sound.impact || 'boom', 'impact', w?.sound.pitch || 1)
    if (b.damage > 1) floatAt(b.x, b.y - 12, String(Math.round(b.damage)), 'hit')
    renderer.shakeBy(b.shake)
    recoil[b.owner] = 5
  }
  for (const f of play.script.floats) {
    if (f.t <= play.t && !seenNote.has(f)) {
      seenNote.add(f)
      floatAt(f.x, f.y, f.text, f.tone)
    }
  }
  for (const b of play.script.banners) {
    if (b.t > 0.05 && b.t <= play.t && !seenNote.has(b)) {
      seenNote.add(b)
      const shot = play
      const boom = [...shot.script.booms].reverse().find((hit) => hit.t <= shot.t + 0.05)
      banner(b.text, boom ? { x: boom.x, y: boom.y } : undefined)
    }
  }
  if (play.t >= play.script.duration) {
    const done = play.onDone
    play = null
    done()
  }
}

function summary() {
  if (!match) return go('title')
  const rows = [0, 1].map((seat) => {
    const s = match!.stats[seat as Seat]
    const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0
    return `<tr><td>${esc(match!.tanks[seat as Seat].name)}</td><td>${Math.round(match!.scores[seat as Seat])}</td><td>${s.hits}/${s.shots}</td><td>${acc}%</td><td>${Math.round(s.damage)}</td><td>${s.best ? `${Math.round(s.best)} · ${esc(s.bestWeapon)}` : '—'}</td></tr>`
  }).join('')
  const title = match.winner === 0 || match.winner === 1
    ? `${match.tanks[match.winner].name} holds the gulch`
    : 'The ridge calls it even'
  ui.innerHTML = `<div class="summary panel">
    <div class="kicker">After the noise</div>
    <h2>${esc(title)}</h2>
    <table><thead><tr><th></th><th>Score</th><th>Hits</th><th>Acc</th><th>Damage</th><th>Best shot</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="stack" style="margin-top:12px">${match.log.map((l) => `<div class="hint">${esc(match!.tanks[l.seat].name)} · ${esc(l.weaponName)} · ${l.hit ? l.damage : 'miss'}</div>`).join('')}</div>
    <div class="row" style="margin-top:14px">
      <button class="btn primary" id="again">Rematch</button>
      <button class="btn" id="menu">Menu</button>
    </div>
  </div>`
  document.getElementById('again')!.onclick = () => {
    if (mode === 'online') ws?.send(JSON.stringify({ t: 'rematch' }))
    else {
      match = createMatch({ settings })
      visual = match.terrain.slice()
      dirty++
      curtain = mode === 'hotseat' && match.phase !== 'battle' ? `Hand the gulch to ${match.tanks[0].name}` : ''
      go(match.phase === 'draft' ? 'draft' : 'battle')
    }
  }
  document.getElementById('menu')!.onclick = () => mode === 'online' ? leaveOnline() : go('title')
}

let armoryFilter = ''
let armoryCat = 'all'

function armory() {
  ui.innerHTML = `<div class="armory">
    <div class="pool panel">
      <div class="row">
        <input id="q" type="search" placeholder="Search the crate" value="${esc(armoryFilter)}">
        <button class="btn small" id="back">Back</button>
      </div>
      <div class="checks" id="acats"><button class="chip ${armoryCat === 'all' ? 'on' : ''}" data-c="all">All</button>${CATEGORIES.map((c) => `<button class="chip ${armoryCat === c.id ? 'on' : ''}" data-c="${c.id}">${c.name}</button>`).join('')}</div>
      <div class="grid" id="agrid"></div>
    </div>
    <div class="detail panel" id="detail"><div class="kicker">Armory</div><h2>Three hundred, none borrowed.</h2><p class="sub">Packs and categories can be shut in the match setup. What remains is the draft.</p></div>
  </div>`
  const grid = document.getElementById('agrid')!
  const list = WEAPONS.filter((w) => (armoryCat === 'all' || w.category === armoryCat) && w.name.toLowerCase().includes(armoryFilter.toLowerCase()))
  for (const w of list) {
    const btn = document.createElement('button')
    btn.className = 'cardbtn'
    btn.append(icon(w.id, 36))
    const label = document.createElement('div')
    label.innerHTML = `<b>${esc(w.name)}</b><span>${esc(w.category)}</span>`
    btn.append(label)
    btn.onclick = () => showWeapon(w.id)
    grid.append(btn)
  }
  document.getElementById('q')!.oninput = (e) => { armoryFilter = (e.target as HTMLInputElement).value; built = ''; paint() }
  document.getElementById('acats')!.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    armoryCat = b.dataset.c || 'all'
    built = ''
    paint()
  }
  document.getElementById('back')!.onclick = () => go('title')
}

function showWeapon(id: string) {
  const w = getWeapon(id)
  const pack = PACKS.find((p) => p.id === w.pack)
  const detail = document.getElementById('detail')
  if (!detail) return
  detail.innerHTML = `<canvas id="prev" width="160" height="160"></canvas>
    <div class="kicker">${esc(pack?.name || '')} · ${esc(w.category)}</div>
    <h2>${esc(w.name)}</h2>
    <p>${esc(w.blurb)}</p>
    <p class="hint">Damage ${w.damage} · reach ${w.radius} · gravity ${w.params.gravity} · wind ${w.params.wind}</p>
    <p class="hint">${esc(pack?.motto || '')}</p>`
  const c = document.getElementById('prev') as HTMLCanvasElement
  const g = c.getContext('2d')!
  const tick = () => {
    if (!document.body.contains(c)) return
    g.clearRect(0, 0, 160, 160)
    g.drawImage(icon(id, 160), 0, 0)
    requestAnimationFrame(tick)
  }
  tick()
}

async function stats() {
  const local = Object.values(profiles()).sort((a, b) => b.topScore - a.topScore)
  ui.innerHTML = `<aside class="menu panel">
    <div class="kicker">Records</div>
    <h2>Who the hill remembers</h2>
    <div class="scroll" id="records"></div>
    <div class="row"><button class="btn" id="back">Back</button></div>
  </aside>`
  const box = document.getElementById('records')!
  box.innerHTML = `<div class="kicker">This device</div>` + (local.length ? local.map(profileHtml).join('') : `<p class="hint">No local duels yet.</p>`)
  box.innerHTML += `<div class="kicker" style="margin-top:12px">Online top scores</div><div id="board">Loading…</div>`
  document.getElementById('back')!.onclick = () => go('title')
  try {
    const res = await fetch('/api/leaderboard')
    const data = await res.json()
    const board = document.getElementById('board')
    if (board) board.innerHTML = (data.rows || []).map(profileHtml).join('') || '<p class="hint">No online scores yet.</p>'
  } catch {
    const board = document.getElementById('board')
    if (board) board.textContent = 'The board is quiet.'
  }
}

function profileHtml(p: Profile) {
  const acc = p.shots ? Math.round((p.hits / p.shots) * 100) : 0
  const fav = Object.entries(p.uses).sort((a, b) => b[1] - a[1])[0]
  const favName = fav ? (WEAPONS.find((w) => w.id === fav[0])?.name || fav[0]) : '—'
  return `<div class="cardbtn" style="margin-top:6px"><div><b>${esc(p.name)}</b><span>${p.wins}–${p.losses}${p.draws ? `–${p.draws}` : ''} · top ${p.topScore} · ${acc}% · best ${p.bestShot || 0} ${esc(p.bestWeapon)} · favorite ${esc(favName)}</span></div></div>`
}

function connect() {
  wantNet = true
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  ws = new WebSocket(`${proto}://${location.host}/ws`)
  ws.onopen = () => ws?.send(JSON.stringify({ t: 'join', id: roomId, token: roomToken }))
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data))
    if (msg.t === 'error') {
      pending = false
      return toast(msg.message)
    }
    if (msg.t === 'hello' || msg.t === 'view') accept(msg.view as NetView, msg.t === 'hello')
  }
  ws.onclose = () => {
    if (wantNet) window.setTimeout(connect, 1200)
  }
}

function accept(view: NetView, hello: boolean) {
  pending = false
  if (!match || match.seed !== view.seed || hello) {
    match = createMatch({ seed: view.seed, settings: view.settings, lobby: true })
    visual = match.terrain.slice()
    dirty++
  }
  const apply = () => {
    applyView(view)
    if (view.terrain) {
      visual.set(match!.terrain)
      dirty++
    }
    windHold = null
    syncPhase()
  }
  if (view.script) {
    windHold = match.wind
    const pre = visual.slice()
    const shooter = view.log.length ? view.log[view.log.length - 1].seat : view.turn
    startPlayback(pre, view.script, apply, shooter)
  } else apply()
}

function applyView(view: NetView) {
  if (!match) return
  mySeat = view.yourSeat
  online = true
  mode = 'online'
  match.phase = view.phase
  match.wind = view.wind
  match.turn = view.turn
  match.scores = [view.scores[0], view.scores[1]]
  match.shotsFired = [view.shots[0], view.shots[1]]
  match.rounds = view.rounds
  match.winner = view.winner as Seat | -1
  match.log = view.log
  match.stats = view.stats
  match.effects = view.effects
  match.pool = view.pool
  match.taken = view.taken
  match.loadouts[view.yourSeat] = view.loadout.slice()
  match.charges[view.yourSeat] = { ...view.charges }
  if (view.bothLoadouts) {
    match.loadouts[0] = view.bothLoadouts[0].slice()
    match.loadouts[1] = view.bothLoadouts[1].slice()
  }
  for (const s of [0, 1] as Seat[]) {
    const t = match.tanks[s]
    t.name = view.names[s]
    t.hp = view.hp[s]
    t.shield = view.shield[s]
    t.moves = view.moves[s]
    t.reflect = view.reflect[s]
    t.x = view.x[s]
    t.y = view.y[s]
    t.aim = view.aim[s]
  }
  if (view.terrain) rleDecode(base64ToBytes(view.terrain), match.terrain)
  roomId = view.id
}

function syncPhase() {
  if (!match) return
  const next: Screen = match.phase === 'lobby' ? 'lobby' : match.phase === 'draft' ? 'draft' : match.phase === 'done' ? 'summary' : 'battle'
  if (next !== screen) go(next)
  else { built = ''; paint() }
}

function leaveOnline() {
  wantNet = false
  ws?.close()
  ws = null
  online = false
  match = null
  history.replaceState({}, '', '/')
  go('title')
}

function ensureCine() {
  if (cine && cine.phase !== 'done') return
  cine = createMatch({
    seed: (Date.now() ^ 0xabcdef) >>> 0,
    settings: defaultSettings({ randomDraft: true, weaponsEach: 4, rounds: 4, biome: settings.biome, playerOne: 'Dusk', playerTwo: 'Ember' }),
  })
  if (screen === 'title' || screen === 'armory' || screen === 'stats' || screen === 'setup') {
    visual = cine.terrain.slice()
    dirty++
  }
}

function stepCpuAndCine(dt: number) {
  const showingGame = screen === 'battle' || screen === 'summary' || screen === 'draft' || screen === 'lobby'
  if (!showingGame) {
    ensureCine()
    if (!cine || play) return
    cineTimer -= dt
    if (cineTimer <= 0 && cine.phase === 'battle') {
      cineTimer = 2.4
      const seat = cine.turn
      const intent = cpuIntent(cine, seat)
      if (intent.move && cine.tanks[seat].moves > 0) moveTank(cine, seat, intent.move)
      if (cine.phase === 'battle' && availableWeapons(cine, cine.turn).length) {
        const pre = cine.terrain.slice()
        const script = resolveShot(cine, cine.turn, intent)
        visual = pre
        dirty++
        startPlayback(pre, script, () => {
          if (screen === 'battle' || screen === 'draft' || screen === 'lobby' || screen === 'summary') return
          if (cine) {
            visual = cine.terrain.slice()
            dirty++
          }
        })
      }
    }
    return
  }
  if (mode === 'cpu' && match && match.phase === 'battle' && match.turn === 1 && !play && !curtain) {
    cpuTimer -= dt
    if (cpuTimer <= 0) {
      cpuTimer = 10
      const intent = cpuIntent(match, 1)
      if (intent.move) moveTank(match, 1, intent.move)
      if (match.phase === 'battle' && match.turn === 1) {
        windHold = match.wind
        const pre = visual.slice()
        const script = resolveShot(match, 1, { weaponId: intent.weaponId, angle: intent.angle, power: intent.power })
        sfx.play(getWeapon(intent.weaponId).sound.fire, 'fire', getWeapon(intent.weaponId).sound.pitch)
        startPlayback(pre, script, () => finishLocal(), 1)
      }
    }
  } else cpuTimer = 0.7
}

function sampleBody(b: ScriptBody, t: number) {
  const pts = b.pts
  const n = pts.length / 4
  if (n < 1) return null
  if (t < pts[0] - 0.02) return null
  if (t > pts[(n - 1) * 4] + 0.05) return null
  let lo = 0
  let hi = n - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (pts[mid * 4] <= t) lo = mid
    else hi = mid
  }
  const t0 = pts[lo * 4]
  const t1 = pts[hi * 4] || t0
  const u = t1 === t0 ? 0 : (t - t0) / (t1 - t0)
  return {
    x: pts[lo * 4 + 1] + (pts[hi * 4 + 1] - pts[lo * 4 + 1]) * u,
    y: pts[lo * 4 + 2] + (pts[hi * 4 + 2] - pts[lo * 4 + 2]) * u,
    rot: pts[lo * 4 + 3],
  }
}

function drawFrame(dt: number) {
  renderer.resize()
  const m = (screen === 'battle' || screen === 'summary' || screen === 'draft' || screen === 'lobby') && match ? match : cine
  if (!m) return
  const tanks = [0, 1].map((seat) => {
    const s = (m === match && match ? shownTank(seat as Seat) : m.tanks[seat as Seat])
    const live = play?.script.bodies.find((b) => sampleBody(b, play!.t) && b.atlas >= 0)
    let angle = worldAngle(seat as Seat, m === match ? aim[seat as Seat].angle : 60)
    if (play) {
      const owned = play.script.bodies.find((b) => sampleBody(b, play!.t))
      const p = owned ? sampleBody(owned, play.t) : null
      if (p) angle = -p.rot
    } else if (canAct() && match && m === match && seat === match.turn) {
      angle = worldAngle(match.turn, aim[match.turn].angle)
    }
    recoil[seat] = Math.max(0, recoil[seat] - dt * 18)
    return { x: s.x, y: s.y, facing: seat === 0 ? 1 : -1, angle, hp: s.hp, shield: s.shield, seat: seat as Seat, recoil: recoil[seat] }
  })
  const bodies = play ? play.script.bodies.flatMap((b) => {
    const p = sampleBody(b, play!.t)
    if (!p) return []
    if (Math.random() < 0.85) renderer.trail(b.trail, p.x, p.y, b.primary)
    return [{ atlas: b.atlas, x: p.x, y: p.y, rot: p.rot + play!.t * b.spin, scale: b.scale, glow: b.glow }]
  }) : []
  let preview: { x: number; y: number }[] = []
  if (canAct() && match && match.phase === 'battle') {
    const w = currentWeapon()
    if (!isSelfCast(w)) {
      const prev = previewShot(match, match.turn, aim[match.turn].angle, aim[match.turn].power, w.id)
      preview = prev.path.filter((_, i) => i % 3 === 0)
    }
  }
  const beams: DrawBeam[] = []
  const arcs: DrawArc[] = []
  const wells: Well[] = []
  if (play) {
    for (const b of play.script.beams) {
      if (play.t >= b.t && play.t <= b.t + b.duration) beams.push({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, w: b.w, color: b.primary, life: b.duration })
    }
    for (const a of play.script.arcs) {
      if (play.t >= a.t && play.t <= a.t + a.life) arcs.push({ pts: a.pts, color: a.primary, life: a.life })
    }
    for (const fx of play.script.fx) {
      if (play.t < fx.t || play.t > fx.t + fx.life) continue
      const mode = fx.kind === 'fire' || fx.kind === 'acid' ? 0 : fx.kind === 'portal' ? 1 : fx.kind === 'mine' ? 2 : -1
      if (mode >= 0) wells.push({ x: fx.x, y: fx.y, r: 0.08, amp: 0.012, mode, life: fx.life - (play.t - fx.t) })
    }
  }
  if (tanks.length === 2) frameCamera(tanks, bodies[bodies.length - 1])
  renderer.draw({
    grid: visual,
    dirty,
    tanks,
    bodies,
    preview,
    beams,
    arcs,
    biome: m.biome,
    flash: 0,
    wells,
    quality: settings.visuals,
    aim: canAct(),
  })
  if (screen === 'battle') updateHud()
  sfx.setWind((windHold ?? m.wind) || 0)
}

window.addEventListener('keydown', (e) => {
  if (!match || screen !== 'battle') return
  const seat = activeAim()
  if (e.key === 'ArrowLeft') aim[seat].angle = Math.max(0, aim[seat].angle - 1)
  else if (e.key === 'ArrowRight') aim[seat].angle = Math.min(180, aim[seat].angle + 1)
  else if (e.key === 'ArrowUp') aim[seat].power = Math.min(100, aim[seat].power + 1)
  else if (e.key === 'ArrowDown') aim[seat].power = Math.max(1, aim[seat].power - 1)
  else if (e.key === 'a' || e.key === 'A') doMove(match.turn === 1 ? 1 : -1)
  else if (e.key === 'd' || e.key === 'D') doMove(match.turn === 1 ? -1 : 1)
  else if (e.key === 'q' || e.key === 'Q') aim[seat].index = Math.max(0, aim[seat].index - 1)
  else if (e.key === 'e' || e.key === 'E') aim[seat].index++
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doFire() }
  else if (e.key === 'm' || e.key === 'M') sfx.muted = !sfx.muted
  else return
  if (e.key === 'q' || e.key === 'e' || e.key === 'Q' || e.key === 'E') buildWeaponStrip()
  updateHud()
})

const fingers = new Map<number, { x: number; y: number }>()
let aimDrag: { id: number; x: number; y: number; moved: boolean } | null = null
let pinch: { dist: number; cx: number; cy: number } | null = null

function aimFromDrag(x0: number, y0: number, x1: number, y1: number) {
  if (!match || !canAct()) return
  const seat = activeAim()
  const rect = canvas.getBoundingClientRect()
  const a = renderer.screenToWorld(x0 - rect.left, y0 - rect.top)
  const b = renderer.screenToWorld(x1 - rect.left, y1 - rect.top)
  const dx = b.x - a.x
  const dy = a.y - b.y
  let elev = Math.atan2(dy, dx) * 180 / Math.PI
  if (seat === 1) elev = 180 - elev
  if (Number.isFinite(elev)) aim[seat].angle = Math.max(0, Math.min(180, elev))
  const len = Math.hypot(x1 - x0, y1 - y0)
  aim[seat].power = Math.max(1, Math.min(100, len * 0.45))
  updateHud()
}

function resetView() {
  renderer.userZoom = 1
  renderer.userPanX = 0
  renderer.userPanY = 0
}

/**
 * Shift the fit frame just enough to catch a shell that leaves it, without
 * zooming in. Both guns stay fully on screen; a very high arc may zoom out.
 */
function includeShell(
  shell: { x: number; y: number },
  tanks: { x: number; y: number; facing?: number; angle?: number }[],
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number,
  margin: number,
  band: { top: number; bottom: number },
) {
  const sx = (wx: number, cx: number, z: number) => (wx - cx) * z + viewW / 2
  const sy = (wy: number, cy: number, z: number) => (wy - cy) * z + viewH / 2
  const holdTanks = () => {
    for (const t of tanks) {
      const box = tankExtentX(t)
      const leftPx = sx(box.left, camX, zoom)
      const rightPx = sx(box.right, camX, zoom)
      if (leftPx < margin) camX -= (margin - leftPx) / zoom
      if (rightPx > viewW - margin) camX += (rightPx - (viewW - margin)) / zoom
      const topPx = sy(t.y - 46, camY, zoom)
      const botPx = sy(t.y + 22, camY, zoom)
      if (botPx > band.bottom - 4) camY += (botPx - (band.bottom - 4)) / zoom
      if (topPx < band.top + 2) camY -= (band.top + 2 - topPx) / zoom
    }
  }
  let shellY = sy(shell.y, camY, zoom)
  let shellX = sx(shell.x, camX, zoom)
  const topLim = band.top + 8
  const botLim = band.bottom - 8
  if (shellY < topLim) camY -= (topLim - shellY) / zoom
  else if (shellY > botLim) camY += (shellY - botLim) / zoom
  if (shellX < margin) camX -= (margin - shellX) / zoom
  else if (shellX > viewW - margin) camX += (shellX - (viewW - margin)) / zoom
  holdTanks()
  shellY = sy(shell.y, camY, zoom)
  if (shellY < topLim || shellY > botLim) {
    const topWorld = Math.min(shell.y, ...tanks.map((t) => t.y - 46))
    const botWorld = Math.max(shell.y, ...tanks.map((t) => t.y + 22))
    const span = Math.max(120, botWorld - topWorld)
    const z2 = Math.min(zoom, (band.bottom - band.top - 16) / span)
    if (z2 < zoom - 0.001) {
      zoom = Math.max(0.2, z2)
      const mid = (topWorld + botWorld) / 2
      const midScreen = (band.top + band.bottom) / 2
      camY = mid - (midScreen - viewH / 2) / zoom
      holdTanks()
    }
  }
  return { camX, camY, zoom }
}

/**
 * Portrait fit keeps both guns fully on screen. A pinch zooms in.
 * A shell in the air stays at the Fit zoom and only pans for a high arc.
 */
function framePortrait(
  tanks: { x: number; y: number; facing?: number; angle?: number; seat?: number }[],
  follow: { x: number; y: number } | undefined,
  viewW: number,
  viewH: number,
) {
  const dpr = viewW / Math.max(1, renderer.canvas.clientWidth || 1)
  const margin = 24 * dpr
  const band = playBand()
  const playH = Math.max(80, band.bottom - band.top)
  const exts = tanks.map(tankExtentX)
  const vLeft = Math.min(...exts.map((e) => e.left))
  const vRight = Math.max(...exts.map((e) => e.right))
  const crest = Math.min(...tanks.map((t) => t.y))
  const ground = Math.max(...tanks.map((t) => t.y))
  const fitZoom = (viewW - margin * 2) / Math.max(160, vRight - vLeft)
  renderer.userZoom = Math.max(1, Math.min(2.8, renderer.userZoom))
  const pinched = !follow && renderer.userZoom > 1.02
  let zoom = pinched ? Math.min(fitZoom * renderer.userZoom, viewW / 150) : fitZoom

  const screenY = (worldY: number, camY: number, z = zoom) => (worldY - camY) * z + viewH / 2
  let camX: number
  let camY: number
  if (!pinched) {
    camX = (vLeft + vRight) / 2
    const target = band.top + playH * 0.36
    camY = crest - (target - viewH / 2) / zoom
    const topOfGun = screenY(crest - 46, camY)
    if (topOfGun < band.top) camY -= (band.top - topOfGun) / zoom
    if (!follow) {
      renderer.userPanX = 0
      renderer.userPanY = 0
    }
  } else {
    const anchor = tanks.find((t) => t.seat === (match?.turn ?? 0)) ?? tanks[0]
    const ax = anchor.x
    const ay = anchor.y - 24
    camX = ax + renderer.userPanX
    camY = ay + renderer.userPanY
    const box = tankExtentX(anchor)
    const minCam = box.right - (viewW / 2 - margin) / zoom
    const maxCam = box.left - (margin - viewW / 2) / zoom
    if (minCam <= maxCam) camX = Math.max(minCam, Math.min(maxCam, camX))
    let sy = screenY(anchor.y, camY)
    if (sy > band.bottom - 16) {
      camY += (sy - (band.bottom - 16)) / zoom
      sy = screenY(anchor.y, camY)
    }
    if (sy < band.top + 28) camY -= (band.top + 28 - sy) / zoom
    renderer.userPanX = camX - ax
    renderer.userPanY = camY - ay
  }
  if (follow) {
    const framed = includeShell(follow, tanks, camX, camY, zoom, viewW, viewH, margin, band)
    camX = framed.camX
    camY = framed.camY
    zoom = framed.zoom
  }
  renderer.target.x = camX
  renderer.target.y = camY
  renderer.target.z = zoom
}

/** Pixels of the canvas that are not covered by the battle HUD. */
function playBand() {
  const viewH = renderer.canvas.height
  const dpr = renderer.canvas.width / Math.max(1, renderer.canvas.clientWidth || 1)
  if (screen !== 'battle' || curtain) return { top: 28 * dpr, bottom: viewH - 28 * dpr }
  const portrait = renderer.canvas.clientHeight > renderer.canvas.clientWidth * 1.15
  const card = document.querySelector('.hud .card')
  const sliders = document.querySelector('.hud .sliders')
  if (portrait && card && sliders && screen === 'battle' && !curtain) {
    const belowCard = card.getBoundingClientRect().bottom + 6
    const aboveSliders = Math.min(
      sliders.getBoundingClientRect().top,
      document.querySelector('.hud .firebox')?.getBoundingClientRect().top ?? sliders.getBoundingClientRect().top,
    ) - 6
    if (aboveSliders > belowCard + 48) {
      return { top: belowCard * dpr, bottom: viewH - (window.innerHeight - aboveSliders) * dpr }
    }
  }
  const topEl = document.querySelector('.hud .top')
  const botEl = document.querySelector('.hud .bottom')
  const top = topEl ? (topEl.getBoundingClientRect().bottom + 8) * dpr : 56 * dpr
  const bot = botEl ? viewH - (window.innerHeight - botEl.getBoundingClientRect().top + 8) * dpr : viewH - 120 * dpr
  const playTop = Math.max(0, Math.min(top, viewH * 0.38))
  const playBot = Math.max(playTop + viewH * 0.24, Math.min(bot, viewH))
  return { top: playTop, bottom: playBot }
}

/** Hull rear and barrel tip, in world units, so the fit frame includes the whole gun. */
function tankExtentX(t: { x: number; facing?: number; angle?: number }) {
  const face = (t.facing ?? 1) < 0 ? -1 : 1
  const along = Math.cos(t.angle ?? 0)
  const tip = t.x + face * 12 + along * 40
  const rear = t.x - face * 38
  return { left: Math.min(tip, rear) - 14, right: Math.max(tip, rear) + 14 }
}

function frameCamera(tanks: { x: number; y: number; facing?: number; angle?: number; seat?: number }[], follow?: { x: number; y: number }) {
  const viewW = renderer.canvas.width
  const viewH = renderer.canvas.height
  const portrait = viewH > viewW * 1.15 && screen === 'battle' && !curtain
  if (portrait) {
    framePortrait(tanks, follow, viewW, viewH)
    return
  }
  const band = playBand()
  const playH = Math.max(48, band.bottom - band.top)
  const xs = tanks.map((t) => t.x)
  const ys = tanks.map((t) => t.y)
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const crest = Math.min(...ys)
  const ground = Math.max(...ys)
  const spanX = Math.max(320, right - left + 150)
  const spanY = Math.max(140, ground - crest + 110)
  const fitZoom = Math.min(viewW / spanX, playH / spanY)
  const tankCap = viewW / Math.max(220, right - left + 140)
  renderer.userZoom = Math.max(1, Math.min(2.15, renderer.userZoom))
  let zoom = Math.min(fitZoom * (follow ? 1 : renderer.userZoom), tankCap)

  const baseX = (left + right) / 2
  let camX = baseX + (follow ? 0 : renderer.userPanX)
  const visW = viewW / zoom
  const skirt = 140
  if (visW >= SIM_W) camX = SIM_W / 2
  else camX = Math.max(visW / 2 - skirt, Math.min(SIM_W - visW / 2 + skirt, camX))
  const edge = 36
  const minCam = right - (viewW / 2 - edge) / zoom
  const maxCam = left - (edge - viewW / 2) / zoom
  if (minCam <= maxCam) camX = Math.max(minCam, Math.min(maxCam, camX))
  else camX = baseX

  const contentBottom = ground + 36
  const restY = (band.bottom - 12 - viewH / 2) / zoom
  let camY = contentBottom - restY + (follow ? 0 : renderer.userPanY)
  const screenY = (worldY: number) => (worldY - camY) * zoom + viewH / 2
  let groundScreen = screenY(ground)
  if (groundScreen > band.bottom - 8) {
    camY += (groundScreen - (band.bottom - 8)) / zoom
    groundScreen = screenY(ground)
  }
  const low = band.top + playH * 0.42
  if (groundScreen < low) {
    camY -= (low - groundScreen) / zoom
    groundScreen = screenY(ground)
  }
  const topScreen = screenY(crest - 52)
  if (topScreen < band.top) {
    const drop = band.top - topScreen
    if (groundScreen + drop <= band.bottom - 8) camY -= drop / zoom
  }

  if (!follow) {
    renderer.userPanX = camX - baseX
    renderer.userPanY = camY - (contentBottom - restY)
  }
  if (follow) {
    const dpr = viewW / Math.max(1, renderer.canvas.clientWidth || 1)
    const framed = includeShell(follow, tanks, camX, camY, zoom, viewW, viewH, 24 * dpr, band)
    camX = framed.camX
    camY = framed.camY
    zoom = framed.zoom
  }
  renderer.target.x = camX
  renderer.target.y = camY
  renderer.target.z = zoom
}

canvas.addEventListener('pointerdown', (e) => {
  if ((e.target as HTMLElement).closest?.('#ui')) return
  canvas.setPointerCapture?.(e.pointerId)
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  pointer = { x: e.clientX, y: e.clientY, down: true }
  if (fingers.size >= 2) {
    aimDrag = null
    const pts = [...fingers.values()]
    pinch = {
      dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
      cx: (pts[0].x + pts[1].x) / 2,
      cy: (pts[0].y + pts[1].y) / 2,
    }
    return
  }
  if (canAct()) aimDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
})
window.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (fingers.size >= 2 && pinch) {
    const pts = [...fingers.values()]
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1
    const cx = (pts[0].x + pts[1].x) / 2
    const cy = (pts[0].y + pts[1].y) / 2
    const rect = canvas.getBoundingClientRect()
    const before = renderer.screenToWorld(pinch.cx - rect.left, pinch.cy - rect.top)
    renderer.userZoom = Math.max(1, Math.min(2.8, renderer.userZoom * (dist / pinch.dist)))
    const after = renderer.screenToWorld(cx - rect.left, cy - rect.top)
    renderer.userPanX += before.x - after.x
    renderer.userPanY += before.y - after.y
    pinch = { dist, cx, cy }
    aimDrag = null
    return
  }
  if (aimDrag && aimDrag.id === e.pointerId) {
    if (Math.hypot(e.clientX - aimDrag.x, e.clientY - aimDrag.y) > 12) aimDrag.moved = true
    if (aimDrag.moved) aimFromDrag(aimDrag.x, aimDrag.y, e.clientX, e.clientY)
  }
})
let lastTap = 0
window.addEventListener('pointerup', (e) => {
  const drag = aimDrag && aimDrag.id === e.pointerId ? aimDrag : null
  fingers.delete(e.pointerId)
  if (fingers.size < 2) pinch = null
  if (drag) {
    aimDrag = null
    pointer = null
    const interactive = (e.target as HTMLElement).closest?.('button, input, a, label')
    if (drag.moved && !interactive && fingers.size === 0) doFire()
    else if (!drag.moved && !interactive && screen === 'battle') {
      const now = performance.now()
      if (now - lastTap < 320) {
        resetView()
        lastTap = 0
      } else lastTap = now
    }
    return
  }
  pointer = null
})
window.addEventListener('pointercancel', (e) => {
  fingers.delete(e.pointerId)
  if (aimDrag?.id === e.pointerId) aimDrag = null
  if (fingers.size < 2) pinch = null
  pointer = null
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('wheel', (e) => {
  if (!canAct() || !match) return
  e.preventDefault()
  const seat = activeAim()
  aim[seat].power = Math.max(1, Math.min(100, aim[seat].power + Math.sign(e.deltaY) * -2))
  updateHud()
}, { passive: false })

const params = new URLSearchParams(location.search)
const mid = params.get('m')
if (mid) {
  roomId = mid
  const tok = sessionStorage.getItem('vg:' + mid)
  if (tok) {
    roomToken = tok
    online = true
    mode = 'online'
    connect()
  } else {
    ui.innerHTML = `<aside class="menu panel"><div class="kicker">You were invited</div><h2>Take the other gun</h2>
      <label class="field">Your name<input id="jn" type="text" maxlength="18" value="Bo"></label>
      <button class="btn primary" id="join">Join</button></aside>`
    document.getElementById('join')!.onclick = async () => {
      const name = (document.getElementById('jn') as HTMLInputElement).value || 'Bo'
      const res = await fetch(`/api/matches/${mid}/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) })
      const data = await res.json()
      if (!res.ok) return toast(data.error || 'Could not join')
      roomToken = data.token
      sessionStorage.setItem('vg:' + mid, roomToken)
      online = true
      mode = 'online'
      connect()
    }
  }
} else paint()

let last = performance.now()
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (play) stepPlay(dt)
  else stepCpuAndCine(dt)
  renderer.update(dt)
  drawFrame(dt)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

void chargesLeft
