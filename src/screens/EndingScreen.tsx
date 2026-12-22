import { getDifficulty } from '../data/difficulty.ts'
import { getLeader } from '../data/leaders.ts'
import type { StoryRun } from '../modes.ts'
import { LeaderHead, LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'

export function EndingScreen({ run, onTitle }: { run: StoryRun; onTitle: () => void }) {
  const me = getLeader(run.leader)
  const diff = getDifficulty(run.difficulty)
  return (
    <div className="screen backdrop ending">
      <div>
        <h1 className="outlined">돌팔매 정상회담 우승</h1>
        <div className="ending-hero">
          <LeaderSprite id={me.id} scale={6} label={`${me.country} ${me.name}`} />
        </div>
        <p className="outlined">
          {me.name}, {diff.name} 난이도에서 정상 7명을 모두 이겼어요!
        </p>
        <div className="heads" aria-label="이긴 정상들">
          {run.order.map((id) => (
            <span key={id} className="head-chip placard" title={getLeader(id).name}>
              <LeaderHead id={id} scale={3} />
            </span>
          ))}
        </div>
        <div className="ending-actions">
          <PixelButton tone="gold" onClick={onTitle} autoFocus>
            처음으로
          </PixelButton>
        </div>
      </div>
      <div className="flash" aria-hidden="true" />
    </div>
  )
}
