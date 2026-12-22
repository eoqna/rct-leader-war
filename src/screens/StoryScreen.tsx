import { getDifficulty } from '../data/difficulty.ts'
import { josa } from '../data/josa.ts'
import { getLeader } from '../data/leaders.ts'
import { BASE_HP } from '../game/constants.ts'
import type { StoryRun } from '../modes.ts'
import { FlagIcon, LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'

interface Props {
  run: StoryRun
  onFight: () => void
  onTitle: () => void
}

/** 스토리: 정상 7명 사다리 */
export function StoryScreen({ run, onFight, onTitle }: Props) {
  const me = getLeader(run.leader)
  const diff = getDifficulty(run.difficulty)
  const next = run.stage < run.order.length ? getLeader(run.order[run.stage]) : null

  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">스토리</h1>
          <p>
            {josa(me.name, '으로/로')} 정상 7명을 차례로 이기면 우승이에요. 지금까지 {run.stage}명을 이겼어요.
          </p>
        </div>
        <div className="me-chip placard">
          <LeaderSprite id={me.id} scale={2} />
          <div>
            <strong>{me.name}</strong>
            <span style={{ color: diff.color }}>{diff.name}</span>
          </div>
        </div>
      </header>

      <ol className="ladder" aria-label="상대 순서">
        {run.order.map((id, i) => {
          const leader = getLeader(id)
          const state = i < run.stage ? 'done' : i === run.stage ? 'current' : 'upcoming'
          return (
            <li key={id} className={`rung ${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="step">{i + 1}</span>
              <LeaderSprite id={id} scale={3} flip pose={state === 'done' ? 'hurt' : 'idle'} />
              {state === 'upcoming' ? (
                <strong>???</strong>
              ) : (
                <>
                  <strong>{leader.name}</strong>
                  <span className="meta">
                    <FlagIcon id={id} scale={1} />
                    {leader.country}
                  </span>
                </>
              )}
              {state === 'done' && <span className="stamp">격파</span>}
            </li>
          )
        })}
      </ol>

      <div className="story-meta">
        <span>
          내 체력 <b>{Math.round(BASE_HP * diff.hpRatio)}</b>
        </span>
        <span>
          한 턴 <b>{diff.turnTime}초</b>
        </span>
        <span>
          다시 도전 <b>{run.attempts}번</b>
        </span>
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onTitle}>처음으로</PixelButton>
        {next && (
          <PixelButton tone="gold" onClick={onFight} autoFocus>
            {josa(next.name, '와/과')} 대결
          </PixelButton>
        )}
      </footer>
    </div>
  )
}
