import { type DifficultyId, getDifficulty, stageRamp } from './data/difficulty.ts'
import { isLeaderId, LEADERS, type LeaderId } from './data/leaders.ts'
import { BASE_HP, ONLINE_TURN_TIME } from './game/constants.ts'
import { type FighterConfig, type MatchConfig, STANDARD_AIDS } from './game/match.ts'
import type { Slot } from './game/physics.ts'
import { mulberry32, randomSeed } from './game/rng.ts'
import { generateMap } from './game/terrain.ts'
import type { NetLink } from './net/transport.ts'

// ── 스토리 ──────────────────────────────────────

export interface StoryRun {
  leader: LeaderId
  difficulty: DifficultyId
  /** 상대 7명 (순서대로) */
  order: LeaderId[]
  /** 이긴 상대 수 (0~7) */
  stage: number
  seed: number
  attempts: number
}

const SAVE_KEY = 'leaderwar.story.v1'
const DIFFICULTY_IDS: DifficultyId[] = ['easy', 'normal', 'hard', 'hell']

export function newStoryRun(leader: LeaderId, difficulty: DifficultyId): StoryRun {
  const seed = randomSeed()
  const rng = mulberry32(seed)
  const order = LEADERS.map((l) => l.id).filter((id) => id !== leader)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return { leader, difficulty, order, stage: 0, seed, attempts: 0 }
}

export function saveRun(run: StoryRun | null): void {
  try {
    if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run))
    else localStorage.removeItem(SAVE_KEY)
  } catch {
    // 저장이 막혀 있어도 게임은 계속
  }
}

export function loadRun(): StoryRun | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<StoryRun>
    if (
      !isLeaderId(v.leader) ||
      !DIFFICULTY_IDS.includes(v.difficulty as DifficultyId) ||
      !Array.isArray(v.order) ||
      v.order.length !== 7 ||
      !v.order.every(isLeaderId) ||
      typeof v.stage !== 'number' ||
      v.stage < 0 ||
      v.stage > 7 ||
      typeof v.seed !== 'number'
    ) {
      return null
    }
    return {
      leader: v.leader,
      difficulty: v.difficulty as DifficultyId,
      order: v.order,
      stage: v.stage,
      seed: v.seed,
      attempts: typeof v.attempts === 'number' ? v.attempts : 0,
    }
  } catch {
    return null
  }
}

export function storyMatchConfig(run: StoryRun): MatchConfig {
  const diff = getDifficulty(run.difficulty)
  const seed = (run.seed + run.stage * 7919 + run.attempts * 104729) >>> 0
  return {
    role: 'solo',
    layout: generateMap(seed),
    seed,
    first: 0,
    localSlot: 0,
    fighters: [
      {
        leaderId: run.leader,
        controller: 'local',
        maxHp: Math.round(BASE_HP * diff.hpRatio),
        turnTime: diff.turnTime,
        aids: {
          showLastShot: diff.showLastShot,
          trajectoryHint: diff.trajectoryHint,
          hideWindNumber: diff.hideWindNumber,
        },
      },
      {
        leaderId: run.order[run.stage],
        controller: 'ai',
        maxHp: BASE_HP,
        turnTime: 999,
        aids: STANDARD_AIDS,
        ai: { profile: diff.ai, ramp: stageRamp(run.stage) },
      },
    ],
  }
}

// ── 친구 대전 ─────────────────────────────────────

export interface OnlineStart {
  seed: number
  heights: number[]
  spawns: [number, number]
  leaders: [LeaderId, LeaderId]
  first: Slot
}

export function makeOnlineStart(leaders: [LeaderId, LeaderId]): OnlineStart {
  const seed = randomSeed()
  const layout = generateMap(seed)
  return { seed, heights: layout.heights, spawns: layout.spawns, leaders, first: (seed & 1) as Slot }
}

export function onlineMatchConfig(start: OnlineStart, role: 'host' | 'guest', net: NetLink): MatchConfig {
  const localSlot: Slot = role === 'host' ? 0 : 1
  const fighter = (slot: Slot): FighterConfig => ({
    leaderId: start.leaders[slot],
    controller: slot === localSlot ? 'local' : 'remote',
    maxHp: BASE_HP,
    turnTime: ONLINE_TURN_TIME,
    aids: STANDARD_AIDS,
  })
  return {
    role,
    layout: { heights: start.heights, spawns: start.spawns },
    seed: start.seed,
    first: start.first,
    fighters: [fighter(0), fighter(1)],
    localSlot,
    net,
  }
}
