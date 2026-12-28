import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { getLeader } from '../data/leaders.ts'
import { COLLAPSE_EVERY, H, NAME_TAG_Y, W, WIND_MAX } from '../game/constants.ts'
import { Keys } from '../game/input.ts'
import { ITEMS, type ItemId } from '../game/items.ts'
import type { HudFighter, HudState, Match } from '../game/match.ts'
import type { Slot } from '../game/physics.ts'
import { Renderer } from '../game/renderer.ts'
import { isMuted, setMuted } from '../game/sound.ts'
import { FlagIcon, ItemIcon } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'
import { SpikyBubble } from '../ui/SpikyBubble.tsx'

const SCALE = 2
const HUD_INTERVAL = 1 / 20

export interface ResultAction {
  label: string
  tone?: 'paper' | 'gold'
  onClick: () => void
}

export interface ResultView {
  title: string
  note: string
  actions: ResultAction[]
}

interface Props {
  match: Match
  /** 대사가 나오는 동안 위쪽에 보이는 한 줄 */
  caption: string
  /** 혼자 할 때만 Esc로 멈출 수 있다 (친구 대전은 멈추지 않는다) */
  pausable: boolean
  result: (winner: Slot | -1) => ResultView
  /** 판이 끝나는 순간 한 번 */
  onFinish?: (winner: Slot | -1) => void
  quitLabel: string
  onQuit: () => void
}

