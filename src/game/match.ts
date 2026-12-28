import { FOODS } from '../data/foods.ts'
import { getLeader, type Leader, type LeaderId } from '../data/leaders.ts'
import type { FighterSync, NetMsg } from '../net/protocol.ts'
import type { NetLink } from '../net/transport.ts'
import {
  type AiMemory,
  type AiProfile,
  type AiShot,
  addAimError,
  newAiMemory,
  pickAttackItem,
  solveLanding,
  solveShot,
} from './ai.ts'
import {
  COLLAPSE_COUNT,
  collapsesThrough,
  type LandRange,
  landAfter,
  resolveCollapse,
  turnsToCollapse,
} from './collapse.ts'
import {
  ANGLE_RATE,
  COLLAPSE_EVERY,
  COLLAPSE_LINE_TIME,
  H,
  HIT_H,
  MOVE_BUDGET,
  MOVE_SPEED,
  NAME_TAG_H,
  NAME_TAG_Y,
  PATH_FPS,
  POWER_RATE,
  SEA_Y,
  W,
  WIND_MAX,
} from './constants.ts'
import type { Keys } from './input.ts'
import { getItem, isItemId, ITEMS, type ItemId } from './items.ts'
import {
  type Facing,
  type FighterState,
  type Outcome,
  type Slot,
  fallStep,
  isGrounded,
  resolveShot,
  trace,
  walkStep,
} from './physics.ts'
import { clamp, mulberry32, randInt } from './rng.ts'
import { sfx } from './sound.ts'
import { type MapLayout, Terrain } from './terrain.ts'

export type ControllerKind = 'local' | 'ai' | 'remote'
export type Role = 'solo' | 'host' | 'guest'
export type Phase = 'intro' | 'aim' | 'flight' | 'settle' | 'collapse' | 'over'

export interface AidConfig {
  showLastShot: boolean
  trajectoryHint: boolean
  hideWindNumber: boolean
}

export const STANDARD_AIDS: AidConfig = { showLastShot: true, trajectoryHint: false, hideWindNumber: false }

export interface FighterConfig {
  leaderId: LeaderId
  controller: ControllerKind
  maxHp: number
  turnTime: number
  aids: AidConfig
  ai?: { profile: AiProfile; ramp: number }
}

export interface MatchConfig {
  role: Role
  layout: MapLayout
  seed: number
  first: Slot
  fighters: [FighterConfig, FighterConfig]
  /** 이 화면을 보는 사람의 자리 (HUD 기준) */
  localSlot: Slot
  net?: NetLink
}

export interface LastShot {
  angle: number
  power: number
  x: number
  y: number
}

export interface Fighter {
  slot: Slot
  leader: Leader
  cfg: FighterConfig
  x: number
  y: number
  vy: number
  airborne: boolean
  facing: Facing
  angle: number
  power: number
  charging: boolean
  hp: number
  maxHp: number
  shownHp: number
  alive: boolean
  moveLeft: number
  walking: boolean
  walkClock: number
  walkHold: number
  hurt: number
  throwAnim: number
  lastShot: LastShot | null
  /** 이번 턴에 쓰려고 고른 아이템 */
  item: ItemId | null
  /** 이번 판에 이미 쓴 아이템 */
  used: ItemId[]
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
  size: number
  g: number
}

export interface Floater {
  x: number
  y: number
  text: string
  life: number
  color: string
  big: boolean
}

export interface Cloud {
  x: number
  y: number
  kind: number
}

export interface HudFighter {
  /** 곧 무너질 땅에 서 있다 */
  inDanger: boolean
  leaderId: LeaderId
  name: string
  country: string
  title: string
  hp: number
  maxHp: number
  shownHp: number
  alive: boolean
  item: ItemId | null
  used: ItemId[]
}

export interface HudState {
  phase: Phase
  turn: number
  active: Slot
  localSlot: Slot
  wind: number
  hideWindNumber: boolean
  timeLeft: number
  showTimer: boolean
  activeKind: ControllerKind
  activeIsMine: boolean
  angle: number
  power: number
  charging: boolean
  moveRatio: number
  lastShot: LastShot | null
  showLastShot: boolean
  fighters: [HudFighter, HudFighter]
  introSpeaker: Slot | null
  /** 대사 중인 정상의 발 위치 (월드 px) */
  introAnchor: { x: number; y: number } | null
  turnBanner: boolean
  /** 아이템 사용, 섬 붕괴처럼 잠깐 띄우는 한 줄 */
  notice: string | null
  /** 섬 끝이 무너지기까지 남은 턴 (1이면 이번 턴이 끝나고 바로). 더 무너질 땅이 없으면 null */
  collapseIn: number | null
  /** 다음에 무너지면 섬이 모두 사라진다 */
  collapseLast: boolean
  winner: Slot | -1 | null
  overTime: number
  disconnected: boolean
  waitingHost: boolean
}

interface AiState {
  memory: AiMemory
  plan: AiShot | null
  stage: 'think' | 'walk' | 'aim' | 'charge' | 'done'
  wait: number
  /** 이번 턴에 이미 피해 걸었다 */
  walked: boolean
}

interface CollapseState {
  from: LandRange
  to: LandRange
  /** 한쪽에서 무너질 줄 수와 지금까지 무너진 줄 수 */
  lines: number
  done: number
  t: number
}

