import { WEAPONS } from '../../shared/arsenal.ts'
import type { Weapon } from '../../shared/types.ts'

export const CELL = 80
export const COLS = 20

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function drawProjectile(ctx: CanvasRenderingContext2D, w: Weapon, size: number, spin = 0) {
  const [r, g, b] = w.visual.primary
  const [ar, ag, ab] = w.visual.accent
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.translate(size / 2, size / 2)
  ctx.rotate(spin)
  const s = size * 0.28
  const glow = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 1.7)
  glow.addColorStop(0, `rgba(${r},${g},${b},0.9)`)
  glow.addColorStop(0.45, `rgba(${ar},${ag},${ab},0.25)`)
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`)
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, s * 1.7, 0, Math.PI * 2)
  ctx.fill()
  const body = ctx.createLinearGradient(-s, -s, s, s)
  body.addColorStop(0, `rgb(${Math.min(255, r + 50)},${Math.min(255, g + 40)},${Math.min(255, b + 30)})`)
  body.addColorStop(0.55, `rgb(${r},${g},${b})`)
  body.addColorStop(1, `rgb(${Math.max(0, r - 50)},${Math.max(0, g - 40)},${Math.max(0, b - 30)})`)
  ctx.fillStyle = body
  ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.95)`
  ctx.lineWidth = Math.max(1.5, size * 0.03)
  ctx.lineJoin = 'round'
  trace(ctx, w.visual.shape, s)
  ctx.fill()
  ctx.stroke()
  mark(ctx, w.visual.mark, s * 0.55, `rgb(${ar},${ag},${ab})`)
  ctx.restore()
}

