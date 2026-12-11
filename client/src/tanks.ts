/** Painted tank parts. Copper team on the left, teal team on the right. */

export const TANK_SHEET_W = 512
export const TANK_SHEET_H = 320

export function paintTankSheet(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = TANK_SHEET_W
  c.height = TANK_SHEET_H
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  paintHull(g, 0, 8, true)
  paintHull(g, 256, 8, false)
  paintTurret(g, 8, 168, true)
  paintTurret(g, 150, 168, false)
  paintBarrel(g, 300, 200)
  return c
}

function camo(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, copper: boolean) {
  const base = copper ? ['#8a4a28', '#a86a3a', '#6e3a22'] : ['#1d5c58', '#2f8a82', '#143e3c']
  g.fillStyle = base[0]
  g.fillRect(x, y, w, h)
  for (let i = 0; i < 18; i++) {
    g.fillStyle = base[1 + (i % 2)]
    g.globalAlpha = 0.55
    g.beginPath()
    g.ellipse(x + (i * 47) % w, y + ((i * 29) % h), 18 + (i % 5) * 4, 8 + (i % 3) * 3, i, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

function paintHull(g: CanvasRenderingContext2D, ox: number, oy: number, copper: boolean) {
  const w = 248
  const h = 140
  camo(g, ox, oy + 28, w, 78, copper)
  // side skirt / bevel
  g.fillStyle = 'rgba(255,255,255,0.14)'
  g.fillRect(ox + 8, oy + 30, w - 16, 6)
  g.fillStyle = 'rgba(0,0,0,0.28)'
  g.fillRect(ox + 8, oy + 96, w - 16, 8)
  // glacis slope
  g.fillStyle = copper ? '#c4844e' : '#3aa89c'
  g.beginPath()
  g.moveTo(ox + 150, oy + 28)
  g.lineTo(ox + 236, oy + 58)
  g.lineTo(ox + 150, oy + 58)
  g.fill()
  // panel lines
  g.strokeStyle = 'rgba(0,0,0,0.45)'
  g.lineWidth = 2
  for (const lx of [40, 92, 148]) {
    g.beginPath()
    g.moveTo(ox + lx, oy + 36)
    g.lineTo(ox + lx, oy + 96)
    g.stroke()
  }
  g.strokeRect(ox + 14, oy + 40, 120, 48)
  // rivets
  g.fillStyle = copper ? '#e6c199' : '#d5fff4'
  for (let i = 0; i < 8; i++) {
    g.beginPath()
    g.arc(ox + 22 + i * 16, oy + 38, 2.2, 0, Math.PI * 2)
    g.arc(ox + 22 + i * 16, oy + 92, 2.2, 0, Math.PI * 2)
    g.fill()
  }
  // hatch
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.beginPath()
  g.ellipse(ox + 78, oy + 62, 16, 10, 0, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.35)'
  g.stroke()
  // scratches and dirt
  g.strokeStyle = 'rgba(40,24,12,0.55)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(ox + 30, oy + 70)
  g.lineTo(ox + 70, oy + 64)
  g.moveTo(ox + 100, oy + 80)
  g.lineTo(ox + 140, oy + 74)
  g.stroke()
  g.fillStyle = 'rgba(60,40,20,0.45)'
  g.fillRect(ox + 6, oy + 88, w - 12, 16)
  // tracks
  g.fillStyle = '#1a1614'
  g.fillRect(ox + 6, oy + 102, w - 16, 28)
  g.fillStyle = '#3a342e'
  for (let i = 0; i < 16; i++) {
    g.fillRect(ox + 10 + i * 14, oy + 106, 8, 20)
  }
  // sprocket and idler
  for (const cx of [ox + 18, ox + 228]) {
    g.fillStyle = '#241e1a'
    g.beginPath()
    g.arc(cx, oy + 112, 16, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#8a8074'
    g.stroke()
  }
  // specular lip
  g.fillStyle = 'rgba(255,255,255,0.18)'
  g.fillRect(ox + 10, oy + 32, 130, 3)
}

function paintTurret(g: CanvasRenderingContext2D, ox: number, oy: number, copper: boolean) {
  camo(g, ox + 8, oy + 28, 110, 70, copper)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.fillRect(ox + 12, oy + 30, 100, 5)
  g.fillStyle = 'rgba(0,0,0,0.3)'
  g.fillRect(ox + 12, oy + 86, 100, 8)
  // mantlet
  g.fillStyle = copper ? '#4a3024' : '#102824'
  g.beginPath()
  g.arc(ox + 108, oy + 62, 22, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.25)'
  g.lineWidth = 3
  g.stroke()
  // hatch and periscope
  g.fillStyle = 'rgba(0,0,0,0.4)'
  g.beginPath()
  g.ellipse(ox + 58, oy + 58, 14, 9, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = copper ? '#e8c8a4' : '#d8fff6'
  g.fillRect(ox + 40, oy + 36, 10, 6)
  // rivets
  g.fillStyle = 'rgba(255,255,255,0.55)'
  for (let i = 0; i < 5; i++) {
    g.beginPath()
    g.arc(ox + 24 + i * 16, oy + 40, 1.8, 0, Math.PI * 2)
    g.fill()
  }
}

function paintBarrel(g: CanvasRenderingContext2D, ox: number, oy: number) {
  const grd = g.createLinearGradient(ox, oy, ox, oy + 36)
  grd.addColorStop(0, '#8a847c')
  grd.addColorStop(0.42, '#4a453f')
  grd.addColorStop(1, '#1c1916')
  g.fillStyle = grd
  g.fillRect(ox, oy + 8, 168, 18)
  // muzzle brake
  g.fillStyle = '#3a342e'
  g.fillRect(ox + 150, oy + 2, 36, 30)
  g.fillStyle = '#111'
  g.fillRect(ox + 158, oy + 8, 6, 18)
  g.fillRect(ox + 170, oy + 8, 6, 18)
  g.fillStyle = 'rgba(255,255,255,0.35)'
  g.fillRect(ox + 4, oy + 10, 140, 3)
}
