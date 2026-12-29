import type { LandRange } from './collapse.ts'
import { H, SEA_Y, W } from './constants.ts'
import type { Fighter, Match } from './match.ts'
import { hash2, mulberry32 } from './rng.ts'
import { getFoodSpin, getSprite, OUTLINE, type Pose } from './sprites.ts'
import type { Terrain } from './terrain.ts'

const GRASS_TOP = 0x9be564
const GRASS = 0x5fbf3b
const GRASS_DARK = 0x3f8f2d
const EDGE = 0xd09a62
const DIRT = 0xa86b3c
const DIRT_B = 0x9c6237
const SPECK = 0x7a4a2a
const DIRT_LIGHT = 0xc48a52
const DEEP = 0x734628
const DEEP_SPECK = 0x573420

const CLOUD_SHAPES = [
  ['....XXXX......', '..XXXXXXXX.XX.', '.XXXXXXXXXXXXX', 'XXXXXXXXXXXXXX', '.XXXXXXXXXXXX.'],
  ['...XXX....', '.XXXXXXX..', 'XXXXXXXXXX', '.XXXXXXXX.'],
  ['.....XXXX.....XX..', '..XXXXXXXXX.XXXXX.', 'XXXXXXXXXXXXXXXXXX', '.XXXXXXXXXXXXXXXX.'],
]

const DIGITS: Record<string, string[]> = {
  '0': ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'],
  '2': ['XXX', '..X', 'XXX', 'X..', 'XXX'],
  '3': ['XXX', '..X', 'XXX', '..X', 'XXX'],
  '4': ['X.X', 'X.X', 'XXX', '..X', '..X'],
  '5': ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  '6': ['XXX', 'X..', 'XXX', 'X.X', 'XXX'],
  '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XXX'],
  '-': ['...', '...', 'XXX', '...', '...'],
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('캔버스를 만들 수 없어요')
  ctx.imageSmoothingEnabled = false
  return [canvas, ctx]
}

function paintRows(rows: string[], colors: Record<string, string>): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(rows[0].length, rows.length)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    }
  })
  return canvas
}

function buildSky(seed: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(W, H)
  const bands = ['#4f9fe8', '#5eaaee', '#6db6f2', '#7ec2f5', '#90cdf7', '#a3d8f9', '#b7e2fb']
  const bandH = Math.ceil(SEA_Y / bands.length)
  bands.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, i * bandH, W, bandH)
    if (i > 0) {
      for (let x = i % 2; x < W; x += 2) ctx.fillRect(x, i * bandH - 1, 1, 1)
    }
  })
  // 해
  const sun = [
    [-3, 3], [-5, 5], [-6, 6], [-7, 7], [-7, 7], [-8, 8], [-8, 8], [-8, 8], [-8, 8], [-8, 8], [-7, 7], [-7, 7], [-6, 6], [-5, 5], [-3, 3],
  ]
  sun.forEach(([a, b], i) => {
    ctx.fillStyle = '#ffe680'
    ctx.fillRect(410 + a, 24 + i, b - a, 1)
    ctx.fillStyle = '#fff6c4'
    ctx.fillRect(410 + a + 2, 24 + i, Math.max(0, b - a - 4), 1)
  })
  // 먼 산
  const rng = mulberry32(seed ^ 0x51ed270b)
  const p1 = rng() * 6.28
  const p2 = rng() * 6.28
  const p3 = rng() * 6.28
  const p4 = rng() * 6.28
  for (let x = 0; x < W; x++) {
    const far = Math.round(168 + 16 * Math.sin(x * 0.013 + p1) + 8 * Math.sin(x * 0.041 + p2))
    ctx.fillStyle = '#9ec3e6'
    ctx.fillRect(x, far, 1, SEA_Y - far)
    const near = Math.round(196 + 10 * Math.sin(x * 0.022 + p3) + 5 * Math.sin(x * 0.07 + p4))
    ctx.fillStyle = '#86b4dd'
    ctx.fillRect(x, near, 1, SEA_Y - near)
  }
  return canvas
}

