import { type KeyboardEvent, useRef } from 'react'
import { LEADERS, type LeaderId } from '../data/leaders.ts'
import { sfx } from '../game/sound.ts'
import { FlagIcon, LeaderSprite } from './PixelArt.tsx'

const COLS = 4

interface Props {
  selected: LeaderId | null
  onSelect: (id: LeaderId) => void
  onConfirm?: (id: LeaderId) => void
  /** 카드 위에 작은 표시 (예: 상대가 고른 정상) */
  badge?: { id: LeaderId; text: string } | null
  disabled?: boolean
}

/** 정상 8명 카드 (← → ↑ ↓ 로 고르고 Enter로 확정) */
export function LeaderGrid({ selected, onSelect, onConfirm, badge = null, disabled = false }: Props) {
  const cards = useRef<Array<HTMLButtonElement | null>>([])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && selected && onConfirm) {
      e.preventDefault()
      onConfirm(selected)
      return
    }
    const n = LEADERS.length
    const index = LEADERS.findIndex((l) => l.id === selected)
    const from = index < 0 ? 0 : index
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: n - 1, ArrowDown: COLS, ArrowUp: n - COLS }
    const step = steps[e.key]
    if (step === undefined) return
    const next = (from + step) % n
    e.preventDefault()
    if (disabled) return
    sfx.select()
    onSelect(LEADERS[next].id)
    cards.current[next]?.focus()
  }

  return (
    <div className="select-grid" role="group" aria-label="정상 고르기" onKeyDown={onKeyDown}>
      {LEADERS.map((leader, i) => (
        <button
          key={leader.id}
          ref={(el) => {
            cards.current[i] = el
          }}
          type="button"
          className="select-card"
          aria-pressed={selected === leader.id}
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