function trace(ctx: CanvasRenderingContext2D, shape: string, s: number) {
  ctx.beginPath()
  switch (shape) {
    case 'orb':
    case 'marble':
      ctx.arc(0, 0, s, 0, Math.PI * 2)
      break
    case 'ring':
    case 'portal':
      ctx.arc(0, 0, s, 0, Math.PI * 2)
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2, true)
      break
    case 'diamond':
    case 'crystal':
      poly(ctx, 4, s, Math.PI / 2)
      break
    case 'shard':
    case 'icicle':
      ctx.moveTo(0, -s * 1.25)
      ctx.lineTo(s * 0.38, s * 0.9)
      ctx.lineTo(-s * 0.38, s * 0.9)
      ctx.closePath()
      break
    case 'dart':
    case 'needle':
    case 'lance':
      ctx.moveTo(s * 1.3, 0)
      ctx.lineTo(-s * 0.8, s * 0.38)
      ctx.lineTo(-s * 0.45, 0)
      ctx.lineTo(-s * 0.8, -s * 0.38)
      ctx.closePath()
      break
    case 'capsule':
      roundRect(ctx, -s * 0.95, -s * 0.42, s * 1.9, s * 0.84, s * 0.42)
      break
    case 'vial':
      roundRect(ctx, -s * 0.42, -s * 0.2, s * 0.84, s * 1.15, s * 0.2)
      ctx.rect(-s * 0.16, -s * 1.05, s * 0.32, s * 0.4)
      break
    case 'cube':
    case 'brick':
      roundRect(ctx, -s * 0.78, -s * 0.62, s * 1.56, s * 1.24, s * 0.12)
      break
    case 'crescent':
      ctx.arc(0.1 * s, 0, s, 0.6, Math.PI * 2 - 0.6, false)
      ctx.arc(s * 0.35, 0, s * 0.72, Math.PI * 2 - 0.5, 0.5, true)
      break
    case 'cross':
      ctx.rect(-s * 0.22, -s, s * 0.44, s * 2)
      ctx.rect(-s, -s * 0.22, s * 2, s * 0.44)
      break
    case 'saw':
    case 'gear':
      star(ctx, shape === 'gear' ? 8 : 7, s, s * 0.55)
      break
    case 'drop':
    case 'flame':
      ctx.moveTo(0, -s * 1.25)
      ctx.bezierCurveTo(s, -s * 0.2, s * 0.7, s, 0, s)
      ctx.bezierCurveTo(-s * 0.7, s, -s, -s * 0.2, 0, -s * 1.25)
      break
    case 'disc':
      ctx.ellipse(0, 0, s * 1.2, s * 0.48, 0, 0, Math.PI * 2)
      break
    case 'seed':
    case 'leaf':
    case 'pod':
      ctx.ellipse(0, 0, s * 0.55, s * 1.05, 0, 0, Math.PI * 2)
      break
    case 'keg':
      ctx.ellipse(0, 0, s * 0.7, s * 0.95, 0, 0, Math.PI * 2)
      break
    case 'anvil':
      ctx.moveTo(-s, -s * 0.2)
      ctx.lineTo(s * 0.9, -s * 0.2)
      ctx.lineTo(s * 0.55, s * 0.15)
      ctx.lineTo(s * 0.35, s * 0.15)
      ctx.lineTo(s * 0.35, s * 0.85)
      ctx.lineTo(-s * 0.45, s * 0.85)
      ctx.lineTo(-s * 0.45, s * 0.15)
      ctx.lineTo(-s * 0.7, s * 0.15)
      ctx.closePath()
      break
    case 'boulder':
    case 'pebble':
    case 'meteor':
      lumpy(ctx, s, shape === 'meteor' ? 9 : 6, hash(shape))
      break
    case 'bolt':
    case 'zig':
      ctx.moveTo(-s * 0.2, -s)
      ctx.lineTo(s * 0.55, -s * 0.15)
      ctx.lineTo(s * 0.05, -s * 0.15)
      ctx.lineTo(s * 0.35, s)
      ctx.lineTo(-s * 0.45, s * 0.05)
      ctx.lineTo(s * 0.05, s * 0.05)
      ctx.closePath()
      break
    case 'moth':
      ctx.ellipse(-s * 0.45, 0, s * 0.7, s * 0.42, -0.5, 0, Math.PI * 2)
      ctx.ellipse(s * 0.45, 0, s * 0.7, s * 0.42, 0.5, 0, Math.PI * 2)
      break
    case 'horseshoe':
      ctx.arc(0, s * 0.1, s * 0.85, Math.PI * 0.15, Math.PI * 0.85, true)
      ctx.arc(0, s * 0.1, s * 0.4, Math.PI * 0.85, Math.PI * 0.15, false)
      break
    case 'helix':
    case 'coil':
      ctx.arc(-s * 0.28, 0, s * 0.62, 0, Math.PI * 2)
      ctx.arc(s * 0.28, 0, s * 0.62, 0, Math.PI * 2)
      break
    case 'mirror':
    case 'pane':
      roundRect(ctx, -s * 0.28, -s * 1.05, s * 0.56, s * 2.1, s * 0.08)
      break
    case 'thorn':
    case 'vine':
      ctx.moveTo(0, s)
      ctx.quadraticCurveTo(s * 0.9, s * 0.1, 0, -s * 1.2)
      ctx.quadraticCurveTo(-s * 0.25, -s * 0.1, 0, s)
      break
    case 'mine':
    case 'alarm':
      ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62)
        ctx.lineTo(Math.cos(a) * s * 1.15, Math.sin(a) * s * 1.15)
      }
      break
    case 'auger':
    case 'drill':
      ctx.moveTo(s * 1.2, 0)
      ctx.lineTo(-s, s * 0.28)
      ctx.lineTo(-s * 0.2, 0)
      ctx.lineTo(-s, -s * 0.28)
      ctx.closePath()
      break
    case 'hex':
    case 'lantern':
      poly(ctx, 6, s, 0)
      break
    case 'banner':
      ctx.moveTo(-s * 0.7, -s)
      ctx.lineTo(s * 0.7, -s)
      ctx.lineTo(s * 0.7, s * 0.55)
      ctx.lineTo(0, s)
      ctx.lineTo(-s * 0.7, s * 0.55)
      ctx.closePath()
      break
    case 'eye':
      ctx.ellipse(0, 0, s * 1.15, s * 0.62, 0, 0, Math.PI * 2)
      ctx.moveTo(s * 0.32, 0)
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2)
      break
    case 'chevron':
    case 'bomb':
      ctx.moveTo(-s, -s * 0.7)
      ctx.lineTo(s * 0.4, 0)
      ctx.lineTo(-s, s * 0.7)
      ctx.lineTo(-s * 0.4, 0)
      ctx.closePath()
      break
    case 'prism':
      poly(ctx, 3, s, -Math.PI / 2)
      break
    case 'comet':
      ctx.arc(s * 0.25, 0, s * 0.7, 0, Math.PI * 2)
      ctx.moveTo(-s * 1.2, 0)
      ctx.lineTo(s * 0.1, s * 0.35)
      ctx.lineTo(s * 0.1, -s * 0.35)
      ctx.closePath()
      break
    case 'blade':
      ctx.moveTo(s, 0)
      ctx.quadraticCurveTo(0, s * 0.15, -s, s * 0.45)
      ctx.lineTo(-s * 0.7, 0)
      ctx.lineTo(-s, -s * 0.45)
      ctx.quadraticCurveTo(0, -s * 0.15, s, 0)
      break
    case 'skull':
      ctx.arc(0, -s * 0.15, s * 0.75, 0, Math.PI * 2)
      ctx.rect(-s * 0.45, s * 0.35, s * 0.9, s * 0.45)
      break
    case 'crack':
      ctx.moveTo(-s * 0.1, -s)
      ctx.lineTo(s * 0.25, -s * 0.2)
      ctx.lineTo(-s * 0.2, 0)
      ctx.lineTo(s * 0.15, s)
      ctx.lineTo(-s * 0.05, s * 0.15)
      ctx.lineTo(s * 0.05, -s * 0.05)
      ctx.closePath()
      break
    case 'door':
      roundRect(ctx, -s * 0.55, -s, s * 1.1, s * 2, s * 0.15)
      break
    default:
      star(ctx, 5 + (hash(shape) % 4), s, s * (0.4 + (hash(shape) % 5) * 0.08))
  }
}

