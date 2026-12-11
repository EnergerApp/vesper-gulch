import { fnv1a } from './rng.ts'

export function rleEncode(data: Uint8Array): Uint8Array {
  const out: number[] = []
  let i = 0
  while (i < data.length) {
    const v = data[i]
    let n = 1
    const max = Math.min(255, data.length - i)
    while (n < max && data[i + n] === v) n++
    out.push(n, v)
    i += n
  }
  return Uint8Array.from(out)
}

export function rleDecode(src: Uint8Array, into: Uint8Array): void {
  let o = 0
  for (let i = 0; i + 1 < src.length; i += 2) {
    const n = src[i]
    const v = src[i + 1]
    for (let k = 0; k < n; k++) {
      if (o >= into.length) throw new Error('rle overflow')
      into[o++] = v
    }
  }
  if (o !== into.length) throw new Error(`rle length ${o} != ${into.length}`)
}

export function bytesToBase64(data: Uint8Array): string {
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < data.length; i += chunk) {
    s += String.fromCharCode(...data.subarray(i, i + chunk))
  }
  return btoa(s)
}

export function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function terrainHash(data: Uint8Array): number {
  return fnv1a(data)
}
