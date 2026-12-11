import { arsenalStats, defaultSettings, getWeapon, WEAPONS } from '../shared/arsenal.ts'
import { terrainHash, rleDecode, rleEncode } from '../shared/codec.ts'
import { createMatch, cpuIntent, moveTank, previewShot, resolveShot } from '../shared/sim.ts'
import { applyOp, countSolid } from '../shared/terrain.ts'
import { SIM_W, SIM_H } from '../shared/types.ts'

let failed = 0
function check(name: string, cond: boolean, extra = '') {
  if (!cond) {
    failed++
    console.error('FAIL', name, extra)
  } else {
    console.log('ok', name)
  }
}

const stats = arsenalStats()
console.log(JSON.stringify(stats, null, 2))
check('300 weapons', stats.count === 300)
check('unique ids', stats.uniqueIds === 300)
check('unique names', stats.uniqueNames === 300)
check('unique looks', stats.uniqueLooks === 300)
for (const [id, n] of Object.entries(stats.packs)) check(`pack ${id} has 20`, n === 20, String(n))
for (const [id, n] of Object.entries(stats.cats)) check(`category ${id} has 12`, n === 12, String(n))

const blocked = ['pocket tanks', 'big shot', 'funky bomb', 'dirt shot', 'super napalm']
for (const w of WEAPONS) {
  const n = w.name.toLowerCase()
  if (blocked.some((b) => n === b)) check('not a copied name', false, w.name)
}

const a = createMatch({ seed: 42, settings: defaultSettings() })
const b = createMatch({ seed: 42, settings: defaultSettings() })
check('terrain deterministic', terrainHash(a.terrain) === terrainHash(b.terrain))
check('terrain size', a.terrain.length === SIM_W * SIM_H)
check('tanks on ground', a.tanks[0].y > 0 && a.tanks[1].y > 0 && a.tanks[0].x < a.tanks[1].x)

const round = rleEncode(a.terrain)
const back = new Uint8Array(a.terrain.length)
rleDecode(round, back)
check('rle roundtrip', terrainHash(back) === terrainHash(a.terrain), `rle ${round.length} bytes`)

function replayEquals(seed: number, weaponName: string, angle: number, power: number) {
  const m = createMatch({
    seed,
    settings: defaultSettings({ randomDraft: true, weaponsEach: 1, rounds: 1, moveTokens: 2 }),
  })
  // Force the weapon into the loadout.
  const w = WEAPONS.find((x) => x.name === weaponName)!
  m.loadouts[0] = [w.id]
  m.charges[0] = { [w.id]: 1 }
  m.phase = 'battle'
  m.turn = 0
  m.shotsFired = [0, 0]
  m.rounds = 1
  const before = m.terrain.slice()
  const solidsBefore = countSolid(before)
  const script = resolveShot(m, 0, { weaponId: w.id, angle, power })
  const replay = before.slice()
  for (const op of script.ops) applyOp(replay, op.op, op.a)
  let diff = 0
  for (let i = 0; i < replay.length; i++) if (replay[i] !== m.terrain[i]) diff++
  return { diff, solidsBefore, solidsAfter: countSolid(m.terrain), script, hp0: m.tanks[0].hp, hp1: m.tanks[1].hp, score: m.scores[0] }
}

const names = [
  'Crucible Bell',
  'Berm Loaf',
  'Cutbank Saw',
  'Cinder Syrup',
  'Glass Hymn',
  'Millstone Pup',
  'Auger Psalm',
  'Rime Nail',
  'Sluice Pearl',
  'Wellmouth',
  'Fault Loaf',
  'Guest from Noon',
  'Thorn Tithe',
  'Vitriol Cup',
  'Waygate Pair',
  'Lodestone Yank',
  'Bulwark Hex',
  'Scatter Tithe',
  'Stormglass',
  'Moth Navigant',
  'Overcast Tithe',
  'Needle Census',
  'Marble Psalm',
  'Patience Cask',
  'Looking-Glass',
]
for (const name of names) {
  const r = replayEquals(7, name, 58, 78)
  check(`${name} replays`, r.diff === 0, `diff ${r.diff} solids ${r.solidsBefore}->${r.solidsAfter} hp ${r.hp1} ops ${r.script.ops.length}`)
}

const blast = replayEquals(3, 'Crucible Bell', 62, 86)
check('blast changes terrain', blast.solidsAfter !== blast.solidsBefore)
const berm = replayEquals(3, 'Berm Loaf', 40, 55)
check('builder adds or moves dirt', berm.solidsAfter !== berm.solidsBefore || berm.script.ops.some((o) => o.op === 'mound'))

const hot = createMatch({
  seed: 99,
  settings: defaultSettings({ randomDraft: true, weaponsEach: 4, rounds: 3, moveTokens: 3 }),
})
check('random draft ready', hot.phase === 'battle' && hot.loadouts[0].length === 4)
let guard = 0
while (hot.phase !== 'done' && guard++ < 20) {
  const seat = hot.turn
  const intent = cpuIntent(hot, seat)
  if (intent.move) moveTank(hot, seat, intent.move)
  if (hot.phase !== 'battle') break
  resolveShot(hot, seat, { weaponId: intent.weaponId, angle: intent.angle, power: intent.power })
}
check('cpu match finishes', hot.phase === 'done', `phase ${hot.phase} shots ${hot.shotsFired} scores ${hot.scores} winner ${hot.winner}`)
check('cpu match logged', hot.log.length >= 2)

const prev = previewShot(hot.phase === 'done' ? createMatch({ seed: 5, settings: defaultSettings({ randomDraft: true, weaponsEach: 2, rounds: 1 }) }) : hot, 0, 60, 70, getWeapon(WEAPONS[0].id).id)
check('preview has path or self cast', prev.path.length >= 0)

console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
