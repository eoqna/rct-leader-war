import type { PixelArt } from '../data/foods.ts'

export type ItemId = 'power' | 'double' | 'move'

export interface Item {
  id: ItemId
  /** 화면에 보이는 키 이름과 KeyboardEvent.code */
  key: string
  code: string
  name: string
  desc: string
  /** 던질 때 화면에 뜨는 한 줄 */
  shout: string
  /** 음식 테두리와 꼬리 색 */
  glow: string
  icon: PixelArt
}

/** 한 판에 하나씩 한 번, 한 턴에 하나만 쓸 수 있다. 던지는 순간 소모된다. */
export const ITEMS: readonly Item[] = [
  {
    id: 'power',
    key: 'A',
    code: 'KeyA',
    name: '파워',
    desc: '이번 턴 피해가 1.5배가 돼요.',
    shout: '파워! 피해 1.5배',
    glow: '#ff5a2a',
    icon: {
      rows: ['...R....', '..RR.R..', '..RORR..', '.RROORR.', '.ROOOOR.', '.ROYYOR.', '.RRYYRR.', '..RRRR..'],
      colors: { R: '#e8423f', O: '#ff9a3d', Y: '#ffe27a' },
    },
  },
  {
    id: 'double',
    key: 'S',
    code: 'KeyS',
    name: '더블',
    desc: '같은 각도와 힘으로 두 번 연속 던져요.',
    shout: '더블! 두 번 연속',
    glow: '#3d6bff',
    icon: {
      rows: ['........', '....BBB.', 'B.B...B.', '.B...BB.', 'B.B.B...', '....BBB.', '........', '........'],
      colors: { B: '#2f55c4' },
    },
  },
  {
    id: 'move',
    key: 'D',
    code: 'KeyD',
    name: '이동',
    desc: '음식이 떨어진 자리로 옮겨 가요. 피해는 없어요.',
    shout: '이동! 떨어진 자리로',
    glow: '#25a86a',
    icon: {
      rows: ['..GGGG..', '.GGGGGG.', '.GGWWGG.', '.GGWWGG.', '.GGGGGG.', '..GGGG..', '...GG...', '...G....'],
      colors: { G: '#2f9e6a', W: '#ffffff' },
    },
  },
]

export function getItem(id: ItemId): Item {
  const found = ITEMS.find((i) => i.id === id)
  if (!found) throw new Error(`알 수 없는 아이템: ${id}`)
  return found
}

export function isItemId(value: unknown): value is ItemId {
  return ITEMS.some((i) => i.id === value)
}
