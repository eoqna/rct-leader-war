import { FOODS, type PixelArt } from '../data/foods.ts'
import { getLeader, type LeaderId, type LeaderLook } from '../data/leaders.ts'
import { getItem, type ItemId } from './items.ts'

export const SPRITE_W = 16
export const SPRITE_H = 24
export const HEAD_H = 13
export type Pose = 'idle' | 'walk' | 'hurt' | 'dead'

export const OUTLINE = '#1a1424'

// 몸통 (13~20행). C 겉옷  c 겉옷 그늘  w 셔츠  T 넥타이  b 단추  N 진주
// 늘어뜨린 팔은 양쪽 끝(1~3칸, 12~14칸)의 16~19행에 있다
const BODY_SUIT = [
  '.....OSSSSO.....',
  '...OCCwTTwCCO...',
  '..OCCCwTTwCCCO..',
  '.OCCCCCTTCCCCCO.',
  '.OCcCCCTTCCCcCO.',
  '.OCcCCCTTCCCcCO.',
  '.OSOCCCCCCCCOSO.',
  '...OCCCCCCCCO...',
]

const BODY_MAO = [
  '.....OSSSSO.....',
  '...OCCCCCCCCO...',
  '..OCCCCCbCCCCO..',
  '.OCCCCCCCCCCCCO.',
  '.OCcCCCCbCCCcCO.',
  '.OCcCCCCCCCCcCO.',
  '.OSOCCCCbCCCOSO.',
  '...OCCCCCCCCO...',
]

const BODY_JACKET = [
  '.....OSSSSO.....',
  '...OCCNwwNCCO...',
  '..OCCCwNNwCCCO..',
  '.OCCCCCwwCCCCCO.',
  '.OCcCCCwwCCCcCO.',
  '.OCcCCCCCCCCcCO.',
  '.OSOCCCCCCCCOSO.',
  '...OCCCCCCCCO...',
]

// 다리 (21~23행). L 바지  K 구두
const LEGS_IDLE = ['...OLLLOOLLLO...', '...OLLLOOLLLO...', '...OKKKOOKKKO...']
const LEGS_WALK = ['...OLLLOOLLLO...', '..OLLLO..OLLLO..', '..OKKKO..OKKKO..']

function palette(look: LeaderLook): Record<string, string> {
  return {
    O: OUTLINE,
    H: look.hair,
    h: look.hairLight,
    k: look.buzz ?? look.hair,
    S: look.skin,
    s: look.skinShade,
    W: '#ffffff',
    P: look.eye,
    B: look.brow,
    M: look.mouth,
    G: look.glasses ?? look.skin,
    C: look.coat,
    c: look.coatShade,
    w: look.shirt,
    T: look.tie ?? look.coat,
    L: look.pants,
    K: '#1d1a22',
    b: '#9a9aa8',
    N: '#efeaff',
  }
}

/** 앞쪽(오른쪽) 팔을 빼고 그 자리를 몸통 옆선으로 막는다 */
function withoutFrontArm(body: string[]): string[] {
  return body.map((row, y) => (y >= 3 && y <= 6 ? `${row.slice(0, 12)}O...` : row))
}