function mark(ctx: CanvasRenderingContext2D, id: number, s: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = Math.max(1.25, s * 0.12)
  ctx.beginPath()
  switch (id % 8) {
    case 0:
      ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2)
      ctx.stroke()
      break
    case 1:
      ctx.moveTo(-s, 0)
      ctx.lineTo(s, 0)
      ctx.moveTo(-s * 0.4, -s * 0.55)
      ctx.lineTo(s * 0.4, s * 0.55)
      ctx.stroke()
      break
    case 2:
      for (const [x, y] of [[-0.4, -0.3], [0.35, -0.15], [0, 0.4]] as const) {
        ctx.moveTo(x * s + s * 0.12, y * s)
        ctx.arc(x * s, y * s, s * 0.12, 0, Math.PI * 2)
      }
      ctx.fill()
      break
    case 3:
      ctx.moveTo(0, -s)
      ctx.lineTo(0, s)
      ctx.moveTo(-s, 0)
      ctx.lineTo(s, 0)
      ctx.stroke()
      break
    case 4:
      ctx.moveTo(-s * 0.5, s * 0.35)
      ctx.lineTo(0, -s * 0.55)
      ctx.lineTo(s * 0.5, s * 0.35)
      ctx.stroke()
      break
    case 5:
      ctx.globalAlpha = 0.85
      ctx.fillRect(-s, -s, s * 0.9, s * 2)
      break
    case 6:
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2)
      ctx.fill()
      break
    default:
      ctx.arc(0, 0, s * 0.7, 0.2, 2.4)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.4, 2.0, 4.4)
      ctx.stroke()
  }
  ctx.restore()
}

function poly(ctx: CanvasRenderingContext2D, n: number, r: number, rot: number) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function star(ctx: CanvasRenderingContext2D, n: number, outer: number, inner: number) {
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i / (n * 2)) * Math.PI * 2
    const r = i % 2 === 0 ? outer : inner
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function lumpy(ctx: CanvasRenderingContext2D, s: number, n: number, seed: number) {
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const wob = 0.75 + ((seed >> (i % 16)) & 7) / 20
    const x = Math.cos(a) * s * wob
    const y = Math.sin(a) * s * wob
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

let cached: HTMLCanvasElement | null = null
export function atlasCanvas(): HTMLCanvasElement {
  if (cached) return cached
  cached = bakeAtlas()
  return cached
}

function bakeAtlas(): HTMLCanvasElement {
  const rows = Math.ceil(WEAPONS.length / COLS)
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL
  canvas.height = rows * CELL
  const g = canvas.getContext('2d')!
  g.clearRect(0, 0, canvas.width, canvas.height)
  WEAPONS.forEach((w, i) => {
    const c = document.createElement('canvas')
    c.width = CELL
    c.height = CELL
    const cg = c.getContext('2d')!
    drawProjectile(cg, w, CELL, w.visual.spin * 0.15)
    g.drawImage(c, (i % COLS) * CELL, Math.floor(i / COLS) * CELL)
  })
  return canvas
}
