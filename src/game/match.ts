import { getLeader, type Leader, type LeaderId } from '../data/leaders.ts'
import type { FighterSync, NetMsg } from '../net/protocol.ts'
import type { NetLink } from '../net/transport.ts'
import { type AiMemory, type AiProfile, type AiShot, addAimError, newAiMemory, solveShot } from './ai.ts'
import { ANGLE_RATE, H, HIT_H, MOVE_BUDGET, MOVE_SPEED, PATH_FPS, POWER_RATE, SEA_Y, W, WIND_MAX } from './constants.ts'
import type { Keys } from './input.ts'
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
export type Phase = 'intro' | 'aim' | 'flight' | 'settle' | 'over'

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
  leaderId: LeaderId
  name: string
  country: string
  title: string
  hp: number
  maxHp: number
  shownHp: number
  alive: boolean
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
  winner: Slot | -1 | null
  overTime: number
  disconnected: boolean
  waitingHost: boolean
}

interface AiState {
  memory: AiMemory
  plan: AiShot | null
  stage: 'think' | 'aim' | 'charge' | 'done'
  wait: number
}

export const INTRO_LINE_TIME = 2.6
const SETTLE_TIME = 0.9
const AIM_SEND_INTERVAL = 1 / 15

const round2 = (v: number) => Math.round(v * 100) / 100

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
  private settleDone = false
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
    }
  }

  private makeAi(slot: Slot): AiState | null {
    if (this.cfg.fighters[slot].controller !== 'ai') return null
    return { memory: newAiMemory(), plan: null, stage: 'think', wait: 1 }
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
    }
  }

  private nextTurn(): void {
    this.beginTurn((1 - this.active) as Slot)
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
        else this.nextTurn()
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

  private applyGravity(f: Fighter, dt: number): void {
    if (!f.alive || f.y > H + 30) return
    if (!f.airborne && !isGrounded(this.terrain, f.x, f.y)) {
      f.airborne = true
      f.vy = 0
    }
    if (f.airborne && fallStep(this.terrain, f, dt) === 'landed') {
      f.airborne = false
      sfx.step()
    }
  }

  private updateLocal(f: Fighter, dt: number, keys: Keys): void {
    f.walking = false
    if (this.awaitingShot || f.airborne || !f.alive) return

    const left = keys.isDown('ArrowLeft')
    const right = keys.isDown('ArrowRight')
    if (!f.charging && left !== right) {
      const dir: Facing = left ? -1 : 1
      f.facing = dir
      if (f.moveLeft > 0) {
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
      }
    }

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
    }
    if (f.charging) {
      f.power = Math.min(100, f.power + POWER_RATE * dt)
      if (keys.wasReleased('Space') || !keys.isDown('Space')) this.requestFire(f)
    }
  }

  private updateAi(f: Fighter, dt: number): void {
    const ai = this.ai[f.slot]
    const cfg = f.cfg.ai
    if (!ai || !cfg || !f.alive) return
    if (ai.stage === 'think') {
      ai.wait -= dt
      if (ai.wait > 0) return
      const target = this.fighters[1 - f.slot]
      const best = solveShot(this.terrain, this.fighters, f.slot, target.slot, this.wind)
      ai.plan = addAimError(best, cfg.profile, ai.memory, target.x, cfg.ramp, this.fxRng)
      f.facing = ai.plan.facing
      ai.stage = 'aim'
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

  private requestFire(f: Fighter): void {
    const angle = Math.round(f.angle)
    const power = Math.round(f.power)
    f.charging = false
    f.power = power
    if (this.isAuthority) {
      this.fire(angle, power)
    } else {
      this.awaitingShot = true
      this.send({ t: 'fire', slot: f.slot, x: f.x, y: f.y, facing: f.facing, angle, power })
    }
  }

  // ── 투척 (판정은 방장/솔로만) ───────────────────

  private fire(angle: number, power: number): void {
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
    })
    if (this.cfg.role === 'host') this.send({ t: 'shot', outcome })
    this.startFlight(outcome)
  }

  private startFlight(outcome: Outcome): void {
    const f = this.fighters[outcome.input.slot]
    f.x = outcome.input.x
    f.y = outcome.input.y
    f.facing = outcome.input.facing
    f.angle = outcome.input.angle
    f.power = outcome.input.power
    f.charging = false
    f.walking = false
    f.airborne = false
    f.throwAnim = 0.3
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
      this.particles.push({ x: this.projectile.x, y: this.projectile.y, vx: 0, vy: 0, life: 0.3, color: '#eef2ff', size: 1, g: 0 })
    }
  }

  private impact(o: Outcome): void {
    this.flight = null
    this.projectile = null
    for (const c of o.craters) this.terrain.carve(c.x, c.y, c.r)
    const { impact } = o
    if (impact.kind === 'ground' || impact.kind === 'fighter') {
      this.burst(impact.x, impact.y, 16, ['#a86b3c', '#7a4a2a', '#c48a52', '#5fbf3b'])
      this.shake = 0.25
      if (o.hits.some((h) => h.direct)) sfx.hit()
      else sfx.thud()
    } else if (impact.kind === 'sea') {
      this.burst(impact.x, SEA_Y, 14, ['#9fd0ff', '#ffffff', '#3f80e0'])
      sfx.splash()
    }
    for (const h of o.hits) {
      const t = this.fighters[h.slot]
      t.hurt = 0.7
      this.floaters.push({
        x: t.x,
        y: t.y - HIT_H - 6,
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
    this.pendingAfter = o.after
    this.phase = 'settle'
    this.settleTime = 0
    this.settleDone = false
  }

  private updateSettle(dt: number): void {
    this.settleTime += dt
    let moving = false
    for (const f of this.fighters) {
      if (f.y > H + 10) continue
      if (!f.airborne && !isGrounded(this.terrain, f.x, f.y)) {
        f.airborne = true
        f.vy = 0
      }
      if (f.airborne) {
        moving = true
        if (fallStep(this.terrain, f, dt) === 'landed') f.airborne = false
      }
    }
    if (this.settleDone || this.settleTime < SETTLE_TIME || moving) return

    const after = this.pendingAfter
    if (after) {
      after.forEach((a, s) => {
        const f = this.fighters[s]
        f.x = a.x
        f.y = a.y
        f.hp = a.hp
        f.alive = a.alive
        f.airborne = false
        f.vy = 0
      })
    }
    this.pendingAfter = null
    this.settleDone = true
    if (!this.isAuthority) return
    if (this.fighters.some((f) => !f.alive)) this.finish()
    else this.nextTurn()
  }

  private finish(): void {
    const [a, b] = this.fighters
    const winner: Slot | -1 = a.alive && !b.alive ? 0 : b.alive && !a.alive ? 1 : -1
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
    if (msg.t === 'turn' || msg.t === 'shot' || msg.t === 'over') this.queue.push(msg)
  }

  private drainQueue(): void {
    while (this.queue.length > 0) {
      const ready =
        this.phase === 'intro' || this.phase === 'aim' || this.phase === 'over' || (this.phase === 'settle' && this.settleDone)
      if (!ready) return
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
    }
    const key = `${msg.x},${msg.y},${msg.facing},${msg.angle},${msg.power},${msg.charging}`
    if (key === this.lastAimKey) return
    this.lastAimKey = key
    this.send(msg)
  }

  // ── 효과 ────────────────────────────────────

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
      winner: this.winner,
      overTime: Math.floor(this.overTime * 4) / 4,
      disconnected: this.disconnected,
      waitingHost: this.cfg.role === 'guest' && this.phase === 'intro' && this.introIndex >= 2,
    }
  }
}