export function MatchScreen({ match, caption, pausable, result, onFinish, quitLabel, onQuit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tag0 = useRef<HTMLDivElement>(null)
  const tag1 = useRef<HTMLDivElement>(null)
  const menuOpenRef = useRef(false)
  const [hud, setHud] = useState<HudState>(() => match.hud())
  const [menuOpen, setMenuOpen] = useState(false)
  const [muted, setMutedState] = useState(isMuted)

  const finished = useEffectEvent((winner: Slot | -1) => onFinish?.(winner))
  const toggleMenu = useEffectEvent(() => {
    menuOpenRef.current = !menuOpenRef.current
    setMenuOpen(menuOpenRef.current)
  })
  const flipMute = () => {
    const next = !isMuted()
    setMuted(next)
    setMutedState(next)
  }
  const toggleMute = useEffectEvent(flipMute)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const renderer = new Renderer(match.cfg.seed)
    const keys = new Keys()
    const detachKeys = keys.attach(window)
    const tags = [tag0, tag1]
    let raf = 0
    let last = performance.now()
    let hudTimer = 0
    let hudKey = ''
    let done = match.phase === 'over'

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.code === 'Escape' && match.phase !== 'over') toggleMenu()
      if (e.code === 'KeyM') toggleMute()
    }
    window.addEventListener('keydown', onKey)
    // 개발 서버에서만: 브라우저 자동 점검용으로 현재 판을 열어 둔다
    const debug = window as unknown as { __leaderWarMatch?: Match }
    if (import.meta.env.DEV) debug.__leaderWarMatch = match

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!(pausable && menuOpenRef.current)) match.update(dt, keys)
      keys.endFrame()
      renderer.draw(ctx, match)

      match.fighters.forEach((f, i) => {
        const el = tags[i].current
        if (!el) return
        const visible = f.y < H + 2
        el.style.visibility = visible ? 'visible' : 'hidden'
        const top = f.y - (f.alive ? NAME_TAG_Y : 18)
        el.style.transform = `translate(${Math.round(f.x * SCALE)}px, ${Math.round(top * SCALE)}px) translate(-50%, -100%)`
      })

      if (!done && match.phase === 'over' && match.winner !== null) {
        done = true
        finished(match.winner)
      }

      hudTimer -= dt
      if (hudTimer <= 0) {
        hudTimer = HUD_INTERVAL
        const next = match.hud()
        const key = JSON.stringify(next)
        if (key !== hudKey) {
          hudKey = key
          setHud(next)
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      detachKeys()
      window.removeEventListener('keydown', onKey)
      if (debug.__leaderWarMatch === match) delete debug.__leaderWarMatch
    }
  }, [match, pausable])

  const closeMenu = () => {
    menuOpenRef.current = false
    setMenuOpen(false)
  }

  const speaker = hud.introSpeaker
  const anchor = hud.introAnchor
  const showResult = hud.phase === 'over' && hud.overTime >= 1 && !hud.disconnected
  const view = showResult && hud.winner !== null ? result(hud.winner) : null
  const active = hud.fighters[hud.active]
  const mine = hud.activeIsMine && hud.phase === 'aim'

  let keyHint: ReactNode = null
  if (hud.phase === 'intro') {
    keyHint = hud.waitingHost ? (
      <span>방장을 기다리는 중…</span>
    ) : (
      <span>
        <kbd>스페이스</kbd> 대사 넘기기
      </span>
    )
  } else if (mine) {
    keyHint = (
      <>
        <span>
          <kbd>←</kbd>
          <kbd>→</kbd> 이동
        </span>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> 각도
        </span>
        <span>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> 아이템
        </span>
        <span>
          <kbd>스페이스</kbd> 누르고 있다가 떼면 던지기
        </span>
      </>
    )
  }

  return (
    <div className="screen">
      <canvas ref={canvasRef} className="match-canvas" width={W} height={H} aria-label="대결 화면" />

      <div className="hud">
        {hud.fighters.map((f, i) => (
          <div
            key={i}
            ref={i === 0 ? tag0 : tag1}
            className={`name-tag${i === hud.localSlot ? ' me' : ''}${f.inDanger ? ' danger' : ''}`}
            aria-hidden="true"
          >
            {f.item && <ItemIcon id={f.item} />}
            {f.name}
          </div>
        ))}

        <Placard
          f={hud.fighters[0]}
          side="left"
          isMe={hud.localSlot === 0}
          lit={(hud.phase === 'aim' && hud.active === 0) || speaker === 0}
          showItems={hud.phase !== 'intro'}
        />
        <Placard
          f={hud.fighters[1]}
          side="right"
          isMe={hud.localSlot === 1}
          lit={(hud.phase === 'aim' && hud.active === 1) || speaker === 1}
          showItems={hud.phase !== 'intro'}
        />
        <WindPanel wind={hud.wind} hidden={hud.hideWindNumber} intro={hud.phase === 'intro'} />
        {(hud.phase === 'aim' || hud.phase === 'flight' || hud.phase === 'settle') && hud.collapseIn !== null && (
          <CollapseChip turns={hud.collapseIn} last={hud.collapseLast} flee={mine && active.inDanger} />
        )}

        {speaker !== null && anchor && (
          <SpikyBubble
            key={speaker}
            text={getLeader(hud.fighters[speaker].leaderId).taunt}
            anchorX={anchor.x * SCALE}
            anchorY={(anchor.y - 30) * SCALE - 26}
            seed={speaker + 3}
          />
        )}

        {hud.turnBanner && (
          <p className="banner outlined" role="status">
            {hud.activeIsMine ? '내 차례!' : `${active.name} 차례`}
          </p>
        )}

        {hud.notice && (
          <p className="notice outlined" role="status">
            {hud.notice}
          </p>
        )}

        {keyHint && <p className="key-hint">{keyHint}</p>}
        <Controls hud={hud} caption={caption} />
      </div>

      {view && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className="result placard">
            <h2 id="result-title">{view.title}</h2>
            <p>{view.note}</p>
            <div className="actions">
              {view.actions.map((a, i) => (
                <PixelButton key={a.label} tone={a.tone ?? 'paper'} onClick={a.onClick} autoFocus={i === 0}>
                  {a.label}
                </PixelButton>
              ))}
            </div>
          </div>
        </div>
      )}

      {hud.disconnected && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="dc-title">
          <div className="result placard">
            <h2 id="dc-title">연결 끊김</h2>
            <p>상대와 연결이 끊겼어요. 처음 화면에서 다시 방을 만들어 주세요.</p>
            <div className="actions">
              <PixelButton tone="gold" onClick={onQuit} autoFocus>
                처음으로
              </PixelButton>
            </div>
          </div>
        </div>
      )}

      {menuOpen && !view && !hud.disconnected && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="menu-title">
          <div className="result placard">
            <h2 id="menu-title">{pausable ? '잠깐 멈춤' : '메뉴'}</h2>
            <p>{pausable ? '이번 판은 저장되지 않아요.' : '친구 대전은 멈추지 않아요. 나가면 상대에게 알려요.'}</p>
            <div className="actions">
              <PixelButton tone="gold" onClick={closeMenu} autoFocus>
                계속하기
              </PixelButton>
              <PixelButton onClick={flipMute}>{muted ? '소리 켜기' : '소리 끄기'}</PixelButton>
              <PixelButton onClick={onQuit}>{quitLabel}</PixelButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Placard({
  f,
  side,
  isMe,
  lit,
  showItems,
}: {
  f: HudFighter
  side: 'left' | 'right'
  isMe: boolean
  lit: boolean
  showItems: boolean
}) {
  const ratio = Math.max(0, f.shownHp / f.maxHp)
  const level = ratio > 0.5 ? '' : ratio > 0.25 ? ' mid' : ' low'
  return (
    <div className={`hud-placard placard ${side}${lit ? ' is-active' : ''}`}>
      <FlagIcon id={f.leaderId} scale={2} />
      <div className="who">
        <strong>{f.name}</strong>
        <span>
          {f.country} {f.title}
        </span>
        <span className={`who-tag${isMe ? ' me' : ''}`}>{isMe ? '나' : '상대'}</span>
      </div>
      <div className="hp-row">
        <div className="hp-bar" role="meter" aria-label={`${f.name} 체력`} aria-valuemin={0} aria-valuemax={f.maxHp} aria-valuenow={f.shownHp}>
          <div className={`hp-fill${level}`} style={{ width: `${ratio * 100}%` }} />
        </div>
        <span className="hp-num">
          {f.shownHp} / {f.maxHp}
        </span>
      </div>
      {showItems && (
        <div className="mini-items" role="img" aria-label={itemsLabel(f)}>
          {ITEMS.map((item) => (
            <span key={item.id} className={`mini-item ${itemState(f, item.id)}`}>
              <ItemIcon id={item.id} />
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function itemState(f: HudFighter, id: ItemId): 'used' | 'armed' | 'ready' {
  // 고른 아이템은 던지는 동안에도 켜 두고, 턴이 바뀌면 쓴 것으로 표시한다
  if (f.item === id) return 'armed'
  return f.used.includes(id) ? 'used' : 'ready'
}

function itemsLabel(f: HudFighter): string {
  const left = ITEMS.filter((item) => !f.used.includes(item.id)).map((item) => item.name)
  return `${f.name}의 남은 아이템: ${left.length > 0 ? left.join(', ') : '없음'}`
}

function CollapseChip({ turns, last, flee }: { turns: number; last: boolean; flee: boolean }) {
  let text = `섬 붕괴까지 ${turns}턴`
  if (last) text = turns === 1 ? '마지막 턴! 끝나면 섬이 모두 사라져요' : '다음 턴이 끝나면 섬이 모두 사라져요'
  else if (flee) text = '이번 차례에 섬 안쪽으로 피하세요!'
  else if (turns === 1) text = '이번 턴이 끝나면 섬 끝이 무너져요'
  else if (turns <= COLLAPSE_EVERY) text = '다음 턴이 끝나면 섬 끝이 무너져요'
  return <p className={`collapse-chip${turns <= COLLAPSE_EVERY ? ' warn' : ''}`}>{text}</p>
}

function WindPanel({ wind, hidden, intro }: { wind: number; hidden: boolean; intro: boolean }) {
  const strength = Math.abs(wind)
  const dir = wind > 0 ? '→' : wind < 0 ? '←' : ''
  let label: string
  if (intro) label = '곧 정해져요'
  else if (hidden) label = wind === 0 ? '?' : `${dir} ?`
  else label = wind === 0 ? '없음' : `${dir} ${strength}`

  return (
    <div className="wind placard" aria-label={`바람 ${label}`}>
      <div className="wind-label">
        <span>바람</span>
        <span>{label}</span>
      </div>
      {hidden && !intro ? (
        <div className="wind-cells unknown" aria-hidden="true">
          {Array.from({ length: WIND_MAX * 2 + 1 }, (_, i) => (
            <span key={i} className={`wind-cell${i === WIND_MAX ? ' center' : ''}`} />
          ))}
        </div>
      ) : (
        <div className="wind-cells" aria-hidden="true">
          {Array.from({ length: WIND_MAX * 2 + 1 }, (_, i) => {
            const offset = i - WIND_MAX
            const on = !intro && wind !== 0 && Math.sign(offset) === Math.sign(wind) && Math.abs(offset) <= strength
            const strong = on && strength >= 7
            return (
              <span key={i} className={`wind-cell${i === WIND_MAX ? ' center' : ''}${on ? ' on' : ''}${strong ? ' strong' : ''}`} />
            )
          })}
        </div>
      )}
    </div>
  )
}

function Controls({ hud, caption }: { hud: HudState; caption: string }) {
  const active = hud.fighters[hud.active]
  const lastShot = hud.activeIsMine && hud.showLastShot ? hud.lastShot : null
  const power = hud.power
  const powerClass = power >= 100 ? ' max' : power > 70 ? ' hot' : ''
  const urgent = hud.phase === 'aim' && hud.showTimer && hud.timeLeft <= 5

  if (hud.phase === 'intro') {
    return (
      <div className="controls controls--wait">
        <p className="controls-caption">{caption}</p>
        <p className="controls-wait">
          {hud.fighters[0].name} 대 {hud.fighters[1].name}
        </p>
      </div>
    )
  }

  let timer: ReactNode = null
  if (hud.phase === 'aim' && hud.showTimer) timer = <span className="big">{hud.timeLeft}</span>
  else if (hud.phase === 'aim' && hud.activeKind === 'ai') timer = <span className="thinking">생각 중…</span>

  return (
    <div className={`controls${hud.activeIsMine ? ' mine' : ''}`}>
      <div className="angle-box">
        <span className="label">{hud.activeIsMine ? '내 각도' : `${active.name} 각도`}</span>
        <span className="big">{hud.angle}°</span>
      </div>
      <div className="power-box">
        <div className="power-head">
          <span className="label">
            힘 <b>{power}</b>
          </span>
          {lastShot && <span className="label">지난번 {lastShot.power}</span>}
        </div>
        <div className="gauge" role="meter" aria-label="힘" aria-valuemin={0} aria-valuemax={100} aria-valuenow={power}>
          <div className={`gauge-fill${powerClass}`} style={{ width: `${power}%` }} />
          {lastShot && <span className="gauge-marker" style={{ left: `${lastShot.power}%` }} />}
        </div>
      </div>
      <div className="power-box move-gauge">
        <span className="label">이동</span>
        <div className="gauge" role="meter" aria-label="남은 이동 거리" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.moveRatio * 100)}>
          <div className="gauge-fill" style={{ width: `${hud.moveRatio * 100}%` }} />
        </div>
      </div>
      <div className="item-slots">
        {ITEMS.map((item) => {
          const state = itemState(active, item.id)
          const label = state === 'used' ? '이미 씀' : state === 'armed' ? '이번에 씀' : '쓸 수 있음'
          return (
            <div key={item.id} className={`item-slot ${state}`} role="img" aria-label={`${item.name} 아이템, ${label}`}>
              {hud.activeIsMine && <kbd>{item.key}</kbd>}
              <ItemIcon id={item.id} />
              <span>{item.name}</span>
            </div>
          )
        })}
      </div>
      <div className={`timer${urgent ? ' urgent' : ''}`}>
        <span className="label">남은 시간</span>
        {timer}
      </div>
    </div>
  )
}