export const INTRO_LINE_TIME = 2.6
/** 대사를 넘기던 손이 첫 턴까지 이어질 수 있는 시간. 이 안에 눌렀다가 바로 뗀 스페이스로는 던지지 않는다 */
const SLIP_TIME = 1.5
/** 힘이 이만큼 모이기 전에 떼면 '바로 뗐다'고 본다. 이 힘으로는 멀어야 60px쯤 날아가고, 상대는 250px 넘게 떨어져 있다 */
const SLIP_POWER = 25
const SETTLE_TIME = 0.9
/** 더블 아이템: 첫 번째가 떨어지고 두 번째를 던지기까지 */
const REPEAT_TIME = 0.45
/** 컴퓨터가 무너질 땅에서 이만큼 안쪽까지 물러난다(px) */
const RETREAT_MARGIN = 6
const AIM_SEND_INTERVAL = 1 / 15

const round2 = (v: number) => Math.round(v * 100) / 100

/** 음식이 터질 때 튀는 색 (테두리 색 제외) */
function foodColors(id: LeaderId): string[] {
  return Object.entries(FOODS[id].colors)
    .filter(([key]) => key !== 'O')
    .map(([, color]) => color)
}

export class Match {
  readonly cfg: MatchConfig
  readonly terrain: Terrain
  readonly fighters: [Fighter, Fighter]
  phase: Phase = 'intro'
  active: Slot
  turn = 0
  wind = 0
  timeLeft = 0
  clock = 0
  introIndex = 0
  introTime = 0
  turnStartedAt = -10
  /** 지금 모으는 힘이 대사를 넘기려고 누른 스페이스일 수 있다 */
  private maybeSlip = false
  projectile: { x: number; y: number } | null = null
  winner: Slot | -1 | null = null
  overTime = 0
  disconnected = false
  shake = 0
  particles: Particle[] = []
  floaters: Floater[] = []
  clouds: Cloud[] = []

  private readonly rng: () => number
  private readonly fxRng: () => number
  private readonly ai: [AiState | null, AiState | null]
  private flight: { outcome: Outcome; t: number } | null = null
  private pendingAfter: FighterState[] | null = null
  private settleTime = 0
  private settleRest = SETTLE_TIME
  private settleDone = false
  /** 더블 아이템: 정리가 끝나면 한 번 더 던진다 */
  private again = false
  private collapse: CollapseState | null = null
  private notice: { text: string; until: number } | null = null
  private queue: NetMsg[] = []
  private unsubs: Array<() => void> = []
  private awaitingShot = false
  private aimSendTimer = 0
  private lastAimKey = ''
  private lastTick = -1
  private angleHold = 0
  private angleAcc = 0
  private stepDistance = 0

  constructor(cfg: MatchConfig) {
    this.cfg = cfg
    this.terrain = new Terrain(cfg.layout.heights)
    this.rng = mulberry32(cfg.seed)
    this.fxRng = mulberry32((cfg.seed ^ 0x9e3779b9) >>> 0)
    this.active = cfg.first
    this.fighters = [this.makeFighter(0), this.makeFighter(1)]
    this.ai = [this.makeAi(0), this.makeAi(1)]
    for (let i = 0; i < 5; i++) {
      this.clouds.push({ x: this.fxRng() * W, y: 12 + this.fxRng() * 70, kind: i % 3 })
    }
    if (cfg.net) {
      this.unsubs.push(cfg.net.onMessage((msg) => this.onNet(msg)))
      this.unsubs.push(
        cfg.net.onClose(() => {
          this.disconnected = true
        }),
      )
    }
  }

  private makeFighter(slot: Slot): Fighter {
    const fc = this.cfg.fighters[slot]
    const x = this.cfg.layout.spawns[slot]
    const y = this.terrain.groundAt(x, 0) ?? H - 1
    return {
      slot,
      leader: getLeader(fc.leaderId),
      cfg: fc,
      x,
      y,
      vy: 0,
      airborne: false,
      facing: slot === 0 ? 1 : -1,
      angle: 45,
      power: 0,
      charging: false,
      hp: fc.maxHp,
      maxHp: fc.maxHp,
      shownHp: fc.maxHp,
      alive: true,
      moveLeft: MOVE_BUDGET,
      walking: false,
      walkClock: 0,
      walkHold: 0,
      hurt: 0,
      throwAnim: 0,
      lastShot: null,
      item: null,
      used: [],
    }
  }

  private makeAi(slot: Slot): AiState | null {
    if (this.cfg.fighters[slot].controller !== 'ai') return null
    return { memory: newAiMemory(), plan: null, stage: 'think', wait: 1, walked: false }
  }

  dispose(): void {
    for (const unsub of this.unsubs) unsub()
    this.unsubs = []
  }

  get isAuthority(): boolean {
    return this.cfg.role !== 'guest'
  }

  get introSpeaker(): Slot | null {
    return this.phase === 'intro' && this.introIndex < 2 ? (this.introIndex as Slot) : null
  }

  skipIntroLine(): void {
    if (this.phase !== 'intro' || this.introIndex >= 2) return
    this.introIndex++
    this.introTime = 0
    if (this.introIndex < 2) sfx.taunt()
  }

