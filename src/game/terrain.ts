import { H, ISLAND_LEFT, ISLAND_RIGHT, W } from './constants.ts'
import { mulberry32, randInt } from './rng.ts'

export interface MapLayout {
  heights: number[]
  spawns: [number, number]
}

/** 시드로 섬 지형과 두 정상의 시작 위치를 만든다. 결과는 정수 배열이라 그대로 주고받을 수 있다. */
export function generateMap(seed: number): MapLayout {
  const rng = mulberry32(seed)
  const phase = () => rng() * Math.PI * 2
  const a1 = 14 + rng() * 18
  const f1 = 0.8 + rng() * 1.2
  const p1 = phase()
  const a2 = 6 + rng() * 10
  const f2 = 2.5 + rng() * 2.5
  const p2 = phase()
  const a3 = 1.5 + rng() * 3.5
  const f3 = 7 + rng() * 6
  const p3 = phase()
  const base = 168 + rng() * 18
  const hasHill = rng() < 0.65
  const hillAmp = 30 + rng() * 45
  const hillCenter = W * (0.42 + rng() * 0.16)
  const hillWidth = 34 + rng() * 40

  const raw: number[] = []
  for (let x = 0; x < W; x++) {
    const u = (x / W) * Math.PI * 2
    let h = base + a1 * Math.sin(u * f1 + p1) + a2 * Math.sin(u * f2 + p2) + a3 * Math.sin(u * f3 + p3)
    if (hasHill) {
      const d = (x - hillCenter) / hillWidth
      h -= hillAmp * Math.exp(-d * d)
    }
    raw.push(h)
  }

  const s0 = randInt(rng, 56, 120)
  const s1 = randInt(rng, W - 120, W - 56)
  for (const s of [s0, s1]) {
    let sum = 0
    for (let x = s - 6; x <= s + 6; x++) sum += raw[x]
    const pad = sum / 13
    for (let x = s - 18; x <= s + 18; x++) {
      const t = Math.min(1, Math.max(0, (Math.abs(x - s) - 6) / 12))
      raw[x] = pad * (1 - t) + raw[x] * t
    }
  }

  const heights = raw.map((h, x) => {
    if (x < ISLAND_LEFT || x > ISLAND_RIGHT) return H + 50
    return Math.round(Math.min(228, Math.max(92, h)))
  })
  return { heights, spawns: [s0, s1] }
}

/** 부서지는 지형. mask[y*W+x] === 1 이면 땅. */
export class Terrain {
  readonly heights: readonly number[]
  readonly mask: Uint8Array
  version = 0

  constructor(heights: readonly number[], mask?: Uint8Array) {
    this.heights = heights
    if (mask) {
      this.mask = mask
    } else {
      this.mask = new Uint8Array(W * H)
      for (let x = 0; x < W; x++) {
        const top = heights[x]
        for (let y = Math.max(0, top); y < H; y++) this.mask[y * W + x] = 1
      }
    }
  }

  clone(): Terrain {
    return new Terrain(this.heights, this.mask.slice())
  }

  isSolid(x: number, y: number): boolean {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (xi < 0 || xi >= W || yi < 0 || yi >= H) return false
    return this.mask[yi * W + xi] === 1
  }

  /** 정수 중심·반지름으로만 깎아서 어느 화면에서 깎아도 결과가 같다 */
  carve(cx: number, cy: number, r: number): void {
    const x0 = Math.max(0, cx - r)
    const x1 = Math.min(W - 1, cx + r)
    const y0 = Math.max(0, cy - r)
    const y1 = Math.min(H - 1, cy + r)
    const r2 = r * r
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx
        const dy = y - cy
        if (dx * dx + dy * dy <= r2) this.mask[y * W + x] = 0
      }
    }
    this.version++
  }

  /** x열의 땅을 통째로 없앤다 (섬 붕괴에서 한 줄이 무너질 때) */
  crumble(x: number): void {
    for (let y = 0; y < H; y++) this.mask[y * W + x] = 0
    this.version++
  }

  /** x열에서 fromY 아래로 처음 만나는 땅의 y. 없으면 null(바다). */
  groundAt(x: number, fromY: number): number | null {
    const xi = Math.floor(x)
    if (xi < 0 || xi >= W) return null
    for (let y = Math.max(0, Math.floor(fromY)); y < H; y++) {
      if (this.mask[y * W + xi] === 1) return y
    }
    return null
  }

  /** x열에서 fromY와 이어진 땅 표면의 y. 땅속이면 위로 올라가고, 공중이면 아래로 내려가 찾는다. */
  surfaceAt(x: number, fromY: number): number | null {
    let y = Math.min(H - 1, Math.max(0, Math.floor(fromY)))
    if (!this.isSolid(x, y)) return this.groundAt(x, y)
    while (y > 0 && this.isSolid(x, y - 1)) y--
    return y
  }
}
