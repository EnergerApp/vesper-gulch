import { makeRng, clamp } from './rng.ts'
import { SIM_H, SIM_W, type BiomeId } from './types.ts'

export const AIR = 0
export const SOIL = 1
export const CLAY = 2
export const ROCK = 3
export const GRASS = 4
export const ICE = 5
export const MUD = 6
export const SAND = 7
export const THORN = 8

export const DECAL_NONE = 0
export const DECAL_SCORCH = 1
export const DECAL_FROST = 2
export const DECAL_ACID = 3
export const DECAL_CRACK = 4
export const DECAL_BLOOM = 5
export const DECAL_SOOT = 6

export function matOf(b: number): number {
  return b & 15
}
export function decOf(b: number): number {
  return (b >> 4) & 15
}
export function packCell(m: number, d = 0): number {
  return (m & 15) | ((d & 15) << 4)
}

export function structural(m: number): boolean {
  return m === ROCK || m === ICE || m === THORN
}

export function idx(x: number, y: number): number {
  return y * SIM_W + x
}

export function cell(grid: Uint8Array, x: number, y: number): number {
  if (x < 0 || x >= SIM_W || y >= SIM_H) return packCell(ROCK)
  if (y < 0) return 0
  return grid[idx(x, y)]
}

export function solidAt(grid: Uint8Array, x: number, y: number): boolean {
  return matOf(cell(grid, Math.floor(x), Math.floor(y))) !== AIR
}

function clearAt(grid: Uint8Array, x: number, y: number) {
  if (x < 1 || x >= SIM_W - 1 || y < 1 || y >= SIM_H - 2) return
  grid[idx(x, y)] = 0
}

function writeAt(grid: Uint8Array, x: number, y: number, m: number, d = 0) {
  if (x < 1 || x >= SIM_W - 1 || y < 1 || y >= SIM_H - 2) return
  grid[idx(x, y)] = packCell(m, d)
}

export function generateTerrain(seed: number, biome: BiomeId): Uint8Array {
  const rng = makeRng(seed)
  const grid = new Uint8Array(SIM_W * SIM_H)
  const phases = [rng.float() * 6.28, rng.float() * 6.28, rng.float() * 6.28, rng.float() * 6.28]
  const freqs = [0.0065, 0.014, 0.031, 0.07]
  const amps = [58, 28, 12, 5]
  const heights = new Float64Array(SIM_W)
  for (let x = 0; x < SIM_W; x++) {
    let y = SIM_H * 0.58
    for (let o = 0; o < 4; o++) {
      y += Math.sin(x * freqs[o] + phases[o]) * amps[o]
      y += Math.sin(x * freqs[o] * 2.17 + phases[o] * 1.7) * amps[o] * 0.33
    }
    const valley = Math.exp(-((x - SIM_W * 0.5) ** 2) / (2 * 170 * 170))
    y += valley * 26
    heights[x] = y
  }
  // Smooth once so ridges read as hills, not static.
  for (let x = 1; x < SIM_W - 1; x++) {
    heights[x] = heights[x] * 0.5 + heights[x - 1] * 0.25 + heights[x + 1] * 0.25
  }
  const pads = [150, SIM_W - 150]
  for (const cx of pads) {
    const base = heights[cx]
    for (let x = cx - 34; x <= cx + 34; x++) {
      if (x < 2 || x >= SIM_W - 2) continue
      const u = Math.abs(x - cx) / 34
      const keep = u * u * (3 - 2 * u)
      heights[x] = base * (1 - keep) + heights[x] * keep
    }
  }

  for (let x = 0; x < SIM_W; x++) {
    const surface = clamp(Math.round(heights[x]), 40, SIM_H - 24)
    for (let y = 0; y < SIM_H; y++) {
      if (y >= SIM_H - 2) {
        grid[idx(x, y)] = packCell(ROCK)
        continue
      }
      if (y < surface) {
        grid[idx(x, y)] = 0
        continue
      }
      const depth = y - surface
      const band = Math.sin(y * 0.09 + x * 0.012 + phases[0])
      const pocket = Math.sin(x * 0.05 + phases[2]) * Math.sin(y * 0.04)
      let m = SOIL
      if (depth <= 2) m = GRASS
      else if (band > 0.78 && depth > 10) m = ROCK
      else if (band < -0.62 && depth > 6) m = CLAY
      else if (pocket > 0.72 && depth > 8 && depth < 28) m = SAND
      if (biome === 'storm' && pocket > 0.55 && depth > 4 && depth < 18) m = MUD
      if (biome === 'noon' && depth > 3 && depth < 14 && pocket > 0.2) m = SAND
      if (biome === 'aurora' && band > 0.45 && depth > 8) m = ROCK
      if (biome === 'moon' && depth > 16 && band > 0.2) m = CLAY
      if (biome === 'dusk' && depth < 8 && x % 47 === 0) m = CLAY
      grid[idx(x, y)] = packCell(m)
    }
  }
  retint(grid, 0, SIM_W - 1)
  return grid
}