  update(dt: number, keys: Keys): void {
    this.clock += dt
    if (this.cfg.role === 'guest') this.drainQueue()
    switch (this.phase) {
      case 'intro':
        this.updateIntro(dt, keys)
        break
      case 'aim':
        this.updateAim(dt, keys)
        break
      case 'flight':
        this.updateFlight(dt)
        break
      case 'settle':
        this.updateSettle(dt)
        break
      case 'collapse':
        this.updateCollapse(dt)
        break
      case 'over':
        this.overTime += dt
        break
    }
    this.updateEffects(dt)
  }

  // ── 등장 대사 ─────────────────────────────────

  private updateIntro(dt: number, keys: Keys): void {
    if (this.introIndex < 2) {
      if (this.introTime === 0 && this.introIndex === 0) sfx.taunt()
      this.introTime += dt
      if (keys.wasPressed('Space') || keys.wasPressed('Enter') || this.introTime >= INTRO_LINE_TIME) {
        this.skipIntroLine()
      }
      return
    }
    if (this.isAuthority) this.beginTurn(this.cfg.first)
  }

  // ── 턴 ───────────────────────────────────────

  private beginTurn(slot: Slot): void {
    this.turn++
    this.active = slot
    this.wind = randInt(this.rng, -WIND_MAX, WIND_MAX)
    this.prepareTurn(slot, this.fighters[slot].cfg.turnTime)
    if (this.cfg.role === 'host') {
      this.send({ t: 'turn', turn: this.turn, active: slot, wind: this.wind, time: this.timeLeft, fighters: this.sync() })
    }
  }

  private prepareTurn(slot: Slot, time: number): void {
    const f = this.fighters[slot]
    f.moveLeft = MOVE_BUDGET
    f.power = 0
    f.charging = false
    for (const each of this.fighters) each.item = null
    this.timeLeft = time
    this.phase = 'aim'
    this.introIndex = 2
    this.awaitingShot = false
    this.lastTick = -1
    this.turnStartedAt = this.clock
    const ai = this.ai[slot]
    if (ai) {
      ai.stage = 'think'
      ai.plan = null
      ai.wait = 0.7 + this.fxRng() * 0.6
      ai.walked = false
    }
  }

  /** 턴이 끝났다 (방장/솔로만): 무너질 차례면 섬부터 무너뜨리고, 아니면 바로 상대 차례 */
  private endTurn(): void {
    const step = collapsesThrough(this.turn)
    if (step === collapsesThrough(this.turn - 1)) {
      this.beginTurn((1 - this.active) as Slot)
      return
    }
    const after = resolveCollapse(this.terrain, this.states(), step)
    if (this.cfg.role === 'host') this.send({ t: 'collapse', step, after })
    this.startCollapse(step, after)
  }

  private updateAim(dt: number, keys: Keys): void {
    const f = this.fighters[this.active]
    if (f.cfg.controller !== 'ai') {
      this.timeLeft = Math.max(0, this.timeLeft - dt)
      if (f.cfg.controller === 'local') {
        const s = Math.ceil(this.timeLeft)
        if (s > 0 && s <= 5 && s !== this.lastTick) {
          this.lastTick = s
          sfx.tick()
        }
      }
      if (this.isAuthority && this.timeLeft <= 0) {
        if (f.charging) this.fire(Math.round(f.angle), Math.round(f.power))
        else this.skipThrow()
        return
      }
    }

    if (f.cfg.controller === 'local') this.updateLocal(f, dt, keys)
    else if (f.cfg.controller === 'ai') this.updateAi(f, dt)
    if (f.cfg.controller !== 'remote') this.applyGravity(f, dt)

    if (this.isAuthority && f.alive && f.y > H + 10) {
      f.alive = false
      f.hp = 0
      this.finish()
      return
    }
    this.sendAim(f, dt)
  }

  /** 발밑이 비었으면 한 프레임 떨어뜨린다. 아직 떨어지는 중이면 true */
  private applyGravity(f: Fighter, dt: number): boolean {
    if (f.y > H + 30) return false
    if (!f.airborne) {
      if (isGrounded(this.terrain, f.x, f.y)) return false
      f.airborne = true
      f.vy = 0
    }
    const dry = f.y < SEA_Y
    if (fallStep(this.terrain, f, dt) === 'landed') {
      f.airborne = false
      sfx.step()
    } else if (dry && f.y >= SEA_Y) {
      this.splash(f.x)
    }
    return true
  }

  /** 한 프레임 걷기. 조금이라도 움직였으면 true */
  private walk(f: Fighter, dir: Facing, dt: number): boolean {
    f.facing = dir
    if (f.moveLeft <= 0) return false
    const r = walkStep(this.terrain, f, dir, Math.min(f.moveLeft, MOVE_SPEED * dt))
    f.moveLeft = Math.max(0, f.moveLeft - r.moved)
    if (r.moved > 0) {
      f.walking = true
      f.walkClock += dt
      this.stepDistance += r.moved
      if (this.stepDistance > 6) {
        this.stepDistance = 0
        sfx.step()
      }
    }
    if (r.fell) {
      f.airborne = true
      f.vy = 0
    }
    return r.moved > 0
  }

