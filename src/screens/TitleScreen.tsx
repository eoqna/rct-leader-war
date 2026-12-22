import { useState } from 'react'
import { LEADERS } from '../data/leaders.ts'
import { isMuted, setMuted } from '../game/sound.ts'
import { FlagIcon, LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'

interface Props {
  canContinue: boolean
  onContinue: () => void
  onNewStory: () => void
  onOnline: () => void
  onHowTo: () => void
}

/** 정상회담 단체 사진 */
export function TitleScreen({ canContinue, onContinue, onNewStory, onOnline, onHowTo }: Props) {
  const [hopping, setHopping] = useState<string | null>(null)
  const [muted, setMutedState] = useState(isMuted)

  return (
    <div className="screen backdrop">
      <div className="title-flags" aria-hidden="true">
        {LEADERS.map((l) => (
          <div key={l.id} className="title-flag">
            <FlagIcon id={l.id} scale={3} className="" />
          </div>
        ))}
      </div>

      <div className="title-logo">
        <h1 className="outlined">돌팔매 정상회담</h1>
        <p className="outlined">각도와 힘, 바람을 읽고 상대 정상에게 돌을 던지세요</p>
      </div>

      <div className="title-floor" />
      <div className="title-lineup">
        {LEADERS.map((l, i) => (
          <div
            key={l.id}
            className={`lineup-person${hopping === l.id ? ' hop' : ''}`}
            onMouseEnter={() => setHopping(l.id)}
            onAnimationEnd={() => setHopping(null)}
          >
            <LeaderSprite id={l.id} scale={4} flip={i >= 4} label={`${l.country} ${l.name}`} />
            <span className="placard">{l.name}</span>
          </div>
        ))}
      </div>

      <div className="title-menu">
        {canContinue ? (
          <>
            <PixelButton tone="gold" onClick={onContinue} autoFocus>
              이어서 하기
            </PixelButton>
            <PixelButton onClick={onNewStory}>새 스토리</PixelButton>
          </>
        ) : (
          <PixelButton tone="gold" onClick={onNewStory} autoFocus>
            스토리 시작
          </PixelButton>
        )}
        <PixelButton onClick={onOnline}>친구와 대결</PixelButton>
        <PixelButton onClick={onHowTo}>조작법</PixelButton>
      </div>

      <div className="title-foot">
        <PixelButton
          size="small"
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
        >
          {muted ? '소리 켜기' : '소리 끄기'}
        </PixelButton>
      </div>

      <div className="flash" aria-hidden="true" />
    </div>
  )
}
