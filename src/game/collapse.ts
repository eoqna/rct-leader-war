import { COLLAPSE_EVERY, COLLAPSE_FIRST_TURN, COLLAPSE_WIDTH, ISLAND_LEFT, ISLAND_RIGHT } from './constants.ts'
import { type FighterState, settleFighter } from './physics.ts'
import type { Terrain } from './terrain.ts'

/** 남아 있는 땅의 왼쪽 끝 열과 오른쪽 끝 열 (둘 다 땅에 포함). left > right면 남은 땅이 없다. */
export interface LandRange {
  left: number
  right: number
}

/** 섬이 모두 사라질 때까지 무너지는 횟수 */
export const COLLAPSE_COUNT = Math.ceil((ISLAND_RIGHT - ISLAND_LEFT + 1) / (COLLAPSE_WIDTH * 2))

/** 섬이 모두 사라지는 턴. 아무리 길어도 이 턴이 끝나면 승부가 난다. */
export const LAST_TURN = COLLAPSE_FIRST_TURN + (COLLAPSE_COUNT - 1) * COLLAPSE_EVERY

/** step번 무너진 뒤에 남는 땅 */
export function landAfter(step: number): LandRange {
  return { left: ISLAND_LEFT + step * COLLAPSE_WIDTH, right: ISLAND_RIGHT - step * COLLAPSE_WIDTH }
}

/** turn번째 턴이 끝난 시점까지 무너진 횟수. 턴 번호만으로 정해져서 두 화면이 어긋나지 않는다. */
export function collapsesThrough(turn: number): number {
  if (turn < COLLAPSE_FIRST_TURN) return 0
  return Math.min(COLLAPSE_COUNT, Math.floor((turn - COLLAPSE_FIRST_TURN) / COLLAPSE_EVERY) + 1)
}

/** 다음 붕괴까지 남은 턴 수 (1이면 이번 턴이 끝나고 바로). 더 무너질 땅이 없으면 null */
export function turnsToCollapse(turn: number): number | null {
  const done = collapsesThrough(turn - 1)
  if (done >= COLLAPSE_COUNT) return null
  return COLLAPSE_FIRST_TURN + done * COLLAPSE_EVERY - turn + 1
}

/**
 * step번째 붕괴 뒤의 두 정상 상태 (발밑이 사라지면 바다로 떨어져 탈락). terrain은 바꾸지 않는다.
 * 둘이 함께 빠지면 체력으로 승부를 가릴 수 있게 빠지기 전 체력을 남겨 둔다.
 */
export function resolveCollapse(terrain: Terrain, fighters: readonly FighterState[], step: number): FighterState[] {
  const scratch = terrain.clone()
  const land = landAfter(step)
  for (let x = 0; x < land.left; x++) scratch.crumble(x)
  for (let x = land.right + 1; x < scratch.heights.length; x++) scratch.crumble(x)
  const after = fighters.map((f) => ({ ...f }))
  for (const f of after) settleFighter(scratch, f)
  if (after.every((f) => !f.alive)) after.forEach((f, i) => (f.hp = fighters[i].hp))
  return after
}