  private updateLocal(f: Fighter, dt: number, keys: Keys): void {
    f.walking = false
    if (this.awaitingShot || f.airborne || !f.alive) return

    for (const item of ITEMS) if (keys.wasPressed(item.code)) this.toggleItem(f, item.id)

    const left = keys.isDown('ArrowLeft')
    const right = keys.isDown('ArrowRight')
    if (!f.charging && left !== right) this.walk(f, left ? -1 : 1, dt)

    const up = keys.isDown('ArrowUp')
    const down = keys.isDown('ArrowDown')
    const tap = keys.pressCount('ArrowUp') - keys.pressCount('ArrowDown')
    if (tap !== 0) {
      // 아주 짧게 톡 친 키도 한 프레임 안에서 놓치지 않는다
      f.angle = clamp(Math.round(f.angle) + tap, 0, 90)
      this.angleHold = 0
      this.angleAcc = 0
    } else if (up !== down) {
      // 꾹 누르고 있으면 0.28초 뒤부터 빠르게 바뀐다
      const dir = up ? 1 : -1
      this.angleHold += dt
      if (this.angleHold > 0.28) {
        this.angleAcc += ANGLE_RATE * dt
        while (this.angleAcc >= 1) {
          this.angleAcc -= 1
          f.angle = clamp(Math.round(f.angle) + dir, 0, 90)
        }
      }
    } else {
      this.angleHold = 0
      this.angleAcc = 0
    }

    if (!f.charging && keys.wasPressed('Space')) {
      f.charging = true
      f.power = 0
      this.maybeSlip = this.turn === 1 && this.clock - this.turnStartedAt < SLIP_TIME
    }
    if (f.charging) {
      f.power = Math.min(100, f.power + POWER_RATE * dt)
      if (keys.wasReleased('Space') || !keys.isDown('Space')) {
        if (this.maybeSlip && f.power < SLIP_POWER) {
          f.charging = false
          f.power = 0
        } else this.requestFire(f)
      }
    }
  }

  /** 이번 턴에 쓸 아이템을 고르거나(다시 누르면) 취소한다. 던지는 순간 소모된다. */
  private toggleItem(f: Fighter, id: ItemId): void {
    if (f.used.includes(id)) {
      sfx.deny()
      return
    }
    f.item = f.item === id ? null : id
    sfx.select()
  }

  /** 상대 화면에서 온 아이템: 이미 쓴 것이면 무시한다 */
  private usable(f: Fighter, id: unknown): ItemId | null {
    return isItemId(id) && !f.used.includes(id) ? id : null
  }

  private updateAi(f: Fighter, dt: number): void {
    const ai = this.ai[f.slot]
    const cfg = f.cfg.ai
    f.walking = false
    if (!ai || !cfg || !f.alive || f.airborne) return
    if (ai.stage === 'think') {
      ai.wait -= dt
      if (ai.wait > 0) return
      if (!ai.walked && this.wayToSafety(f) !== 0) {
        ai.stage = 'walk'
        return
      }
      ai.plan = this.planAiShot(f, ai.memory, cfg.profile, cfg.ramp)
      f.facing = ai.plan.facing
      ai.stage = 'aim'
      return
    }
    if (ai.stage === 'walk') {
      const dir = this.wayToSafety(f)
      if (dir !== 0 && this.walk(f, dir, dt)) return
      ai.walked = true
      ai.stage = 'think'
      ai.wait = 0.4
      return
    }
    const plan = ai.plan
    if (!plan) return
    if (ai.stage === 'aim') {
      const diff = plan.angle - f.angle
      const step = ANGLE_RATE * 1.6 * dt
      if (Math.abs(diff) <= step) {
        f.angle = plan.angle
        ai.stage = 'charge'
        ai.wait = 0.35
      } else {
        f.angle += Math.sign(diff) * step
      }
      return
    }
    if (ai.stage === 'charge') {
      if (ai.wait > 0) {
        ai.wait -= dt
        return
      }
      f.charging = true
      f.power = Math.min(plan.power, f.power + POWER_RATE * dt)
      if (f.power >= plan.power) {
        ai.stage = 'done'
        this.fire(plan.angle, plan.power)
      }
    }
  }

  /** 곧 무너질 땅(가장자리 조금 안쪽까지)에 서 있으면 피할 방향, 안전하면 0 */
  private wayToSafety(f: Fighter): Facing | 0 {
    const land = this.landAfterWarning()
    if (!land || land.left > land.right) return 0
    if (f.x < land.left + RETREAT_MARGIN) return 1
    if (f.x > land.right - RETREAT_MARGIN) return -1
    return 0
  }

  private planAiShot(f: Fighter, memory: AiMemory, profile: AiProfile, ramp: number): AiShot {
    const target = this.fighters[1 - f.slot]
    const land = this.landAfterWarning()
    const lastChance = land !== null && land.left > land.right
    if (land && !lastChance && this.inDanger(f) && !f.used.includes('move')) {
      // 구덩이에 막혀 걸어서는 못 피했다: 이동 아이템으로 안쪽에 떨어진다
      f.item = 'move'
      const goal = f.x < land.left ? land.left + 40 : land.right - 40
      const best = solveLanding(this.terrain, this.fighters, f.slot, goal, this.wind)
      return addAimError(best, profile, newAiMemory(), goal, ramp, this.fxRng)
    }
    const itemProfile = lastChance ? { ...profile, itemRate: 1 } : profile
    f.item = pickAttackItem(itemProfile, f.used, target.hp, Math.ceil(this.turn / 2), this.fxRng)
    const best = solveShot(this.terrain, this.fighters, f.slot, target.slot, this.wind)
    return addAimError(best, profile, memory, target.x, ramp, this.fxRng)
  }

