type Kind = 'fire' | 'impact' | 'ui'

export class Sfx {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  noise: AudioBuffer | null = null
  muted = false
  windGain: GainNode | null = null

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.32
    this.master.connect(this.ctx.destination)
    const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
    const d = n.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1
      last = last * 0.98 + white * 0.02
      d[i] = last * 3.2
    }
    this.noise = n
    this.windGain = this.ctx.createGain()
    this.windGain.gain.value = 0
    const src = this.ctx.createBufferSource()
    src.buffer = n
    src.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 400
    src.connect(filter)
    filter.connect(this.windGain)
    this.windGain.connect(this.master)
    src.start()
  }

  setWind(amount: number) {
    if (!this.windGain || !this.ctx || this.muted) return
    const g = Math.min(0.18, Math.abs(amount) / 180)
    this.windGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.4)
  }

  play(name: string, kind: Kind, pitch = 1) {
    if (this.muted) return
    try { this.ensure() } catch { return }
    if (!this.ctx || !this.master || !this.noise) return
    const t = this.ctx.currentTime
    if (kind === 'ui') return this.blip(t, pitch)
    if (kind === 'fire') return this.fire(name, t, pitch)
    this.impact(name, t, pitch)
  }

  private blip(t: number, pitch: number) {
    this.tone(t, 520 * pitch, 0.06, 'sine', 0.08, 800)
  }

  private fire(name: string, t: number, pitch: number) {
    switch (name) {
      case 'crack':
        this.noiseBurst(t, 0.05, 1800, 0.2)
        this.tone(t, 240 * pitch, 0.08, 'square', 0.04, 400)
        break
      case 'hiss':
        this.noiseBurst(t, 0.28, 2200, 0.12)
        break
      case 'chime':
        this.tone(t, 660 * pitch, 0.18, 'sine', 0.07, 2000)
        this.tone(t, 990 * pitch, 0.22, 'triangle', 0.04, 2400)
        break
      case 'whoosh':
        this.noiseBurst(t, 0.22, 900, 0.16)
        this.tone(t, 180 * pitch, 0.2, 'sine', 0.05, 600)
        break
      case 'zip':
        this.tone(t, 880 * pitch, 0.07, 'square', 0.05, 2000)
        break
      case 'growl':
        this.tone(t, 70 * pitch, 0.22, 'sawtooth', 0.08, 180)
        this.noiseBurst(t, 0.12, 300, 0.1)
        break
      case 'bubble':
        this.tone(t, 200 * pitch, 0.16, 'sine', 0.08, 700)
        break
      case 'string':
        this.tone(t, 420 * pitch, 0.2, 'triangle', 0.06, 1400)
        break
      case 'tick':
        this.tone(t, 980 * pitch, 0.04, 'square', 0.05, 2000)
        this.tone(t + 0.08, 760 * pitch, 0.05, 'square', 0.04, 1800)
        break
      case 'hum':
        this.tone(t, 110 * pitch, 0.25, 'sine', 0.07, 220)
        this.tone(t, 220 * pitch, 0.25, 'sine', 0.03, 400)
        break
      default:
        this.tone(t, 120 * pitch, 0.12, 'sine', 0.1, 200)
        this.noiseBurst(t, 0.08, 500, 0.14)
    }
  }

  private impact(name: string, t: number, pitch: number) {
    switch (name) {
      case 'shatter':
        this.noiseBurst(t, 0.18, 3200, 0.16)
        for (let i = 0; i < 4; i++) this.tone(t + i * 0.02, (900 + i * 220) * pitch, 0.12, 'sine', 0.04, 3000)
        break
      case 'sizzle':
        this.noiseBurst(t, 0.45, 1600, 0.14)
        this.tone(t, 90 * pitch, 0.3, 'sine', 0.04, 200)
        break
      case 'thunder':
        this.noiseBurst(t, 0.08, 4000, 0.22)
        this.noiseBurst(t + 0.02, 0.55, 240, 0.28)
        this.tone(t, 55 * pitch, 0.5, 'sine', 0.12, 90)
        break
      case 'implode':
        this.tone(t, 420 * pitch, 0.28, 'sine', 0.08, 80)
        this.noiseBurst(t, 0.3, 600, 0.16)
        break
      case 'splash':
        this.noiseBurst(t, 0.16, 800, 0.16)
        this.tone(t, 180 * pitch, 0.14, 'sine', 0.06, 300)
        break
      case 'crunch':
        this.noiseBurst(t, 0.14, 700, 0.22)
        this.tone(t, 90 * pitch, 0.12, 'square', 0.05, 160)
        break
      case 'glass':
        this.tone(t, 1400 * pitch, 0.16, 'sine', 0.05, 3000)
        this.tone(t + 0.03, 1860 * pitch, 0.18, 'triangle', 0.04, 3200)
        break
      case 'leaf':
        this.noiseBurst(t, 0.2, 1400, 0.06)
        this.tone(t, 520 * pitch, 0.16, 'triangle', 0.04, 1200)
        break
      case 'clang':
        this.tone(t, 220 * pitch, 0.25, 'square', 0.06, 800)
        this.tone(t, 440 * pitch, 0.3, 'sine', 0.04, 1600)
        break
      case 'bell':
        this.tone(t, 528 * pitch, 0.35, 'sine', 0.07, 2000)
        this.tone(t, 792 * pitch, 0.4, 'sine', 0.03, 2400)
        break
      default:
        this.noiseBurst(t, 0.28, 380, 0.32)
        this.tone(t, 70 * pitch, 0.4, 'sine', 0.16, 120)
        this.tone(t, 140 * pitch, 0.22, 'triangle', 0.05, 300)
    }
  }

  private tone(t: number, freq: number, dur: number, type: OscillatorType, vol: number, slideTo: number) {
    if (!this.ctx || !this.master) return
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g)
    g.connect(this.master)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  private noiseBurst(t: number, dur: number, freq: number, vol: number) {
    if (!this.ctx || !this.master || !this.noise) return
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(freq, t)
    filter.Q.value = 0.7
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(filter)
    filter.connect(g)
    g.connect(this.master)
    src.start(t)
    src.stop(t + dur + 0.02)
  }
}

export const sfx = new Sfx()
