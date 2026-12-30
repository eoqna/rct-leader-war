import { useState } from 'react'
import { LEADERS } from '../data/leaders.ts'
import { isMuted, setMuted } from '../game/sound.ts'
import { FlagIcon, LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'
import { useMenuKeys } from '../ui/useMenuKeys.ts'

interface Props {
  canContinue: boolean
  onContinue: () => void
  onNewStory: () => void
  onOnline: () => void
  onHowTo: () => void
}

/** 정상들 단체 사진 */
export function TitleScreen({ canContinue, onContinue, onNewStory, onOnline, onHowTo }: Props) {
  const [hopping, setHopping] = useState<string | null>(null)
  const [muted, setMutedState] = useState(isMuted)
  /** 방향키로 고른 버튼 (메뉴 왼쪽부터 세고 소리 버튼이 마지막) */
  const [cursor, setCursor] = useState(0)

  const menu = [
    ...(canContinue
      ? [
          { label: '이어서 하기', onClick: onContinue },
          { label: '새 스토리', onClick: onNewStory },
        ]
      : [{ label: '스토리 시작', onClick: onNewStory }]),
    { label: '친구와 대결', onClick: onOnline },
    { label: '조작법', onClick: onHowTo },
  ]
  const sound = menu.length

  const item = useMenuKeys({ count: menu.length + 1, index: cursor, onMove: setCursor })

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
        <h1 className="outlined">정상전쟁</h1>
        <p className="outlined">각도와 힘, 바람을 읽고 상대 정상에게 음식을 던지세요</p>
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
        {menu.map(({ label, onClick }, i) => (
          <PixelButton
            key={label}
            ref={item(i)}
            tone={i === 0 ? 'gold' : 'paper'}
            className={cursor === i ? 'cursor' : ''}
            autoFocus={i === 0}
            onFocus={() => setCursor(i)}
            onClick={onClick}
          >
            {label}
          </PixelButton>
        ))}
      </div>

      <p className="title-hint">PC 전용 게임이에요. ← → 로 고르고 Enter로 정해요</p>
      <div className="title-foot">
        <PixelButton
          ref={item(sound)}
          size="small"
          className={cursor === sound ? 'cursor' : ''}
          aria-pressed={muted}
          onFocus={() => setCursor(sound)}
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