  private requestFire(f: Fighter): void {
    const angle = Math.round(f.angle)
    const power = Math.round(f.power)
    f.charging = false
    f.power = power
    if (this.isAuthority) {
      this.fire(angle, power)
    } else {
      this.awaitingShot = true
      this.send({ t: 'fire', slot: f.slot, x: f.x, y: f.y, facing: f.facing, angle, power, item: f.item })
    }
  }

  // ── 투척 (판정은 방장/솔로만) ───────────────────

  private fire(angle: number, power: number, second = false): void {
    const f = this.fighters[this.active]
    f.charging = false
    const outcome = resolveShot(this.terrain, this.states(), {
      slot: f.slot,
      x: f.x,
      y: f.y,
      facing: f.facing,
      angle,
      power,
      wind: this.wind,
      item: f.item,
      second,
    })
    if (this.cfg.role === 'host') this.send({ t: 'shot', outcome })
    this.startFlight(outcome)
  }

  private startFlight(outcome: Outcome): void {
    const { input } = outcome
    const f = this.fighters[input.slot]
    f.x = input.x
    f.y = input.y
    f.facing = input.facing
    f.angle = input.angle
    f.power = input.power
    f.charging = false
    f.walking = false
    f.airborne = false
    f.throwAnim = 0.3
    f.item = input.item
    if (input.item) {
      if (!f.used.includes(input.item)) f.used.push(input.item)
      this.say(input.second ? '한 번 더!' : getItem(input.item).shout)
    }
    this.flight = { outcome, t: 0 }
    this.projectile = { x: outcome.path[0], y: outcome.path[1] }
    this.phase = 'flight'
    this.awaitingShot = false
    sfx.throw()
  }

  private updateFlight(dt: number): void {
    const fl = this.flight
    if (!fl) return
    const prev = fl.t
    fl.t += dt
    const path = fl.outcome.path
    const n = path.length / 2
    const pos = fl.t * PATH_FPS
    if (pos >= n - 1) {
      this.impact(fl.outcome)
      return
    }
    const i = Math.floor(pos)
    const k = pos - i
    this.projectile = {
      x: path[i * 2] + (path[i * 2 + 2] - path[i * 2]) * k,
      y: path[i * 2 + 1] + (path[i * 2 + 3] - path[i * 2 + 1]) * k,
    }
    if (Math.floor(fl.t * 30) !== Math.floor(prev * 30)) {
      const { item } = fl.outcome.input
      this.particles.push({
        x: this.projectile.x,
        y: this.projectile.y,
        vx: 0,
        vy: 0,
        life: item ? 0.45 : 0.3,
        color: item ? getItem(item).glow : '#eef2ff',
        size: item ? 2 : 1,
        g: 0,
      })
    }
  }

  private impact(o: Outcome): void {
    this.flight = null
    this.projectile = null
    for (const c of o.craters) this.terrain.carve(c.x, c.y, c.r)
    const { impact } = o
    if (o.moved) {
      this.warp(o)
    } else if (impact.kind === 'ground' || impact.kind === 'fighter') {
      this.burst(impact.x, impact.y, 12, ['#a86b3c', '#7a4a2a', '#c48a52', '#5fbf3b'])
      this.burst(impact.x, impact.y, 12, foodColors(this.fighters[o.input.slot].leader.id))
      this.shake = 0.25
      if (o.hits.some((h) => h.direct)) sfx.hit()
      else sfx.thud()
    } else if (impact.kind === 'sea') {
      this.splash(impact.x)
    }
    if (o.input.item === 'move' && !o.moved) this.say('이동 실패! 섬 밖에 떨어졌어요')
    for (const h of o.hits) {
      const t = this.fighters[h.slot]
      t.hurt = 0.7
      this.floaters.push({
        x: t.x,
        // 이름표에 가려지지 않게 그 위에서 떠오른다
        y: t.y - NAME_TAG_Y - NAME_TAG_H - (h.direct ? 12 : 7),
        text: `-${h.amount}`,
        life: 1.3,
        color: h.direct ? '#ffd23f' : '#ffffff',
        big: h.direct,
      })
    }
    o.after.forEach((a, s) => {
      const f = this.fighters[s]
      f.hp = a.hp
      f.alive = a.alive
    })
    const shooter = this.fighters[o.input.slot]
    shooter.lastShot = {
      angle: o.input.angle,
      power: o.input.power,
      x: clamp(impact.x, 2, W - 3),
      y: impact.kind === 'sea' ? SEA_Y : clamp(impact.y, 2, H - 2),
    }
    this.startSettle(o.after, o.again ? REPEAT_TIME : SETTLE_TIME, o.again)
  }

