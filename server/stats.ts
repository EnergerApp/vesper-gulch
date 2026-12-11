import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

export interface Profile {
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

export interface StatDelta {
  name: string
  win: boolean
  loss: boolean
  draw: boolean
  shots: number
  hits: number
  damage: number
  score: number
  bestShot: number
  bestWeapon: string
  uses: Record<string, number>
}

const file = path.join(process.cwd(), 'data', 'profiles.json')
let chain: Promise<void> = Promise.resolve()

async function load(): Promise<Record<string, Profile>> {
  try {
    const raw = await readFile(file, 'utf8')
    return JSON.parse(raw) as Record<string, Profile>
  } catch {
    return {}
  }
}

async function save(data: Record<string, Profile>) {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  await writeFile(tmp, JSON.stringify(data))
  await rename(tmp, file)
}

function keyOf(name: string) {
  return name.trim().toLowerCase().slice(0, 18)
}

export function blank(name: string): Profile {
  return {
    name: name.trim().slice(0, 18) || 'Gunner',
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    shots: 0,
    hits: 0,
    damage: 0,
    topScore: 0,
    bestShot: 0,
    bestWeapon: '',
    uses: {},
  }
}

export function record(delta: StatDelta): Promise<Profile> {
  const key = keyOf(delta.name)
  let result = blank(delta.name)
  chain = chain.then(async () => {
    const all = await load()
    const p = all[key] ?? blank(delta.name)
    p.name = delta.name.trim().slice(0, 18) || p.name
    p.games++
    if (delta.win) p.wins++
    else if (delta.loss) p.losses++
    else if (delta.draw) p.draws++
    p.shots += delta.shots
    p.hits += delta.hits
    p.damage += delta.damage
    if (delta.score > p.topScore) p.topScore = delta.score
    if (delta.bestShot > p.bestShot) {
      p.bestShot = delta.bestShot
      p.bestWeapon = delta.bestWeapon
    }
    for (const [id, n] of Object.entries(delta.uses)) p.uses[id] = (p.uses[id] ?? 0) + n
    all[key] = p
    await save(all)
    result = p
  })
  return chain.then(() => result)
}

export async function leaderboard(limit = 20): Promise<Profile[]> {
  const all = await load()
  return Object.values(all)
    .sort((a, b) => b.topScore - a.topScore || b.wins - a.wins)
    .slice(0, limit)
}

export async function profileOf(name: string): Promise<Profile | null> {
  const all = await load()
  return all[keyOf(name)] ?? null
}

export function favorite(p: Profile): string {
  let best = ''
  let n = 0
  for (const [id, c] of Object.entries(p.uses)) {
    if (c > n) {
      n = c
      best = id
    }
  }
  return best
}
