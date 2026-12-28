import { DIRECT_DAMAGE, HIT_H, POWER_ITEM_MULT } from './constants.ts'
import type { ItemId } from './items.ts'
import { type Body, type Facing, type Impact, type Slot, trace } from './physics.ts'
import { clamp, gauss } from './rng.ts'
import type { Terrain } from './terrain.ts'

export interface AiProfile {
  /** 파워 오차(표준편차) */
  sigmaPower: number
  /** 각도 오차(표준편차, 도) */
  sigmaAngle: number
  /** 같은 상대를 계속 노릴 때 턴마다 오차가 줄어드는 비율 (1이면 안 줄어듦) */
  learn: number
  /** 오차가 줄어드는 하한 */
  floor: number
  /** 턴마다 공격 아이템(파워, 더블)을 꺼내 쓸 확률 */
  itemRate: number
}

export interface AiMemory {
  lastTargetX: number | null
  streak: number
}

export interface AiShot {
  angle: number
  power: number
  facing: Facing
}

export function newAiMemory(): AiMemory {
  return { lastTargetX: null, streak: 0 }
}

/** 컴퓨터도 사람과 똑같은 물리로 직접 던져 보며 상대에게 가장 가까운 샷을 찾는다. */
export function solveShot(
  terrain: Terrain,
  bodies: readonly Body[],
  shooter: Slot,
  target: Slot,
  wind: number,
): AiShot & { miss: number } {
  const s = bodies[shooter]
  const t = bodies[target]
  const tx = t.x
  const ty = t.y - HIT_H / 2
  return search(terrain, bodies, shooter, t.x >= s.x ? 1 : -1, wind, (impact) => {
    let miss: number
    if (impact.kind === 'fighter' && impact.target === target) miss = 0
    else if (impact.kind === 'out') miss = 5000
    else miss = Math.hypot(impact.x - tx, impact.y - ty)
    if (impact.kind === 'fighter' && impact.target === shooter) miss += 2000
    else if (impact.kind !== 'out' && Math.hypot(impact.x - s.x, impact.y - (s.y - HIT_H / 2)) < 26) miss += 600
    return miss
  })
}

/** 이동 아이템용: goalX 근처 땅에 떨어지는 샷을 찾는다. */
export function solveLanding(
  terrain: Terrain,
  bodies: readonly Body[],
  shooter: Slot,
  goalX: number,
  wind: number,
): AiShot & { miss: number } {
  return search(terrain, bodies, shooter, goalX >= bodies[shooter].x ? 1 : -1, wind, (impact) =>
    impact.kind === 'ground' ? Math.abs(impact.x - goalX) : 5000,
  )
}

function search(
  terrain: Terrain,
  bodies: readonly Body[],
  shooter: Slot,
  facing: Facing,
  wind: number,
  score: (impact: Impact) => number,
): AiShot & { miss: number } {
  const s = bodies[shooter]
  let best = { angle: 50, power: 60, miss: Number.POSITIVE_INFINITY }

  const evaluate = (angle: number, power: number) => {
    const { impact } = trace(terrain, bodies, { slot: shooter, x: s.x, y: s.y, facing, angle, power, wind }, false)
    const miss = score(impact) + Math.abs(angle - 55) * 0.02
    if (miss < best.miss) best = { angle, power, miss }
  }

  for (let a = 20; a <= 84; a += 2) {
    for (let p = 16; p <= 100; p += 2) evaluate(a, p)
  }
  const a0 = best.angle
  const p0 = best.power
  for (let a = a0 - 2; a <= a0 + 2; a += 1) {
    for (let p = p0 - 2; p <= p0 + 2; p += 0.25) {
      if (a >= 5 && a <= 89 && p >= 5 && p <= 100) evaluate(a, p)
    }
  }
  return { ...best, facing }
}

/** 최적 샷에 난이도만큼 손떨림을 더한다. 같은 자리의 상대를 계속 노리면 점점 정확해진다. */
export function addAimError(
  best: AiShot,
  profile: AiProfile,
  memory: AiMemory,
  targetX: number,
  ramp: number,
  rand: () => number,
): AiShot {
  if (memory.lastTargetX === null || Math.abs(targetX - memory.lastTargetX) > 15) memory.streak = 0
  const mult = Math.max(profile.floor, Math.pow(profile.learn, memory.streak)) * ramp
  memory.streak++
  memory.lastTargetX = targetX
  const angle = clamp(Math.round(best.angle + gauss(rand) * profile.sigmaAngle * mult), 5, 89)
  // 사람과 똑같이 화면에 보이는 정수 각도·정수 파워로만 던진다
  const power = clamp(Math.round(best.power + gauss(rand) * profile.sigmaPower * mult), 5, 100)
  return { angle, power, facing: best.facing }
}

/**
 * 이번 턴에 쓸 공격 아이템. 아껴 둘 때는 null.
 * 처음 두 턴은 쓰지 않고, 그 아이템으로 끝낼 수 있는 체력이면 훨씬 자주 쓴다.
 */
export function pickAttackItem(
  profile: AiProfile,
  used: readonly ItemId[],
  targetHp: number,
  ownTurn: number,
  rand: () => number,
): ItemId | null {
  const ready = (['power', 'double'] as const).filter((id) => !used.includes(id))
  if (ready.length === 0 || ownTurn <= 2 || targetHp <= DIRECT_DAMAGE) return null
  const finisher = ready.find(
    (id) => targetHp <= (id === 'power' ? Math.round(DIRECT_DAMAGE * POWER_ITEM_MULT) : DIRECT_DAMAGE * 2),
  )
  const chance = finisher ? Math.min(1, profile.itemRate * 2.5) : profile.itemRate
  if (rand() >= chance) return null
  return finisher ?? ready[Math.floor(rand() * ready.length)]
}
