import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, type WebSocket } from 'ws'
import { createMatch, moveTank, pickWeapon, resolveShot, startFromLobby, chargesLeft } from '../shared/sim.ts'
import { bytesToBase64, rleEncode } from '../shared/codec.ts'
import type { Match, NetView, Script, Seat, Settings } from '../shared/types.ts'
import { favorite, leaderboard, profileOf, record } from './stats.ts'

const PORT = Number(process.env.PORT || 8787)
const HOST = '0.0.0.0'
const ROOT = path.dirname(fileURLToPath(import.meta.url))
const CLIENT = path.join(ROOT, 'client')
const PROD = process.env.NODE_ENV === 'production'
const DATA_DIR = path.join(process.cwd(), 'data')

fs.mkdirSync(DATA_DIR, { recursive: true })

function header(req: http.IncomingMessage, name: string): string {
  const value = req.headers[name]
  const raw = Array.isArray(value) ? value[0] : value
  return (raw || '').split(',')[0].trim()
}

/** Public origin of this request, including Render's HTTPS proxy headers. */
function requestOrigin(req: http.IncomingMessage): string {
  const proto = header(req, 'x-forwarded-proto') || 'http'
  const host = header(req, 'x-forwarded-host') || header(req, 'host')
  return `${proto}://${host}`
}

interface SeatConn {
  token: string
  name: string
  ws: WebSocket | null
}

interface Room {
  id: string
  match: Match
  seats: [SeatConn, SeatConn]
  recorded: boolean
  created: number
}

const rooms = new Map<string, Room>()

function code(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)]
  return s
}

function token(): string {
  return [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function readJson(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(c as Buffer))
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  const data = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
  })
  res.end(data)
}

function terrainOf(match: Match): string {
  return bytesToBase64(rleEncode(match.terrain))
}

export function viewFor(room: Room, seat: Seat, script?: Script, withTerrain = false): NetView {
  const m = room.match
  const other: Seat = seat === 0 ? 1 : 0
  const reveal = m.phase === 'done'
  return {
    id: room.id,
    seed: m.seed,
    phase: m.phase,
    biome: m.biome,
    settings: m.settings,
    yourSeat: seat,
    names: [m.tanks[0].name, m.tanks[1].name],
    wind: m.wind,
    turn: m.turn,
    scores: [...m.scores],
    shots: [...m.shotsFired],
    rounds: m.rounds,
    hp: [m.tanks[0].hp, m.tanks[1].hp],
    shield: [m.tanks[0].shield, m.tanks[1].shield],
    moves: [m.tanks[0].moves, m.tanks[1].moves],
    reflect: [m.tanks[0].reflect, m.tanks[1].reflect],
    x: [m.tanks[0].x, m.tanks[1].x],
    y: [m.tanks[0].y, m.tanks[1].y],
    aim: [m.tanks[0].aim, m.tanks[1].aim],
    loadout: reveal ? [...m.loadouts[seat]] : [...m.loadouts[seat]],
    charges: { ...m.charges[seat] },
    enemyLeft: chargesLeft(m, other),
    pool: m.phase === 'draft' ? [...m.pool] : [],
    taken: m.phase === 'draft' ? m.taken.map((t) => ({ ...t })) : [],
    effects: m.effects.map((e) => ({ ...e })),
    winner: m.winner,
    log: m.log.map((l) => ({ ...l })),
    stats: [
      { ...m.stats[0], uses: { ...m.stats[0].uses } },
      { ...m.stats[1], uses: { ...m.stats[1].uses } },
    ],
    terrain: withTerrain ? terrainOf(m) : undefined,
    script,
    bothLoadouts: reveal ? [m.loadouts[0].slice(), m.loadouts[1].slice()] : undefined,
    guest: room.seats[1].name || undefined,
  }
}

function push(room: Room, script?: Script, withTerrain = false) {
  for (const seat of [0, 1] as Seat[]) {
    const ws = room.seats[seat].ws
    if (!ws || ws.readyState !== 1) continue
    ws.send(JSON.stringify({ t: 'view', view: viewFor(room, seat, script, withTerrain) }))
  }
  if (room.match.phase === 'done') void remember(room)
}

