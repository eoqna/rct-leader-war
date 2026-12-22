import { useState } from 'react'
import { DIFFICULTIES, type Difficulty, type DifficultyId } from '../data/difficulty.ts'
import { getLeader, type LeaderId } from '../data/leaders.ts'
import { sfx } from '../game/sound.ts'
import { PixelButton } from '../ui/PixelButton.tsx'

interface Props {
  leader: LeaderId
  onBack: () => void
  onStart: (difficulty: DifficultyId) => void
}

function aidText(d: Difficulty): string {
  if (d.trajectoryHint) return '지난 투척 표시, 궤적 미리보기'
  if (d.showLastShot) return '지난 투척 표시'
  if (d.hideWindNumber) return '없음, 바람 세기도 숨김'
  return '없음'
}

function Rocks({ hits }: { hits: number }) {
  return (
    <span className="rocks" aria-label={`돌 ${hits}방`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`rock-icon${i < hits ? '' : ' off'}`} />
      ))}
    </span>
  )
}

export function DifficultyScreen({ leader, onBack, onStart }: Props) {
  const [selected, setSelected] = useState<DifficultyId>('normal')
  const name = getLeader(leader).name

  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">난이도</h1>
          <p>어려울수록 {name}의 체력이 줄고 조준 도움이 사라져요.</p>
        </div>
      </header>

      <div className="diff-list" role="radiogroup" aria-label="난이도">
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={selected === d.id}
            className="diff-card"
            style={{ borderTop: `10px solid ${d.color}` }}
            onClick={() => {
              sfx.select()
              setSelected(d.id)
            }}
            onDoubleClick={() => onStart(d.id)}
          >
            <h2>{d.name}</h2>
            <dl>
              <div>
                <dt>내 체력</dt>
                <dd>
                  <Rocks hits={d.hits} />
                  <span className="rocks-label">돌 {d.hits}방이면 쓰러짐</span>
                </dd>
              </div>
              <div>
                <dt>컴퓨터 실력</dt>
                <dd>{d.aiLabel}</dd>
              </div>
              <div>
                <dt>조준 도움</dt>
                <dd>{aidText(d)}</dd>
              </div>
              <div>
                <dt>한 턴 시간</dt>
                <dd>{d.turnTime}초</dd>
              </div>
            </dl>
          </button>
        ))}
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onBack}>뒤로</PixelButton>
        <PixelButton tone="gold" onClick={() => onStart(selected)}>
          스토리 시작
        </PixelButton>
      </footer>
    </div>
  )
}
