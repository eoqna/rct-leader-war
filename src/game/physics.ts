import {
  CRATER_RADIUS,
  DIRECT_DAMAGE,
  GRAVITY,
  H,
  HIT_H,
  HIT_HALF_W,
  MAX_FLIGHT_TIME,
  MAX_STEP_DOWN,
  MAX_STEP_UP,
  PATH_EVERY,
  POWER_ITEM_MULT,
  POWER_TO_SPEED,
  SEA_Y,
  SIM_DT,
  SPLASH_MAX,
  SPLASH_RADIUS,
  W,
  WIND_ACCEL,
} from './constants.ts'
import type { ItemId } from './items.ts'
import type { Terrain } from './terrain.ts'

export type Slot = 0 | 1
export type Facing = 1 | -1

export interface Body {
  x: number
  y: number
  alive: boolean
}

export interface FighterState extends Body {
  hp: number
}

/** 조준: 누가 어디서 어느 쪽으로 얼마나 세게 */
export interface Aim {
  slot: Slot
  x: number
  y: number
  facing: Facing
  angle: number
  power: number
  wind: number
}

export interface ShotInput extends Aim {
  /** 이번 턴에 쓴 아이템 */
  item: ItemId | null
  /** 더블 아이템의 두 번째 투척이면 true */
  second: boolean
}

export type ImpactKind = 'ground' | 'fighter' | 'sea' | 'out'

export interface Impact {
  x: number
  y: number
  kind: ImpactKind
  target: Slot | -1
}

export interface Trace {
  /** [x0, y0, x1, y1, ...] 초당 PATH_FPS개 */
  path: number[]
  impact: Impact
}

export interface Crater {
  x: number
  y: number
  r: number
}

export interface Hit {
  slot: Slot
  amount: number
  direct: boolean
}

/** 한 번 던진 결과 전부. 온라인에서는 방장이 계산해서 이것을 그대로 보낸다. */
export interface Outcome {
  input: ShotInput
  path: number[]
  impact: Impact
  craters: Crater[]
  hits: Hit[]
  after: FighterState[]
  /** 더블 아이템: 둘 다 살아 있어서 한 번 더 던진다 */
  again: boolean
  /** 이동 아이템: 떨어진 자리로 옮겨 갔다 (바다나 화면 밖이면 false) */
  moved: boolean
}

export function launchPoint(x: number, y: number, facing: Facing): { x: number; y: number } {
  return { x: x + facing * 4, y: y - 14 }
}

export function launchVelocity(facing: Facing, angle: number, power: number): { vx: number; vy: number } {
  const rad = (angle * Math.PI) / 180
  const speed = power * POWER_TO_SPEED
  return { vx: Math.cos(rad) * speed * facing, vy: -Math.sin(rad) * speed }
}

/** 고정 간격으로 탄도를 따라가며 처음 부딪히는 곳을 찾는다. */
export function trace(
  terrain: Terrain,
  bodies: readonly Body[],
  input: Aim,
  record = true,
  maxTime = MAX_FLIGHT_TIME,
): Trace {
  const start = launchPoint(input.x, input.y, input.facing)
  const v = launchVelocity(input.facing, input.angle, input.power)
  let x = start.x
  let y = start.y
  let vx = v.vx
  let vy = v.vy
  const ax = input.wind * WIND_ACCEL
  const path: number[] = record ? [x, y] : []
  let leftShooter = false
  const steps = Math.ceil(maxTime / SIM_DT)

  const finish = (kind: ImpactKind, target: Slot | -1): Trace => {
    if (record) path.push(x, y)
    return { path, impact: { x, y, kind, target } }
  }

  for (let i = 1; i <= steps; i++) {
    vx += ax * SIM_DT
    vy += GRAVITY * SIM_DT
    x += vx * SIM_DT
    y += vy * SIM_DT
    if (record && i % PATH_EVERY === 0) path.push(x, y)

    for (let s = 0; s < bodies.length; s++) {
      const b = bodies[s]
      if (!b.alive) continue
      const inside = x >= b.x - HIT_HALF_W && x <= b.x + HIT_HALF_W && y >= b.y - HIT_H && y <= b.y
      if (s === input.slot) {
        if (!inside) leftShooter = true
        else if (leftShooter) return finish('fighter', s as Slot)
      } else if (inside) {
        return finish('fighter', s as Slot)
      }
    }
    if (terrain.isSolid(x, y)) return finish('ground', -1)
    if (y >= SEA_Y + 3) return finish('sea', -1)
    if (x < -80 || x > W + 80) return finish('out', -1)
  }
  return finish('out', -1)
}