function retint(grid: Uint8Array, x0: number, x1: number) {
  x0 = clamp(x0, 0, SIM_W - 1)
  x1 = clamp(x1, 0, SIM_W - 1)
  for (let x = x0; x <= x1; x++) {
    let top = true
    for (let y = 0; y < SIM_H - 2; y++) {
      const i = idx(x, y)
      const m = matOf(grid[i])
      if (m === AIR) continue
      if (top) {
        top = false
        if (m === SOIL || m === SAND) grid[i] = packCell(GRASS, decOf(grid[i]))
      } else if (m === GRASS) {
        grid[i] = packCell(SOIL, decOf(grid[i]))
      }
    }
  }
}

function circleCells(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fn: (x: number, y: number) => void,
) {
  const x0 = Math.max(1, Math.floor(cx - rx - 1))
  const x1 = Math.min(SIM_W - 2, Math.ceil(cx + rx + 1))
  const y0 = Math.max(1, Math.floor(cy - ry - 1))
  const y1 = Math.min(SIM_H - 3, Math.ceil(cy + ry + 1))
  const irx = 1 / Math.max(0.001, rx)
  const iry = 1 / Math.max(0.001, ry)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cx) * irx
      const ny = (y + 0.5 - cy) * iry
      if (nx * nx + ny * ny <= 1) fn(x, y)
    }
  }
}

export function applyOp(grid: Uint8Array, op: string, a: number[]) {
  switch (op) {
    case 'circ':
      circleCells(a[0], a[1], a[2], a[2], (x, y) => clearAt(grid, x, y))
      break
    case 'ell':
      circleCells(a[0], a[1], a[2], a[3], (x, y) => clearAt(grid, x, y))
      break
    case 'convert':
      circleCells(a[0], a[1], a[2], a[2], (x, y) => {
        const m = matOf(cell(grid, x, y))
        if (m !== AIR) writeAt(grid, x, y, a[3], decOf(grid[idx(x, y)]))
      })
      break
    case 'decal':
      circleCells(a[0], a[1], a[2], a[2], (x, y) => {
        const m = matOf(cell(grid, x, y))
        if (m !== AIR) writeAt(grid, x, y, m, a[3])
      })
      break
    case 'mound':
      addMound(grid, a[0], a[1], a[2], a[3], a[4] || 0)
      break
    case 'trench':
      digTrench(grid, a[0], a[1], a[2])
      break
    case 'shaft':
      digShaft(grid, a[0], a[1], a[2], a[3])
      break
    case 'slice':
      digSlice(grid, a[0], a[1], a[2], a[3])
      break
    case 'lip':
      craterLip(grid, a[0], a[1], a[2])
      break
    case 'liner':
      liner(grid, a[0], a[1], a[2])
      break
    case 'settle':
      settle(grid, a[0], a[1])
      break
    case 'mud':
      mudAll(grid, a[0] || 3)
      break
    case 'quake':
      landslide(grid, a[0], a[1], a[2], a[3] || 1)
      break
    case 'warp':
      vortexWarp(grid, a[0], a[1], a[2])
      break
    case 'erode':
      erode(grid, a[0], a[1], a[2], a[3], a[4] || 1)
      break
    default:
      break
  }
}

function addMound(grid: Uint8Array, cx: number, r: number, height: number, material: number, mode: number) {
  const left = Math.max(2, Math.floor(cx - r))
  const right = Math.min(SIM_W - 3, Math.ceil(cx + r))
  for (let x = left; x <= right; x++) {
    const u = r === 0 ? 0 : (x - cx) / r
    let h = 0
    if (mode === 1) {
      // wall: flat top
      h = Math.abs(u) < 0.55 ? height : Math.round(height * (1 - Math.min(1, (Math.abs(u) - 0.55) / 0.45)))
    } else if (mode === 2) {
      h = Math.round(height * clamp((x - (cx - r)) / (r * 2), 0, 1))
    } else if (mode === 3) {
      h = Math.round(height * clamp(((cx + r) - x) / (r * 2), 0, 1))
    } else if (mode === 4) {
      h = Math.abs(u) < 0.18 ? height : 0
    } else {
      h = Math.max(0, Math.round(height * Math.cos(clamp(u, -1, 1) * Math.PI * 0.5)))
    }
    if (h <= 0) continue
    const s = surfaceFromTop(grid, x)
    for (let k = 1; k <= h; k++) writeAt(grid, x, s - k, material)
  }
}