  /** 이동 아이템: 던진 정상이 떨어진 자리로 옮겨 간다 */
  private warp(o: Outcome): void {
    const f = this.fighters[o.input.slot]
    const to = o.after[o.input.slot]
    const colors = [getItem('move').glow, '#a8f0cc', '#ffffff']
    this.burst(f.x, f.y - HIT_H / 2, 12, colors)
    f.x = to.x
    f.y = to.y
    f.facing = this.fighters[1 - f.slot].x >= f.x ? 1 : -1
    this.burst(f.x, f.y - HIT_H / 2, 16, colors)
    sfx.warp()
  }

  /** 던지지 않고 시간이 다 됐다: 떨어지는 중이면 땅에 닿기를 기다렸다가 턴을 끝낸다 */
  private skipThrow(): void {
    this.startSettle(null, 0.15, false)
  }

  private startSettle(after: FighterState[] | null, rest: number, again: boolean): void {
    this.pendingAfter = after
    this.phase = 'settle'
    this.settleTime = 0
    this.settleRest = rest
    this.settleDone = false
    this.again = again
  }

  private updateSettle(dt: number): void {
    this.settleTime += dt
    const moving = this.dropFighters(dt)
    if (this.settleDone || this.settleTime < this.settleRest || moving) return
    this.applyPending()
    if (!this.isAuthority) return
    const f = this.fighters[this.active]
    if (this.fighters.some((each) => !each.alive)) this.finish()
    else if (this.again) this.fire(f.angle, f.power, true)
    else this.endTurn()
  }

  /** 두 정상 모두 발밑이 비었으면 떨어뜨린다. 누구라도 떨어지는 중이면 true */
  private dropFighters(dt: number): boolean {
    const falling = this.fighters.map((f) => this.applyGravity(f, dt))
    return falling.some(Boolean)
  }

  /** 방장이 계산한 결과(위치, 체력)로 맞추고 정리를 끝낸다 */
  private applyPending(): void {
    this.pendingAfter?.forEach((a, s) => {
      const f = this.fighters[s]
      f.x = a.x
      f.y = a.y
      f.hp = a.hp
      f.alive = a.alive
      f.airborne = false
      f.vy = 0
    })
    this.pendingAfter = null
    this.settleDone = true
    if (!this.isAuthority) return
    for (const f of this.fighters) {
      if (!f.alive || f.y <= H) continue
      f.alive = false
      f.hp = 0
    }
  }

  // ── 섬 붕괴 ──────────────────────────────────

  /** 붕괴가 코앞이라 가장자리에 경고를 보일 때, 무너진 뒤에 남을 땅. 아직 멀었으면 null */
  landAfterWarning(): LandRange | null {
    const left = turnsToCollapse(this.turn)
    if (this.turn === 0 || left === null || left > COLLAPSE_EVERY) return null
    return landAfter(collapsesThrough(this.turn - 1) + 1)
  }

  private inDanger(f: Fighter): boolean {
    const land = this.landAfterWarning()
    return land !== null && f.alive && (Math.floor(f.x) < land.left || Math.floor(f.x) > land.right)
  }

  private startCollapse(step: number, after: FighterState[]): void {
    const from = landAfter(step - 1)
    const to = landAfter(step)
    this.collapse = { from, to, lines: Math.max(to.left - from.left, from.right - to.right), done: 0, t: 0 }
    this.pendingAfter = after
    this.settleDone = false
    this.awaitingShot = false
    this.fighters[this.active].charging = false
    this.phase = 'collapse'
    this.say(to.left > to.right ? '섬이 모두 무너져요!' : '섬 끝이 무너져요!')
    sfx.rumble()
  }

  /** 바깥쪽부터 안쪽으로 한 줄씩 무너뜨리고, 발밑이 사라진 정상을 떨어뜨린다 */
  private updateCollapse(dt: number): void {
    const c = this.collapse
    if (!c) return
    c.t += dt
    while (c.done < c.lines && c.t >= c.done * COLLAPSE_LINE_TIME) {
      if (c.from.left + c.done < c.to.left) this.crumbleLine(c.from.left + c.done)
      if (c.from.right - c.done > c.to.right) this.crumbleLine(c.from.right - c.done)
      c.done++
      this.shake = Math.max(this.shake, 0.12)
    }
    const moving = this.dropFighters(dt)
    if (this.settleDone || moving || c.t < c.lines * COLLAPSE_LINE_TIME + 0.5) return
    this.applyPending()
    if (!this.isAuthority) return
    if (this.fighters.some((f) => !f.alive)) this.finish()
    else this.beginTurn((1 - this.active) as Slot)
  }

  private crumbleLine(x: number): void {
    const colors = ['#a86b3c', '#7a4a2a', '#c48a52', '#734628']
    const top = this.terrain.groundAt(x, 0) ?? SEA_Y
    for (let y = top; y < SEA_Y; y += 4 + Math.floor(this.fxRng() * 5)) {
      this.particles.push({
        x,
        y,
        vx: (this.fxRng() - 0.5) * 24,
        vy: this.fxRng() * 40,
        life: 0.5 + this.fxRng() * 0.6,
        color: y < top + 3 ? '#5fbf3b' : colors[Math.floor(this.fxRng() * colors.length)],
        size: this.fxRng() < 0.5 ? 2 : 1,
        g: 1,
      })
    }
    this.terrain.crumble(x)
  }