function drawFacing(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x0: number, y0: number, facing: number): void {
  if (facing === 1) {
    ctx.drawImage(img, x0, y0)
    return
  }
  ctx.save()
  ctx.translate(x0 + img.width, y0)
  ctx.scale(-1, 1)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  color: string,
  scale = 1,
): void {
  const glyphs = [...text].map((ch) => DIGITS[ch]).filter((g): g is string[] => Boolean(g))
  const advance = 4 * scale
  const total = glyphs.length * advance - scale
  const x0 = Math.round(cx - total / 2)
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass === 0 ? OUTLINE : color
    glyphs.forEach((glyph, gi) => {
      glyph.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] !== 'X') continue
          const px = x0 + gi * advance + rx * scale
          const py = Math.round(y) + ry * scale
          if (pass === 0) ctx.fillRect(px - 1, py - 1, scale + 2, scale + 2)
          else ctx.fillRect(px, py, scale, scale)
        }
      })
    })
  }
}

export class Renderer {
  private readonly sky: HTMLCanvasElement
  private readonly clouds: HTMLCanvasElement[]
  private readonly terrainCanvas: HTMLCanvasElement
  private readonly terrainCtx: CanvasRenderingContext2D
  private readonly terrainImg: ImageData
  private terrainVersion = -1
  private readonly dangerCanvas: HTMLCanvasElement
  private readonly dangerCtx: CanvasRenderingContext2D
  private dangerKey = ''

  constructor(seed: number) {
    this.sky = buildSky(seed)
    this.clouds = CLOUD_SHAPES.map((rows) => {
      const shaded = rows.map((row, y) => (y === rows.length - 1 ? row.replace(/X/g, 'S') : row))
      return paintRows(shaded, { X: '#ffffff', S: '#d6ebff' })
    })
    const [canvas, ctx] = makeCanvas(W, H)
    this.terrainCanvas = canvas
    this.terrainCtx = ctx
    this.terrainImg = ctx.createImageData(W, H)
    ;[this.dangerCanvas, this.dangerCtx] = makeCanvas(W, H)
  }

