import type { LeaderId } from '../data/leaders.ts'
import type { ItemId } from '../game/items.ts'
import type { Facing, FighterState, Outcome, Slot } from '../game/physics.ts'

export interface FighterSync {
  x: number
  y: number
  hp: number
  alive: boolean
  facing: Facing
  angle: number
}

/**
 * 방장(host)이 판정을 맡는다.
 * - 손님(guest)은 자기 차례에 조준 상태(aim)와 발사(fire)만 보낸다.
 * - 방장은 바람·턴(turn), 투척 결과 전체(shot), 섬 붕괴(collapse), 승패(over)를 보낸다.
 */
export type NetMsg =
  | { t: 'hello'; v: number }
  | { t: 'welcome'; v: number }
  | { t: 'pick'; leader: LeaderId | null; ready: boolean }
  | {
      t: 'start'
      seed: number
      heights: number[]
      spawns: [number, number]
      leaders: [LeaderId, LeaderId]
      first: Slot
    }
  | { t: 'turn'; turn: number; active: Slot; wind: number; time: number; fighters: [FighterSync, FighterSync] }
  | {
      t: 'aim'
      slot: Slot
      x: number
      y: number
      facing: Facing
      angle: number
      power: number
      charging: boolean
      moveLeft: number
      item: ItemId | null
    }
  | { t: 'fire'; slot: Slot; x: number; y: number; facing: Facing; angle: number; power: number; item: ItemId | null }
  | { t: 'shot'; outcome: Outcome }
  /** step번째 섬 붕괴와 그 뒤 두 정상의 위치·체력 */
  | { t: 'collapse'; step: number; after: FighterState[] }
  | { t: 'over'; winner: Slot | -1; fighters: [FighterSync, FighterSync] }
  /** 방장이 '정상 바꾸기'를 누르면 둘 다 대기실로 돌아간다 */
  | { t: 'lobby' }
  | { t: 'leave' }

export function isNetMsg(value: unknown): value is NetMsg {
  return typeof value === 'object' && value !== null && typeof (value as { t?: unknown }).t === 'string'
}