  private finish(): void {
    const [a, b] = this.fighters
    // 섬이 무너져 함께 빠졌으면 체력이 더 많이 남은 쪽이 이긴다 (한쪽만 쓰러졌으면 그 상대가 이긴다)
    const score = (f: Fighter) => (f.alive ? 2 : f.hp / f.maxHp)
    const winner: Slot | -1 = score(a) > score(b) ? 0 : score(b) > score(a) ? 1 : -1
    if (this.cfg.role === 'host') this.send({ t: 'over', winner, fighters: this.sync() })
    this.endMatch(winner)
  }

  private endMatch(winner: Slot | -1): void {
    this.phase = 'over'
    this.winner = winner
    this.overTime = 0
    for (const f of this.fighters) {
      f.charging = false
      f.walking = false
    }
    if (winner === this.cfg.localSlot) sfx.win()
    else sfx.lose()
  }

  // ── 네트워크 ─────────────────────────────────

  private send(msg: NetMsg): void {
    this.cfg.net?.send(msg)
  }

  private sync(): [FighterSync, FighterSync] {
    const s = (f: Fighter): FighterSync => ({
      x: f.x,
      y: f.y,
      hp: f.hp,
      alive: f.alive,
      facing: f.facing,
      angle: Math.round(f.angle),
    })
    return [s(this.fighters[0]), s(this.fighters[1])]
  }

  private applySync(list: [FighterSync, FighterSync]): void {
    list.forEach((s, i) => {
      const f = this.fighters[i]
      f.x = s.x
      f.y = s.y
      f.hp = s.hp
      f.alive = s.alive
      f.facing = s.facing
      f.angle = s.angle
      f.airborne = false
      f.vy = 0
    })
  }

  private states(): FighterState[] {
    return this.fighters.map((f) => ({ x: f.x, y: f.y, hp: f.hp, alive: f.alive }))
  }

  private onNet(msg: NetMsg): void {
    if (msg.t === 'aim') {
      this.applyRemoteAim(msg)
      return
    }
    if (msg.t === 'leave') {
      this.disconnected = true
      return
    }
    if (this.cfg.role === 'host') {
      if (msg.t === 'fire') this.onRemoteFire(msg)
      return
    }
    if (msg.t === 'turn' || msg.t === 'shot' || msg.t === 'collapse' || msg.t === 'over') this.queue.push(msg)
  }

  private drainQueue(): void {
    while (this.queue.length > 0) {
      const busy = this.phase === 'flight' || ((this.phase === 'settle' || this.phase === 'collapse') && !this.settleDone)
      if (busy) return
      const msg = this.queue.shift()
      if (!msg) return
      if (msg.t === 'turn') {
        this.turn = msg.turn
        this.active = msg.active
        this.wind = msg.wind
        this.applySync(msg.fighters)
        this.prepareTurn(msg.active, msg.time)
      } else if (msg.t === 'shot') {
        this.startFlight(msg.outcome)
      } else if (msg.t === 'collapse') {
        this.startCollapse(msg.step, msg.after)
      } else if (msg.t === 'over') {
        this.applySync(msg.fighters)
        this.endMatch(msg.winner)
      }
    }
  }

  private applyRemoteAim(msg: Extract<NetMsg, { t: 'aim' }>): void {
    const f = this.fighters[msg.slot]
    if (f.cfg.controller !== 'remote' || this.phase !== 'aim' || this.active !== msg.slot) return
    const moved = Math.abs(msg.x - f.x) > 0.01
    f.x = msg.x
    f.y = msg.y
    f.facing = msg.facing
    f.angle = msg.angle
    f.power = msg.power
    f.charging = msg.charging
    f.moveLeft = msg.moveLeft
    f.item = this.usable(f, msg.item)
    if (moved) {
      f.walking = true
      f.walkClock += AIM_SEND_INTERVAL
      f.walkHold = 0.15
    }
  }

  private onRemoteFire(msg: Extract<NetMsg, { t: 'fire' }>): void {
    if (this.phase !== 'aim' || this.active !== msg.slot) return
    const f = this.fighters[msg.slot]
    if (f.cfg.controller !== 'remote') return
    f.x = msg.x
    f.y = msg.y
    f.facing = msg.facing
    f.item = this.usable(f, msg.item)
    this.fire(clamp(Math.round(msg.angle), 0, 90), clamp(Math.round(msg.power), 0, 100))
  }

  private sendAim(f: Fighter, dt: number): void {
    if (!this.cfg.net || f.cfg.controller !== 'local') return
    this.aimSendTimer -= dt
    if (this.aimSendTimer > 0) return
    this.aimSendTimer = AIM_SEND_INTERVAL
    const msg = {
      t: 'aim' as const,
      slot: f.slot,
      x: round2(f.x),
      y: round2(f.y),
      facing: f.facing,
      angle: Math.round(f.angle),
      power: Math.round(f.power),
      charging: f.charging,
      moveLeft: Math.round(f.moveLeft),
      item: f.item,
    }
    const key = `${msg.x},${msg.y},${msg.facing},${msg.angle},${msg.power},${msg.charging},${msg.item}`
    if (key === this.lastAimKey) return
    this.lastAimKey = key
    this.send(msg)
  }

  // ── 효과 ────────────────────────────────────

  private say(text: string, seconds = 1.6): void {
    this.notice = { text, until: this.clock + seconds }
  }