async function remember(room: Room) {
  if (room.recorded) return
  room.recorded = true
  const m = room.match
  for (const seat of [0, 1] as Seat[]) {
    const name = m.tanks[seat].name
    if (!name) continue
    await record({
      name,
      win: m.winner === seat,
      loss: m.winner === (seat === 0 ? 1 : 0),
      draw: m.winner < 0,
      shots: m.stats[seat].shots,
      hits: m.stats[seat].hits,
      damage: Math.round(m.stats[seat].damage),
      score: Math.round(m.scores[seat]),
      bestShot: Math.round(m.stats[seat].best),
      bestWeapon: m.stats[seat].bestWeapon,
      uses: m.stats[seat].uses,
    })
  }
}

function seatByToken(room: Room, tok: string): Seat | -1 {
  if (room.seats[0].token === tok) return 0
  if (room.seats[1].token === tok) return 1
  return -1
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`)
  try {
    if (req.method === 'POST' && url.pathname === '/api/matches') {
      const body = (await readJson(req)) as { name?: string; settings?: Settings }
      const settings = body.settings
      if (!settings) return send(res, 400, { error: 'settings required' })
      settings.playerOne = (body.name || settings.playerOne || 'Ada').slice(0, 18)
      const id = code()
      const match = createMatch({ settings, lobby: true })
      match.tanks[0].name = settings.playerOne
      const room: Room = {
        id,
        match,
        recorded: false,
        created: Date.now(),
        seats: [
          { token: token(), name: settings.playerOne, ws: null },
          { token: '', name: '', ws: null },
        ],
      }
      rooms.set(id, room)
      return send(res, 200, {
        id,
        token: room.seats[0].token,
        seat: 0,
        url: `${requestOrigin(req)}/?m=${id}`,
      })
    }
    if (req.method === 'POST' && url.pathname.startsWith('/api/matches/') && url.pathname.endsWith('/join')) {
      const id = url.pathname.split('/')[3]
      const room = rooms.get(id)
      if (!room) return send(res, 404, { error: 'No such gulch.' })
      if (room.seats[1].token) return send(res, 409, { error: 'Someone already took the other gun.' })
      const body = (await readJson(req)) as { name?: string }
      const name = (body.name || 'Bo').trim().slice(0, 18) || 'Bo'
      room.seats[1] = { token: token(), name, ws: null }
      room.match.tanks[1].name = name
      room.match.settings.playerTwo = name
      push(room, undefined, false)
      return send(res, 200, { id, token: room.seats[1].token, seat: 1 })
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/matches/')) {
      const id = url.pathname.split('/')[3]
      const room = rooms.get(id)
      if (!room) return send(res, 404, { error: 'No such gulch.' })
      return send(res, 200, {
        id,
        phase: room.match.phase,
        host: room.seats[0].name,
        guest: room.seats[1].name,
        open: !room.seats[1].token,
      })
    }
    if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
      return send(res, 200, { rows: await leaderboard(20) })
    }
    if (req.method === 'GET' && url.pathname === '/api/stats') {
      const name = url.searchParams.get('name') || ''
      const row = await profileOf(name)
      return send(res, 200, { profile: row, favorite: row ? favorite(row) : '' })
    }
    if (req.method === 'GET' && (url.pathname === '/healthz' || url.pathname === '/api/health')) {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
      res.end('ok')
      return
    }
  } catch (err) {
    console.error(err)
    return send(res, 500, { error: 'server error' })
  }

  if (!PROD) {
    res.writeHead(404)
    res.end('api only — the client is served by vite in dev')
    return
  }
  serveStatic(req, res)
})

function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost')
  let rel = decodeURIComponent(url.pathname)
  if (rel === '/') rel = '/index.html'
  const file = path.normalize(path.join(CLIENT, rel))
  if (!file.startsWith(CLIENT)) {
    res.writeHead(403)
    res.end('no')
    return
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      const index = path.join(CLIENT, 'index.html')
      fs.readFile(index, (err2, html) => {
        if (err2) {
          res.writeHead(404)
          res.end('missing')
          return
        }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        res.end(html)
      })
      return
    }
    res.writeHead(200, { 'content-type': mime(file) })
    res.end(data)
  })
}

function mime(file: string) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8'
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8'
  if (file.endsWith('.css')) return 'text/css; charset=utf-8'
  if (file.endsWith('.svg')) return 'image/svg+xml'
  if (file.endsWith('.json')) return 'application/json'
  if (file.endsWith('.woff')) return 'font/woff'
  if (file.endsWith('.woff2')) return 'font/woff2'
  return 'application/octet-stream'
}

const wss = new WebSocketServer({ server, path: '/ws' })

// Keep sockets alive through Render's proxy, which closes quiet upgrades.
const keepalive = setInterval(() => {
  for (const client of wss.clients) {
    if (client.readyState === 1) client.ping()
  }
}, 25_000)
keepalive.unref?.()

wss.on('connection', (ws) => {
  let bound: { room: Room; seat: Seat } | null = null
  ws.on('message', (raw) => {
    let msg: Record<string, unknown>
    try {
      msg = JSON.parse(String(raw))
    } catch {
      return
    }
    const kind = String(msg.t || '')
    if (kind === 'join') {
      const room = rooms.get(String(msg.id || ''))
      if (!room) return ws.send(JSON.stringify({ t: 'error', message: 'That link has gone cold.' }))
      const seat = seatByToken(room, String(msg.token || ''))
      if (seat !== 0 && seat !== 1) return ws.send(JSON.stringify({ t: 'error', message: 'This seat does not know you.' }))
      room.seats[seat].ws = ws
      bound = { room, seat }
      ws.send(JSON.stringify({ t: 'hello', seat, view: viewFor(room, seat, undefined, true) }))
      push(room, undefined, false)
      return
    }
    if (!bound) return
    const { room, seat } = bound
    try {
      if (kind === 'start') {
        if (seat !== 0) return ws.send(JSON.stringify({ t: 'error', message: 'The host opens the ridge.' }))
        if (!room.seats[1].token) return ws.send(JSON.stringify({ t: 'error', message: 'Wait for the other gun.' }))
        startFromLobby(room.match)
        push(room, undefined, true)
      } else if (kind === 'pick') {
        const res = pickWeapon(room.match, seat, String(msg.weaponId || ''))
        if (!res.ok) return ws.send(JSON.stringify({ t: 'error', message: res.error }))
        push(room, undefined, room.match.phase === 'battle')
      } else if (kind === 'move') {
        const dir = Number(msg.dir) < 0 ? -1 : 1
        const res = moveTank(room.match, seat, dir)
        if (!res.ok) return ws.send(JSON.stringify({ t: 'error', message: res.error }))
        push(room, res.script, !!res.script)
      } else if (kind === 'fire') {
        const script = resolveShot(room.match, seat, {
          weaponId: String(msg.weaponId || ''),
          angle: Number(msg.angle),
          power: Number(msg.power),
        })
        push(room, script, true)
      } else if (kind === 'rematch') {
        if (seat !== 0) return
        const settings = room.match.settings
        const names: [string, string] = [room.match.tanks[0].name, room.match.tanks[1].name]
        room.match = createMatch({ settings, lobby: false })
        room.match.tanks[0].name = names[0]
        room.match.tanks[1].name = names[1]
        room.recorded = false
        if (room.match.phase === 'lobby') startFromLobby(room.match)
        push(room, undefined, true)
      }
    } catch (err) {
      ws.send(JSON.stringify({ t: 'error', message: err instanceof Error ? err.message : 'miss' }))
    }
  })
  ws.on('close', () => {
    if (!bound) return
    if (bound.room.seats[bound.seat].ws === ws) bound.room.seats[bound.seat].ws = null
  })
})

setInterval(() => {
  const now = Date.now()
  for (const [id, room] of rooms) {
    if (now - room.created > 1000 * 60 * 60 * 8 && !room.seats[0].ws && !room.seats[1].ws) rooms.delete(id)
  }
}, 60_000).unref?.()

server.listen(PORT, HOST, () => {
  console.log(`Vesper Gulch listening on ${HOST}:${PORT}`)
})