function surfaceFromTop(grid: Uint8Array, x: number): number {
  const xi = clamp(Math.round(x), 0, SIM_W - 1)
  for (let y = 0; y < SIM_H; y++) {
    if (matOf(grid[idx(xi, y)]) !== AIR) return y
  }
  return SIM_H - 2
}

function digTrench(grid: Uint8Array, cx: number, halfW: number, depth: number) {
  const left = Math.max(1, Math.floor(cx - halfW))
  const right = Math.min(SIM_W - 2, Math.ceil(cx + halfW))
  for (let x = left; x <= right; x++) {
    let removed = 0
    for (let y = 0; y < SIM_H - 2 && removed < depth; y++) {
      if (matOf(grid[idx(x, y)]) !== AIR) {
        clearAt(grid, x, y)
        removed++
      }
    }
  }
}

function digShaft(grid: Uint8Array, x: number, y: number, depth: number, halfW: number) {
  const x0 = Math.max(1, Math.floor(x - halfW))
  const x1 = Math.min(SIM_W - 2, Math.ceil(x + halfW))
  const y0 = Math.max(1, Math.floor(y))
  const y1 = Math.min(SIM_H - 3, Math.floor(y + depth))
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) clearAt(grid, xx, yy)
  }
}

function digSlice(grid: Uint8Array, x: number, y: number, len: number, thick: number) {
  const x0 = Math.max(1, Math.floor(x - len / 2))
  const x1 = Math.min(SIM_W - 2, Math.ceil(x + len / 2))
  const y0 = Math.max(1, Math.floor(y - thick / 2))
  const y1 = Math.min(SIM_H - 3, Math.ceil(y + thick / 2))
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) clearAt(grid, xx, yy)
  }
}

function craterLip(grid: Uint8Array, cx: number, cy: number, r: number) {
  const r0 = r * 0.82
  const r1 = r * 1.2
  circleCells(cx, cy, r1, r1 * 0.9, (x, y) => {
    const dx = x + 0.5 - cx
    const dy = y + 0.5 - cy
    const d = Math.hypot(dx, dy)
    if (d < r0) return
    if (matOf(cell(grid, x, y)) !== AIR) return
    if (matOf(cell(grid, x, y + 1)) !== AIR || matOf(cell(grid, x - 1, y)) !== AIR || matOf(cell(grid, x + 1, y)) !== AIR) {
      writeAt(grid, x, y, SOIL)
    }
  })
}

function liner(grid: Uint8Array, cx: number, cy: number, r: number) {
  const outer = r + 2.4
  circleCells(cx, cy, outer, outer, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
    if (d < r - 0.2) return
    const m = matOf(cell(grid, x, y))
    if (m !== AIR && m !== ROCK) writeAt(grid, x, y, ROCK, decOf(grid[idx(x, y)]))
  })
}

function settle(grid: Uint8Array, x0: number, x1: number) {
  x0 = clamp(Math.floor(x0), 0, SIM_W - 1)
  x1 = clamp(Math.floor(x1), 0, SIM_W - 1)
  if (x1 < x0) return
  for (let x = x0; x <= x1; x++) {
    let y = SIM_H - 1
    while (y >= 0) {
      const m = matOf(grid[idx(x, y)])
      if (structural(m)) {
        y--
        continue
      }
      const pile: number[] = []
      let top = y
      while (top >= 0 && !structural(matOf(grid[idx(x, top)]))) {
        const mm = matOf(grid[idx(x, top)])
        if (mm !== AIR) pile.push(grid[idx(x, top)])
        top--
      }
      for (let yy = y; yy > top; yy--) grid[idx(x, yy)] = 0
      for (let i = 0; i < pile.length; i++) grid[idx(x, y - i)] = pile[i]
      y = top
    }
  }
  retint(grid, x0, x1)
}

function mudAll(grid: Uint8Array, iters: number) {
  const n = clamp(Math.floor(iters), 1, 8)
  for (let k = 0; k < n; k++) {
    for (let y = SIM_H - 3; y >= 1; y--) {
      for (let x = 1; x < SIM_W - 1; x++) {
        if (matOf(grid[idx(x, y)]) !== MUD) continue
        if (matOf(grid[idx(x, y + 1)]) === AIR) {
          grid[idx(x, y + 1)] = grid[idx(x, y)]
          grid[idx(x, y)] = 0
        } else if (matOf(grid[idx(x - 1, y + 1)]) === AIR && matOf(grid[idx(x - 1, y)]) === AIR) {
          grid[idx(x - 1, y + 1)] = grid[idx(x, y)]
          grid[idx(x, y)] = 0
        } else if (matOf(grid[idx(x + 1, y + 1)]) === AIR && matOf(grid[idx(x + 1, y)]) === AIR) {
          grid[idx(x + 1, y + 1)] = grid[idx(x, y)]
          grid[idx(x, y)] = 0
        }
      }
    }
  }
  retint(grid, 0, SIM_W - 1)
}