  draw(ctx: CanvasRenderingContext2D, m: Match): void {
    ctx.imageSmoothingEnabled = false
    if (this.terrainVersion !== m.terrain.version) {
      this.paintTerrain(m.terrain)
      this.terrainVersion = m.terrain.version
    }
    ctx.fillStyle = '#4f9fe8'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    if (m.shake > 0) {
      const s = Math.ceil(m.shake * 8)
      ctx.translate(Math.round(Math.sin(m.clock * 90) * s * 0.5), Math.round(Math.cos(m.clock * 77) * s * 0.5))
    }
    ctx.drawImage(this.sky, 0, 0)
    for (const c of m.clouds) ctx.drawImage(this.clouds[c.kind], Math.round(c.x), Math.round(c.y))
    this.drawSea(ctx, m)
    ctx.drawImage(this.terrainCanvas, 0, 0)
    this.drawDanger(ctx, m)
    this.drawLastShot(ctx, m)
    this.drawHint(ctx, m)
    for (const f of m.fighters) this.drawFighter(ctx, m, f)
    this.drawProjectile(ctx, m)
    for (const p of m.particles) {
      ctx.fillStyle = p.color
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size)
    }
    for (const fl of m.floaters) {
      if (fl.life < 0.25 && Math.floor(fl.life * 20) % 2 === 0) continue
      drawPixelText(ctx, fl.text, fl.x, fl.y, fl.color, fl.big ? 2 : 1)
    }
    ctx.restore()
  }

  private paintTerrain(t: Terrain): void {
    const d = this.terrainImg.data
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x
        const i = idx * 4
        if (t.mask[idx] !== 1) {
          d[i + 3] = 0
          continue
        }
        const depth = y - t.heights[x]
        const airAbove = y === 0 || t.mask[idx - W] !== 1
        let c: number
        if (depth < 1) c = GRASS_TOP
        else if (depth < 3) c = GRASS
        else if (depth < 4) c = GRASS_DARK
        else if (airAbove) c = EDGE
        else {
          const n = hash2(x, y)
          const band = Math.floor((depth + Math.floor(hash2(x >> 3, 7) * 5)) / 13) % 2
          if (depth > 48) c = n < 0.12 ? DEEP_SPECK : DEEP
          else if (n < 0.08) c = SPECK
          else if (n > 0.95) c = DIRT_LIGHT
          else c = band ? DIRT_B : DIRT
        }
        d[i] = (c >> 16) & 255
        d[i + 1] = (c >> 8) & 255
        d[i + 2] = c & 255
        d[i + 3] = 255
      }
    }
    this.terrainCtx.putImageData(this.terrainImg, 0, 0)
  }

  /** 곧 무너질 땅에 깜빡이는 경고 빗금 */
  private drawDanger(ctx: CanvasRenderingContext2D, m: Match): void {
    const land = m.phase === 'over' ? null : m.landAfterWarning()
    if (!land) return
    const key = `${m.terrain.version}:${land.left}`
    if (key !== this.dangerKey) {
      this.paintDanger(m.terrain, land)
      this.dangerKey = key
    }
    ctx.globalAlpha = Math.floor(m.clock * 2.5) % 2 === 0 ? 0.9 : 0.55
    ctx.drawImage(this.dangerCanvas, 0, 0)
    ctx.globalAlpha = 1
  }

  private paintDanger(t: Terrain, land: LandRange): void {
    const ctx = this.dangerCtx
    ctx.clearRect(0, 0, W, H)
    for (let x = 0; x < W; x++) {
      if (x >= land.left && x <= land.right) continue
      for (let y = 0; y < SEA_Y; y++) {
        if (!t.isSolid(x, y)) continue
        const surface = !t.isSolid(x, y - 2)
        if (!surface && (x + y) % 8 > 2) continue
        ctx.fillStyle = surface ? '#ffcc33' : '#e8423f'
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }

  private drawSea(ctx: CanvasRenderingContext2D, m: Match): void {
    ctx.fillStyle = '#2d68c8'
    ctx.fillRect(0, SEA_Y, W, H - SEA_Y)
    ctx.fillStyle = '#3f80e0'
    ctx.fillRect(0, SEA_Y, W, 2)
    const off = Math.floor(m.clock * 12) % 16
    ctx.fillStyle = '#a8d4ff'
    for (let x = -off; x < W; x += 16) ctx.fillRect(x, SEA_Y, 7, 1)
    ctx.fillStyle = '#5b95e8'
    for (let x = -16 + ((off * 2) % 16); x < W; x += 16) ctx.fillRect(x + 8, SEA_Y + 6, 5, 1)
  }

  private drawLastShot(ctx: CanvasRenderingContext2D, m: Match): void {
    const ls = m.visibleLastShot()
    if (!ls) return
    const x = Math.round(ls.x)
    const y = Math.round(ls.y)
    ctx.fillStyle = OUTLINE
    ctx.fillRect(x - 1, y - 9, 3, 10)
    ctx.fillRect(x + 1, y - 10, 6, 5)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y - 9, 1, 9)
    ctx.fillStyle = '#ffd23f'
    ctx.fillRect(x + 1, y - 9, 5, 3)
  }

  private drawHint(ctx: CanvasRenderingContext2D, m: Match): void {
    const path = m.hintPath()
    if (!path) return
    const n = path.length / 2
    for (let i = 3; i < n; i += 3) {
      const x = Math.round(path[i * 2])
      const y = Math.round(path[i * 2 + 1])
      ctx.fillStyle = OUTLINE
      ctx.fillRect(x - 1, y - 1, 3, 3)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x, y, 1, 1)
    }
  }

  private drawFighter(ctx: CanvasRenderingContext2D, m: Match, f: Fighter): void {
    const x = Math.round(f.x)
    const y = Math.round(f.y)
    if (y > H + 4) return
    let pose: Pose = 'idle'
    if (!f.alive) pose = 'dead'
    else if (f.hurt > 0) pose = 'hurt'
    else if (f.walking && Math.floor(f.walkClock * 8) % 2 === 0) pose = 'walk'
    const holdsFood = m.phase === 'intro' || (m.phase === 'aim' && m.active === f.slot)
    const armUp = pose !== 'dead' && (holdsFood || f.throwAnim > 0)
    const sprite = getSprite(f.leader.id, pose, armUp)
    if (pose === 'dead') {
      drawFacing(ctx, sprite, x - 12, y - 16, f.facing)
      return
    }
    let oy = 0
    if (m.phase === 'over' && m.winner === f.slot) oy = -Math.round(Math.abs(Math.sin(m.overTime * 7)) * 5)
    else if (m.introSpeaker === f.slot) oy = -Math.round(Math.abs(Math.sin(m.introTime * 10)) * 2)
    const shakeX = f.hurt > 0.45 ? (Math.floor(m.clock * 30) % 2 === 0 ? 1 : -1) : 0
    const x0 = x - 8 + shakeX
    const y0 = y - 24 + oy
    drawFacing(ctx, sprite, x0, y0, f.facing)
    if (armUp) this.drawArm(ctx, m, f, x0, y0, holdsFood && f.throwAnim <= 0)
    this.drawHpBar(ctx, f, x, y0 - 4)
  }

  private drawArm(ctx: CanvasRenderingContext2D, m: Match, f: Fighter, x0: number, y0: number, withFood: boolean): void {
    // 어깨: 그림의 12번째 칸. 왼쪽을 보면 그림이 뒤집혀서 3번째 칸이 된다
    const sx = x0 + (f.facing === 1 ? 12 : 3)
    const sy = y0 + 15
    const angle = m.phase === 'intro' ? 45 : f.angle
    const rad = (angle * Math.PI) / 180
    const dx = Math.cos(rad) * f.facing
    const dy = -Math.sin(rad)
    const len = 6
    const pts: Array<[number, number]> = []
    for (let i = 0; i <= len; i++) pts.push([Math.round(sx + dx * i), Math.round(sy + dy * i)])
    ctx.fillStyle = OUTLINE
    for (const [px, py] of pts) ctx.fillRect(px - 1, py - 1, 3, 3)
    ctx.fillStyle = f.leader.look.coat
    for (const [px, py] of pts.slice(0, -1)) ctx.fillRect(px, py, 1, 1)
    const [hx, hy] = pts[pts.length - 1]
    ctx.fillStyle = f.leader.look.skin
    ctx.fillRect(hx, hy, 1, 1)
    if (withFood) {
      const [food] = getFoodSpin(f.leader.id, f.item)
      const reach = 5 // 손끝에서 음식 가운데까지
      drawFacing(ctx, food, Math.round(hx + dx * reach - food.width / 2), Math.round(hy + dy * reach - food.height / 2), f.facing)
    }
    // 내 차례일 때만 조준 방향 점선
    if (m.phase === 'aim' && m.active === f.slot && f.cfg.controller === 'local') {
      for (let i = 13; i <= 25; i += 3) {
        const px = Math.round(hx + dx * i)
        const py = Math.round(hy + dy * i)
        ctx.fillStyle = OUTLINE
        ctx.fillRect(px - 1, py - 1, 3, 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(px, py, 1, 1)
      }
    }
  }

  private drawHpBar(ctx: CanvasRenderingContext2D, f: Fighter, cx: number, top: number): void {
    if (!f.alive) return
    const w = 16
    const ratio = Math.max(0, f.shownHp / f.maxHp)
    ctx.fillStyle = OUTLINE
    ctx.fillRect(cx - 9, top - 1, w + 2, 4)
    ctx.fillStyle = '#3a3346'
    ctx.fillRect(cx - 8, top, w, 2)
    ctx.fillStyle = ratio > 0.5 ? '#63d34a' : ratio > 0.25 ? '#ffd23f' : '#ff4b4b'
    ctx.fillRect(cx - 8, top, Math.max(1, Math.round(w * ratio)), 2)
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, m: Match): void {
    const p = m.projectile
    if (!p) return
    if (p.y < -2) {
      if (Math.floor(m.clock * 8) % 2 === 0) return
      const x = Math.max(3, Math.min(W - 4, Math.round(p.x)))
      ctx.fillStyle = OUTLINE
      ctx.fillRect(x - 3, 1, 7, 5)
      ctx.fillStyle = '#ffd23f'
      ctx.fillRect(x, 2, 1, 1)
      ctx.fillRect(x - 1, 3, 3, 1)
      ctx.fillRect(x - 2, 4, 5, 1)
      return
    }
    // 날아가는 쪽으로 90도씩 돌린다
    const f = m.fighters[m.active]
    const frames = getFoodSpin(f.leader.id, f.item)
    const turn = Math.floor(m.clock * 9) % 4
    const food = frames[f.facing === 1 ? 3 - turn : turn]
    ctx.drawImage(food, Math.round(p.x - food.width / 2), Math.round(p.y - food.height / 2))
  }
}
