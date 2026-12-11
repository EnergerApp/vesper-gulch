/** Deterministic RNG. Same seed, same sequence, in any modern JS engine. */
export interface Rng {
  next(): number
  float(): number
  range(a: number, b: number): number
  int(a: number, b: number): number
  pick<T>(arr: readonly T[]): T
}

export function makeRng(seed: number): Rng {
  let s = seed >>> 0
  if (s === 0) s = 0x6d2b79f5
  return {
    next() {
      s |= 0
      s = (s + 0x6d2b79f5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    float() {
      return this.next()
    },
    range(a: number, b: number) {
      return a + (b - a) * this.next()
    },
    int(a: number, b: number) {
      return a + Math.floor(this.next() * (b - a + 1))
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)]
    },
  }
}

export function fnv1a(data: Uint8Array): number {
  let h = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    h ^= data[i]
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