function landslide(grid: Uint8Array, x0: number, x1: number, iters: number, seed: number) {
  const rng = makeRng(seed || 1)
  x0 = clamp(Math.floor(x0), 1, SIM_W - 3)
  x1 = clamp(Math.floor(x1), 1, SIM_W - 3)
  const steps = clamp(Math.floor(iters), 1, 40)
  for (let n = 0; n < steps; n++) {
    for (let x = x0; x <= x1; x++) {
      const s0 = surfaceFromTop(grid, x)
      const dir = rng.float() < 0.5 ? -1 : 1
      const nx = clamp(x + dir, 1, SIM_W - 2)
      const s1 = surfaceFromTop(grid, nx)
      if (s0 + 1 < s1) moveTop(grid, x, nx)
      else if (s1 + 2 < s0) moveTop(grid, nx, x)
    }
  }
  settle(grid, x0 - 2, x1 + 2)
}

function moveTop(grid: Uint8Array, from: number, to: number) {
  const s = surfaceFromTop(grid, from)
  if (s >= SIM_H - 2) return
  const m = matOf(grid[idx(from, s)])
  if (m === AIR || structural(m)) return
  const packed = grid[idx(from, s)]
  grid[idx(from, s)] = 0
  const dest = surfaceFromTop(grid, to)
  writeAt(grid, to, dest - 1, matOf(packed), decOf(packed))
}

function vortexWarp(grid: Uint8Array, cx: number, cy: number, r: number) {
  const x0 = clamp(Math.floor(cx - r), 1, SIM_W - 2)
  const x1 = clamp(Math.ceil(cx + r), 1, SIM_W - 2)
  const y0 = clamp(Math.floor(cy - r), 1, SIM_H - 3)
  const y1 = clamp(Math.ceil(cy + r), 1, SIM_H - 3)
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  if (w <= 1 || h <= 1) return
  const tmp = new Uint8Array(w * h)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) tmp[(y - y0) * w + (x - x0)] = grid[idx(x, y)]
  }
  const sample = (x: number, y: number) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return cell(grid, x, y)
    return tmp[(y - y0) * w + (x - x0)]
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const d = Math.hypot(dx, dy)
      if (d > r) continue
      if (d < r * 0.22) {
        clearAt(grid, x, y)
        continue
      }
      const ang = Math.atan2(dy, dx) + 0.85
      const nd = d / 0.78
      const sx = Math.round(cx + Math.cos(ang) * nd)
      const sy = Math.round(cy + Math.sin(ang) * nd)
      const v = sample(sx, sy)
      if (y < SIM_H - 2) grid[idx(x, y)] = v
    }
  }
}

function erode(grid: Uint8Array, cx: number, cy: number, r: number, n: number, seed: number) {
  const rng = makeRng(seed || 1)
  let left = Math.max(0, Math.floor(n))
  let guard = 0
  while (left > 0 && guard++ < n * 12) {
    const a = rng.float() * Math.PI * 2
    const d = rng.float() * r
    const x = Math.round(cx + Math.cos(a) * d)
    const y = Math.round(cy + Math.sin(a) * d)
    if (x < 1 || x >= SIM_W - 1 || y < 1 || y >= SIM_H - 2) continue
    const m = matOf(grid[idx(x, y)])
    if (m === AIR || m === ROCK) continue
    const edge =
      matOf(cell(grid, x, y - 1)) === AIR ||
      matOf(cell(grid, x, y + 1)) === AIR ||
      matOf(cell(grid, x - 1, y)) === AIR ||
      matOf(cell(grid, x + 1, y)) === AIR
    if (!edge && rng.float() > 0.22) continue
    clearAt(grid, x, y)
    left--
  }
}

/** Ground the feet should stand on, searching from the tank's current feet. */
export function groundUnder(grid: Uint8Array, x: number, footY: number): number {
  const xi = clamp(Math.round(x), 1, SIM_W - 2)
  let y = clamp(Math.round(footY), 0, SIM_H - 2)
  if (matOf(cell(grid, xi, y)) !== AIR) {
    while (y > 0 && matOf(cell(grid, xi, y)) !== AIR) y--
  }
  while (y < SIM_H - 2 && matOf(cell(grid, xi, y + 1)) === AIR) y++
  return y + 1
}

export function countSolid(grid: Uint8Array): number {
  let n = 0
  for (let i = 0; i < grid.length; i++) if (matOf(grid[i]) !== AIR) n++
  return n
}