/** 탄도 + 피해 + 지형 파임 + 떨어짐까지 계산한다. terrain은 바꾸지 않는다. */
export function resolveShot(terrain: Terrain, fighters: readonly FighterState[], input: ShotInput): Outcome {
  const t = trace(terrain, fighters, input, true)
  const craters: Crater[] = []
  const hits: Hit[] = []
  const after: FighterState[] = fighters.map((f) => ({ x: f.x, y: f.y, hp: f.hp, alive: f.alive }))
  const { impact } = t

  if (input.item === 'move') {
    const spot = landingSpot(terrain, fighters, input, impact)
    if (spot) Object.assign(after[input.slot], spot)
    return { input, path: t.path, impact, craters, hits, after, again: false, moved: spot !== null }
  }

  const mult = input.item === 'power' ? POWER_ITEM_MULT : 1
  if (impact.kind === 'ground' || impact.kind === 'fighter') {
    craters.push({ x: Math.round(impact.x), y: Math.round(impact.y), r: CRATER_RADIUS })
    after.forEach((f, s) => {
      if (!f.alive) return
      let amount = 0
      let direct = false
      if (impact.kind === 'fighter' && impact.target === s) {
        amount = Math.round(DIRECT_DAMAGE * mult)
        direct = true
      } else {
        const dx = impact.x - f.x
        const dy = impact.y - (f.y - HIT_H / 2)
        const d = Math.max(0, Math.sqrt(dx * dx + dy * dy) - 6)
        if (d < SPLASH_RADIUS) amount = Math.round(SPLASH_MAX * (1 - d / SPLASH_RADIUS) * mult)
      }
      if (amount > 0) {
        hits.push({ slot: s as Slot, amount, direct })
        f.hp = Math.max(0, f.hp - amount)
        if (f.hp <= 0) f.alive = false
      }
    })
    const scratch = terrain.clone()
    for (const c of craters) scratch.carve(c.x, c.y, c.r)
    for (const f of after) settleFighter(scratch, f)
  }
  const again = input.item === 'double' && !input.second && after.every((f) => f.alive)
  return { input, path: t.path, impact, craters, hits, after, again, moved: false }
}

/** 이동 아이템: 음식이 닿은 자리에서 설 수 있는 발 위치. 바다나 화면 밖이면 null */
function landingSpot(
  terrain: Terrain,
  fighters: readonly FighterState[],
  input: ShotInput,
  impact: Impact,
): { x: number; y: number } | null {
  if (impact.kind !== 'ground' && impact.kind !== 'fighter') return null
  const stand = (x: number) => {
    const y = terrain.surfaceAt(x, impact.y)
    return y === null ? null : { x, y }
  }
  const other = fighters[1 - input.slot]
  const gap = HIT_HALF_W * 2 + 2
  if (other?.alive && Math.abs(impact.x - other.x) < gap) {
    // 상대와 겹치지 않게 음식이 닿은 쪽 바로 옆에 선다
    const side = Math.sign(impact.x - other.x) || -input.facing
    const beside = stand(other.x + side * gap) ?? stand(other.x - side * gap)
    if (beside) return beside
  }
  return stand(impact.x)
}

/** 발밑 땅이 없어졌으면 아래 땅까지 내린다. 바다로 빠지면 탈락. */
export function settleFighter(terrain: Terrain, f: FighterState): void {
  if (f.y >= H) {
    f.alive = false
    f.hp = 0
    return
  }
  const g = terrain.groundAt(f.x, f.y)
  if (g === null) {
    f.y = H + 40
    f.alive = false
    f.hp = 0
  } else {
    f.y = g
  }
}

export function isGrounded(terrain: Terrain, x: number, y: number): boolean {
  return terrain.isSolid(x, y)
}

/** 한 프레임 걷기. 너무 가파르면 멈추고, 발밑이 비면 fell=true. */
export function walkStep(
  terrain: Terrain,
  f: { x: number; y: number },
  dir: Facing,
  maxDist: number,
): { moved: number; fell: boolean } {
  let remaining = maxDist
  let moved = 0
  while (remaining > 1e-6) {
    const step = Math.min(1, remaining)
    const nx = f.x + dir * step
    if (nx < 0 || nx > W - 1) break
    const col = Math.floor(nx)
    if (col === Math.floor(f.x)) {
      f.x = nx
      moved += step
      remaining -= step
      continue
    }
    if (terrain.isSolid(col, f.y)) {
      // 평지이거나 턱: 이어진 땅을 따라 표면까지 올라간다
      let up = 0
      while (up <= MAX_STEP_UP && terrain.isSolid(col, f.y - up - 1)) up++
      if (up > MAX_STEP_UP) break
      f.y -= up
    } else {
      let down = 1
      while (down <= MAX_STEP_DOWN && !terrain.isSolid(col, f.y + down)) down++
      if (down > MAX_STEP_DOWN) {
        f.x = nx
        moved += step
        return { moved, fell: true }
      }
      f.y += down
    }
    f.x = nx
    moved += step
    remaining -= step
  }
  return { moved, fell: false }
}

/** 공중에 뜬 캐릭터를 한 프레임 떨어뜨린다. */
export function fallStep(
  terrain: Terrain,
  f: { x: number; y: number; vy: number },
  dt: number,
): 'falling' | 'landed' | 'sea' {
  f.vy = Math.min(f.vy + GRAVITY * dt, 420)
  const ny = f.y + f.vy * dt
  for (let yy = Math.floor(f.y) + 1; yy <= Math.floor(ny); yy++) {
    if (terrain.isSolid(f.x, yy)) {
      f.y = yy
      f.vy = 0
      return 'landed'
    }
  }
  f.y = ny
  return f.y > H + 20 ? 'sea' : 'falling'
}
