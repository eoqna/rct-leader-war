import { LEADERS, type LeaderId } from '../data/leaders.ts'
import { sfx } from '../game/sound.ts'
import { FlagIcon, LeaderSprite } from './PixelArt.tsx'
import { useMenuKeys } from './useMenuKeys.ts'

const COLS = 4

interface Props {
  selected: LeaderId | null
  onSelect: (id: LeaderId) => void
  onConfirm?: (id: LeaderId) => void
  /** 카드 위에 작은 표시 (예: 상대가 고른 정상) */
  badge?: { id: LeaderId; text: string } | null
  disabled?: boolean
  /** 카드에 초점이 없어도 화면 어디서나 방향키와 Enter를 받는다 */
  globalKeys?: boolean
}

/** 정상 8명 카드 (← → ↑ ↓ 로 고르고 Enter로 확정) */
export function LeaderGrid({ selected, onSelect, onConfirm, badge = null, disabled = false, globalKeys = false }: Props) {
  const item = useMenuKeys({
    count: LEADERS.length,
    index: LEADERS.findIndex((l) => l.id === selected),
    columns: COLS,
    anywhere: globalKeys,
    disabled,
    onMove: (i) => onSelect(LEADERS[i].id),
    // 아직 고른 정상이 없으면 Enter는 고르기만 한다
    onEnter: selected && onConfirm ? (i) => onConfirm(LEADERS[i].id) : undefined,
  })

  return (
    <div className="select-grid" role="group" aria-label="정상 고르기">
      {LEADERS.map((leader, i) => (
        <button
          key={leader.id}
          ref={item(i)}
          type="button"
          className="select-card"
          aria-pressed={selected === leader.id}
          autoFocus={globalKeys && selected === leader.id}
          disabled={disabled}
          onClick={() => {
            sfx.select()
            onSelect(leader.id)
          }}
          onDoubleClick={() => onConfirm?.(leader.id)}
        >
          {badge?.id === leader.id && <span className="card-badge">{badge.text}</span>}
          <LeaderSprite id={leader.id} scale={3} />
          <strong>{leader.name}</strong>
          <span className="meta">
            <FlagIcon id={leader.id} scale={1} />
            {leader.country}
          </span>
        </button>
      ))}
    </div>
  )
}
