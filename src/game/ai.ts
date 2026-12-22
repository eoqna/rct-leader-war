import { HIT_H } from './constants.ts'
import { type Body, type Facing, type Slot, trace } from './physics.ts'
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

/** 컴퓨터도 사람과 똑같은 물리로 직접 던져 보며 가장 가까운 샷을 찾는다. */
export function solveShot(
  terrain: Terrain,
  bodies: readonly Body[],
  shooter: Slot,
  target: Slot,
  wind: number,
): AiShot & { miss: number } {
  const s = bodies[shooter]
  const t = bodies[target]
  const facing: Facing = t.x >= s.x ? 1 : -1
  const tx = t.x
  const ty = t.y - HIT_H / 2
  let best = { angle: 50, power: 60, miss: Number.POSITIVE_INFINITY }

  const evaluate = (angle: number, power: number) => {
    const { impact } = trace(terrain, bodies, { slot: shooter, x: s.x, y: s.y, facing, angle, power, wind }, false)
    let miss: number
    if (impact.kind === 'fighter' && impact.target === target) miss = 0
    else if (impact.kind === 'out') miss = 5000
    else miss = Math.hypot(impact.x - tx, impact.y - ty)
    if (impact.kind === 'fighter' && impact.target === shooter) miss += 2000
    else if (impact.kind !== 'out' && Math.hypot(impact.x - s.x, impact.y - (s.y - HIT_H / 2)) < 26) miss += 600
    miss += Math.abs(angle - 55) * 0.02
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