  private splash(x: number): void {
    this.burst(x, SEA_Y, 14, ['#9fd0ff', '#ffffff', '#3f80e0'])
    sfx.splash()
  }

  private burst(x: number, y: number, n: number, colors: string[]): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.1 + this.fxRng() * 0.8)
      const s = 40 + this.fxRng() * 70
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + this.fxRng() * 0.5,
        color: colors[i % colors.length],
        size: this.fxRng() < 0.3 ? 2 : 1,
        g: 1,
      })
    }
  }

  private updateEffects(dt: number): void {
    for (const f of this.fighters) {
      if (f.hurt > 0) f.hurt = Math.max(0, f.hurt - dt)
      if (f.throwAnim > 0) f.throwAnim = Math.max(0, f.throwAnim - dt)
      if (f.walkHold > 0) {
        f.walkHold -= dt
        if (f.walkHold <= 0 && f.cfg.controller === 'remote') f.walking = false
      }
      const diff = f.hp - f.shownHp
      f.shownHp = Math.abs(diff) < 0.5 ? f.hp : f.shownHp + Math.sign(diff) * Math.min(Math.abs(diff), 60 * dt)
    }
    this.particles = this.particles.filter((p) => {
      p.life -= dt
      p.vy += 220 * p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      return p.life > 0 && p.y < H + 4
    })
    this.floaters = this.floaters.filter((fl) => {
      fl.life -= dt
      fl.y -= 16 * dt
      return fl.life > 0
    })
    const speed = this.wind * 2.4
    for (const c of this.clouds) {
      c.x += speed * dt
      if (c.x > W + 40) c.x = -40
      else if (c.x < -40) c.x = W + 40
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt)
  }

  // ── 화면용 정보 ──────────────────────────────

  /** 섬 밖 바다에 빠졌다 */
  fellInSea(slot: Slot): boolean {
    return this.fighters[slot].y > H
  }

  /** 둘 다 바다에 빠져서 남은 체력으로 승부가 났다 */
  get wonByHp(): boolean {
    return this.winner !== null && this.winner !== -1 && this.fighters.every((f) => !f.alive)
  }

  /** 쉬움: 발사 전 궤적 앞부분(0.75초) */
  hintPath(): number[] | null {
    if (this.phase !== 'aim') return null
    const f = this.fighters[this.active]
    if (f.cfg.controller !== 'local' || !f.cfg.aids.trajectoryHint || f.airborne || this.awaitingShot) return null
    const power = f.charging ? f.power : (f.lastShot?.power ?? 50)
    return trace(
      this.terrain,
      this.fighters,
      { slot: f.slot, x: f.x, y: f.y, facing: f.facing, angle: Math.round(f.angle), power: Math.round(power), wind: this.wind },
      true,
      0.75,
    ).path
  }

  /** 지금 조준 중인 정상이 이 화면의 주인이고 직전 투척 표시가 켜져 있으면 그 기록 */
  visibleLastShot(): LastShot | null {
    if (this.phase !== 'aim') return null
    const f = this.fighters[this.active]
    if (f.slot !== this.cfg.localSlot || f.cfg.controller !== 'local' || !f.cfg.aids.showLastShot) return null
    return f.lastShot
  }

  hud(): HudState {
    const f = this.fighters[this.active]
    const me = this.fighters[this.cfg.localSlot]
    const speaker = this.introSpeaker
    const hf = (x: Fighter): HudFighter => ({
      leaderId: x.leader.id,
      name: x.leader.name,
      country: x.leader.country,
      title: x.leader.title,
      hp: x.hp,
      maxHp: x.maxHp,
      shownHp: Math.round(x.shownHp),
      alive: x.alive,
      item: x.item,
      used: x.used,
      inDanger: this.inDanger(x),
    })
    return {
      phase: this.phase,
      turn: this.turn,
      active: this.active,
      localSlot: this.cfg.localSlot,
      wind: this.wind,
      hideWindNumber: me.cfg.aids.hideWindNumber,
      timeLeft: Math.ceil(this.timeLeft),
      showTimer: f.cfg.controller !== 'ai',
      activeKind: f.cfg.controller,
      activeIsMine: f.slot === this.cfg.localSlot && f.cfg.controller === 'local',
      angle: Math.round(f.angle),
      power: Math.round(f.power),
      charging: f.charging,
      moveRatio: f.moveLeft / MOVE_BUDGET,
      lastShot: me.lastShot,
      showLastShot: me.cfg.aids.showLastShot,
      fighters: [hf(this.fighters[0]), hf(this.fighters[1])],
      introSpeaker: speaker,
      introAnchor:
        speaker === null ? null : { x: Math.round(this.fighters[speaker].x), y: Math.round(this.fighters[speaker].y) },
      turnBanner: this.phase === 'aim' && this.clock - this.turnStartedAt < 1.3,
      notice: this.notice && this.phase !== 'aim' && this.clock < this.notice.until ? this.notice.text : null,
      collapseIn: turnsToCollapse(this.turn),
      collapseLast: collapsesThrough(this.turn - 1) === COLLAPSE_COUNT - 1,
      winner: this.winner,
      overTime: Math.floor(this.overTime * 4) / 4,
      disconnected: this.disconnected,
      waitingHost: this.cfg.role === 'guest' && this.phase === 'intro' && this.introIndex >= 2,
    }
  }
}
