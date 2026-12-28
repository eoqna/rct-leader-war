import { useState } from 'react'
import { FOODS } from '../data/foods.ts'
import { getLeader, type LeaderId } from '../data/leaders.ts'
import { LeaderGrid } from '../ui/LeaderGrid.tsx'
import { FlagIcon, FoodIcon, LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'
import { SpikyBubble } from '../ui/SpikyBubble.tsx'

interface Props {
  initial?: LeaderId
  onBack: () => void
  onPick: (id: LeaderId) => void
}

export function LeaderProfile({ id }: { id: LeaderId }) {
  const leader = getLeader(id)
  return (
    <div className="profile placard">
      <SpikyBubble key={id} text={leader.taunt} size="small" maxTextWidth={196} tailHeight={14} seed={id.charCodeAt(0)} />
      <div className="profile-stand">
        <LeaderSprite id={id} scale={4} label={`${leader.country} ${leader.name}`} />
      </div>
      <h2>{leader.name}</h2>
      <p className="sub">
        <FlagIcon id={id} scale={1} />
        {leader.country} {leader.title}
      </p>
      <p className="item">
        <FoodIcon id={id} />
        던지는 음식: {FOODS[id].name}
      </p>
    </div>
  )
}

/** 스토리: 내 정상 고르기 */
export function SelectScreen({ initial = 'kr', onBack, onPick }: Props) {
  const [selected, setSelected] = useState<LeaderId>(initial)

  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">정상 고르기</h1>
          <p>스토리에서 함께할 정상을 골라 주세요. 나머지 7명이 차례로 상대가 됩니다.</p>
        </div>
      </header>

      <LeaderGrid selected={selected} onSelect={setSelected} onConfirm={onPick} globalKeys />
      <LeaderProfile id={selected} />

      <footer className="screen-foot">
        <PixelButton onClick={onBack}>뒤로</PixelButton>
        <span className="hint">← → ↑ ↓ 로 고르고 Enter로 정해요</span>
        <PixelButton tone="gold" onClick={() => onPick(selected)}>
          이 정상으로 하기
        </PixelButton>
      </footer>
    </div>
  )
}
