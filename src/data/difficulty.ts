import type { AiProfile } from '../game/ai.ts'

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'hell'

export interface Difficulty {
  id: DifficultyId
  name: string
  /** 내 체력: 직격 몇 방에 쓰러지는지 */
  hits: number
  hpRatio: number
  turnTime: number
  showLastShot: boolean
  trajectoryHint: boolean
  hideWindNumber: boolean
  aiLabel: string
  ai: AiProfile
  color: string
}

// 컴퓨터 실력 값은 scripts/calibrate-ai.ts로 대략 맞춘 값이다.
const HARD_AI: AiProfile = { sigmaPower: 4.4, sigmaAngle: 2, learn: 0.88, floor: 0.66, itemRate: 0.35 }

export const DIFFICULTIES: Difficulty[] = [
  {
    id: 'easy',
    name: '쉬움',
    hits: 4,
    hpRatio: 1,
    turnTime: 40,
    showLastShot: true,
    trajectoryHint: true,
    hideWindNumber: false,
    aiLabel: '잘 못 맞힘',
    ai: { sigmaPower: 10, sigmaAngle: 4, learn: 1, floor: 1, itemRate: 0.1 },
    color: '#5fb85a',
  },
  {
    id: 'normal',
    name: '보통',
    hits: 4,
    hpRatio: 1,
    turnTime: 30,
    showLastShot: true,
    trajectoryHint: false,
    hideWindNumber: false,
    aiLabel: '가끔 맞힘',
    ai: { sigmaPower: 6, sigmaAngle: 2.6, learn: 0.92, floor: 0.7, itemRate: 0.2 },
    color: '#3d8bff',
  },
  {
    id: 'hard',
    name: '어려움',
    hits: 3,
    hpRatio: 0.75,
    turnTime: 20,
    showLastShot: false,
    trajectoryHint: false,
    hideWindNumber: false,
    aiLabel: '자주 맞힘',
    ai: HARD_AI,
    color: '#ff9f1c',
  },
  {
    id: 'hell',
    name: '헬',
    hits: 2,
    hpRatio: 0.5,
    turnTime: 15,
    showLastShot: false,
    trajectoryHint: false,
    hideWindNumber: true,
    aiLabel: '자주 맞힘',
    ai: HARD_AI,
    color: '#e8423f',
  },
]

export function getDifficulty(id: DifficultyId): Difficulty {
  const found = DIFFICULTIES.find((d) => d.id === id)
  if (!found) throw new Error(`알 수 없는 난이도: ${id}`)
  return found
}

/** 스토리 뒤로 갈수록 상대가 조금씩 정확해진다 (1단계 1.25배 오차 → 7단계 0.9배) */
export function stageRamp(stage: number): number {
  return 1.25 - (Math.min(Math.max(stage, 0), 6) * 0.35) / 6
}