/** armUp: 던지는 팔을 따로 덧그릴 때. 팔이 셋이 되지 않게 늘어뜨린 앞쪽 팔을 뺀다 */
export function spriteRows(look: LeaderLook, pose: Pose, armUp = false): string[] {
  const head = look.head.slice()
  if (pose === 'hurt' || pose === 'dead') head[7] = head[7].replace(/[WP]/g, 'O')
  let body = BODY_SUIT
  if (look.outfit === 'mao') body = BODY_MAO
  else if (look.outfit === 'jacket') body = BODY_JACKET
  const legs = pose === 'walk' ? LEGS_WALK : LEGS_IDLE
  return [...head, ...(armUp ? withoutFrontArm(body) : body), ...legs]
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function paint(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const w = rows[0].length
  const h = rows.length
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const img = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const color = pal[rows[y][x]]
      if (!color) continue
      const [r, g, b] = hexToRgb(color)
      const i = (y * w + x) * 4
      img.data[i] = r
      img.data[i + 1] = g
      img.data[i + 2] = b
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/** 시계 반대 방향 90도: 머리가 왼쪽으로 가게 눕힌다 */
function rotateCCW(src: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = src.height
  canvas.height = src.width
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.translate(0, src.width)
  ctx.rotate(-Math.PI / 2)
  ctx.drawImage(src, 0, 0)
  return canvas
}

const cache = new Map<string, HTMLCanvasElement>()

export function getSprite(id: LeaderId, pose: Pose, armUp = false): HTMLCanvasElement {
  const key = `${id}:${pose}${armUp ? ':up' : ''}`
  const hit = cache.get(key)
  if (hit) return hit
  const look = getLeader(id).look
  const upright = paint(spriteRows(look, pose, armUp), palette(look))
  const sprite = pose === 'dead' ? rotateCCW(upright) : upright
  cache.set(key, sprite)
  return sprite
}

export function getHead(id: LeaderId): HTMLCanvasElement {
  const key = `${id}:head`
  const hit = cache.get(key)
  if (hit) return hit
  const look = getLeader(id).look
  const head = paint(look.head, palette(look))
  cache.set(key, head)
  return head
}

// ── 음식과 아이템 ─────────────────────────────────

/** 그림 바깥으로 1칸 넓혀 색 테두리를 두른다 (아이템을 쓴 음식) */
function withGlow(art: PixelArt, glow: string): PixelArt {
  const w = art.rows[0].length
  const at = (x: number, y: number) => art.rows[y]?.[x] ?? '.'
  const rows: string[] = []
  for (let y = -1; y <= art.rows.length; y++) {
    let row = ''
    for (let x = -1; x <= w; x++) {
      const touches = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((c) => c !== '.')
      row += at(x, y) !== '.' ? at(x, y) : touches ? '*' : '.'
    }
    rows.push(row)
  }
  return { rows, colors: { ...art.colors, '*': glow } }
}

const spins = new Map<string, HTMLCanvasElement[]>()

/** 던지는 음식. 날아가면서 도는 네 방향(시계 반대 방향 90도씩)을 함께 준다. */
export function getFoodSpin(id: LeaderId, item: ItemId | null = null): HTMLCanvasElement[] {
  const key = `${id}:${item}`
  const hit = spins.get(key)
  if (hit) return hit
  const art = item ? withGlow(FOODS[id], getItem(item).glow) : FOODS[id]
  const frames = [paint(art.rows, art.colors)]
  for (let i = 1; i < 4; i++) frames.push(rotateCCW(frames[i - 1]))
  spins.set(key, frames)
  return frames
}

export function getFood(id: LeaderId): HTMLCanvasElement {
  return getFoodSpin(id)[0]
}

export function getItemIcon(id: ItemId): HTMLCanvasElement {
  const key = `item:${id}`
  const hit = cache.get(key)
  if (hit) return hit
  const { icon } = getItem(id)
  const canvas = paint(icon.rows, icon.colors)
  cache.set(key, canvas)
  return canvas
}

// ── 국기 (12×9 도트) ──────────────────────────────
export const FLAG_W = 12
export const FLAG_H = 9

type Px = (x: number, y: number, color: string) => void

const FLAGS: Record<LeaderId, (px: Px) => void> = {
  kr: (px) => {
    fill(px, '#ffffff')
    ;[5, 6].forEach((x) => px(x, 2, '#cd2e3a'))
    for (let x = 4; x <= 7; x++) {
      px(x, 3, '#cd2e3a')
      px(x, 4, '#0047a0')
    }
    ;[5, 6].forEach((x) => px(x, 5, '#0047a0'))
    for (const [x, y] of [
      [1, 1], [2, 1], [9, 1], [10, 1], [1, 7], [2, 7], [9, 7], [10, 7],
    ]) px(x, y, '#1a1a1a')
  },
  kp: (px) => {
    for (let x = 0; x < FLAG_W; x++) {
      px(x, 0, '#024fa2')
      px(x, 1, '#ffffff')
      for (let y = 2; y <= 6; y++) px(x, y, '#ed1c27')
      px(x, 7, '#ffffff')
      px(x, 8, '#024fa2')
    }
    for (let x = 2; x <= 4; x++) for (let y = 3; y <= 5; y++) px(x, y, '#ffffff')
    px(3, 4, '#ed1c27')
  },
  us: (px) => {
    for (let y = 0; y < FLAG_H; y++) for (let x = 0; x < FLAG_W; x++) px(x, y, y % 2 === 0 ? '#b22234' : '#ffffff')
    for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) px(x, y, '#3c3b6e')
    for (const [x, y] of [
      [1, 1], [3, 1], [2, 2], [1, 3], [3, 3],
    ]) px(x, y, '#ffffff')
  },
  fr: (px) => {
    for (let y = 0; y < FLAG_H; y++) {
      for (let x = 0; x < FLAG_W; x++) px(x, y, x < 4 ? '#0055a4' : x < 8 ? '#ffffff' : '#ef4135')
    }
  },
  jp: (px) => {
    fill(px, '#ffffff')
    const rows: Array<[number, number, number]> = [
      [2, 5, 6], [3, 4, 7], [4, 4, 7], [5, 4, 7], [6, 5, 6],
    ]
    for (const [y, a, b] of rows) for (let x = a; x <= b; x++) px(x, y, '#bc002d')
  },
  cn: (px) => {
    fill(px, '#de2910')
    for (const [x, y] of [
      [2, 1], [1, 2], [2, 2], [3, 2], [2, 3], [5, 1], [6, 2], [6, 3], [5, 4],
    ]) px(x, y, '#ffde00')
  },
  ru: (px) => {
    for (let y = 0; y < FLAG_H; y++) {
      for (let x = 0; x < FLAG_W; x++) px(x, y, y < 3 ? '#ffffff' : y < 6 ? '#0039a6' : '#d52b1e')
    }
  },
  uk: (px) => {
    fill(px, '#012169')
    for (let x = 0; x < FLAG_W; x++) {
      const y = Math.round((x * 8) / 11)
      px(x, y, '#ffffff')
      px(x, 8 - y, '#ffffff')
    }
    for (let x = 0; x < FLAG_W; x++) for (let y = 3; y <= 5; y++) px(x, y, '#ffffff')
    for (let y = 0; y < FLAG_H; y++) for (let x = 4; x <= 7; x++) px(x, y, '#ffffff')
    for (let x = 0; x < FLAG_W; x++) px(x, 4, '#c8102e')
    for (let y = 0; y < FLAG_H; y++) for (let x = 5; x <= 6; x++) px(x, y, '#c8102e')
  },
}

function fill(px: Px, color: string): void {
  for (let y = 0; y < FLAG_H; y++) for (let x = 0; x < FLAG_W; x++) px(x, y, color)
}

export function getFlag(id: LeaderId): HTMLCanvasElement {
  const key = `${id}:flag`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = FLAG_W
  canvas.height = FLAG_H
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const img = ctx.createImageData(FLAG_W, FLAG_H)
    const px: Px = (x, y, color) => {
      const [r, g, b] = hexToRgb(color)
      const i = (y * FLAG_W + x) * 4
      img.data[i] = r
      img.data[i + 1] = g
      img.data[i + 2] = b
      img.data[i + 3] = 255
    }
    FLAGS[id](px)
    ctx.putImageData(img, 0, 0)
  }
  cache.set(key, canvas)
  return canvas
}
