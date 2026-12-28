import { useSyncExternalStore } from 'react'
import { getLeader, type LeaderId } from '../data/leaders.ts'
import type { Slot } from '../game/physics.ts'
import type { OnlineSession, SessionSnapshot } from '../net/session.ts'
import { LeaderGrid } from '../ui/LeaderGrid.tsx'
import { LeaderSprite } from '../ui/PixelArt.tsx'
import { PixelButton } from '../ui/PixelButton.tsx'
import { MatchScreen, type ResultView } from './MatchScreen.tsx'

interface Props {
  session: OnlineSession
  code: string
  onExit: () => void
}

export function OnlineSessionScreen({ session, code, onExit }: Props) {
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot)

  const leave = () => {
    session.leave()
    onExit()
  }

  if (snap.stage === 'match' && snap.match) {
    const { match } = snap
    const localSlot: Slot = snap.role === 'host' ? 0 : 1
    const result = (winner: Slot | -1): ResultView => {
      const title = winner === -1 ? '무승부' : winner === localSlot ? '승리!' : '패배…'
      const why = match.wonByHp ? '함께 바다에 빠져서 체력이 더 많이 남은 쪽이 이겼어요. ' : ''
      if (snap.closed) {
        return { title, note: snap.closeReason, actions: [{ label: '처음으로', tone: 'gold', onClick: leave }] }
      }
      if (snap.role === 'host') {
        return {
          title,
          note: `${why}같은 정상으로 한 판 더 하거나, 대기실에서 정상을 바꿀 수 있어요.`,
          actions: [
            { label: '한 판 더', tone: 'gold', onClick: () => session.start() },
            { label: '정상 바꾸기', onClick: () => session.backToLobby() },
            { label: '나가기', onClick: leave },
          ],
        }
      }
      return {
        title,
        note: `${why}방장이 다음 판을 고르고 있어요. 잠시만 기다려 주세요.`,
        actions: [{ label: '나가기', onClick: leave }],
      }
    }
    return (
      <MatchScreen
        key={snap.matchId}
        match={match}
        caption={`친구와 대결 ${snap.matchId}번째 판`}
        pausable={false}
        result={result}
        quitLabel="나가기"
        onQuit={leave}
      />
    )
  }

  return <Lobby session={session} snap={snap} code={code} onLeave={leave} />
}

function SlotCard({ label, pick, ready, isMe }: { label: string; pick: LeaderId | null; ready: boolean; isMe: boolean }) {
  return (
    <div className="lobby-slot placard">
      {pick ? <LeaderSprite id={pick} scale={2} /> : <span className="slot-empty" aria-hidden="true" />}
      <div>
        <span className="label">
          {label}
          {isMe ? ' (나)' : ''}
        </span>
        <strong>{pick ? getLeader(pick).name : '고르는 중…'}</strong>
        <span className={ready ? 'ready' : 'not-ready'}>{ready ? '준비 완료' : '준비 전'}</span>
      </div>
    </div>
  )
}

function Lobby({ session, snap, code, onLeave }: { session: OnlineSession; snap: SessionSnapshot; code: string; onLeave: () => void }) {
  const isHost = snap.role === 'host'
  const hostPick = isHost ? snap.myPick : snap.peerPick
  const guestPick = isHost ? snap.peerPick : snap.myPick
  const guestReady = isHost ? snap.peerReady : snap.myReady

  let help: string
  if (snap.versionMismatch) help = '친구와 게임 버전이 달라요. 둘 다 새로고침한 뒤 다시 들어와 주세요.'
  else if (isHost) {
    if (!snap.myPick) help = '내 정상을 골라 주세요.'
    else if (!snap.peerPick) help = '친구가 정상을 고르는 중이에요.'
    else if (!snap.peerReady) help = '친구가 준비를 마치면 시작할 수 있어요.'
    else help = '둘 다 준비됐어요. 대결을 시작해 주세요.'
  } else if (!snap.myPick) help = '내 정상을 고르고 준비 완료를 눌러 주세요.'
  else if (!snap.myReady) help = '다 골랐으면 준비 완료를 눌러 주세요.'
  else help = '방장이 대결을 시작하기를 기다리는 중이에요.'

  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">대기실</h1>
          <p>
            방 번호 {code}. 같은 정상끼리 붙어도 괜찮아요.
          </p>
        </div>
      </header>

      <div className="lobby">
        <LeaderGrid
          selected={snap.myPick}
          onSelect={(id) => session.pick(id)}
          onConfirm={(id) => {
            session.pick(id)
            if (!isHost) session.setReady(true)
          }}
          badge={snap.peerPick ? { id: snap.peerPick, text: '친구' } : null}
          disabled={snap.closed}
        />
        <div className="lobby-side">
          <SlotCard label="방장 (왼쪽)" pick={hostPick} ready={hostPick !== null} isMe={isHost} />
          <SlotCard label="손님 (오른쪽)" pick={guestPick} ready={guestReady} isMe={!isHost} />
          <p className={`lobby-help${snap.versionMismatch ? ' error' : ''}`} role="status">
            {help}
          </p>
          {isHost ? (
            <PixelButton tone="gold" disabled={!session.canStart} onClick={() => session.start()}>
              대결 시작
            </PixelButton>
          ) : (
            <PixelButton
              tone={snap.myReady ? 'paper' : 'gold'}
              disabled={!snap.myPick || snap.closed}
              onClick={() => session.setReady(!snap.myReady)}
            >
              {snap.myReady ? '준비 취소' : '준비 완료'}
            </PixelButton>
          )}
        </div>
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onLeave}>나가기</PixelButton>
      </footer>

      {snap.closed && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="closed-title">
          <div className="result placard">
            <h2 id="closed-title">연결 끊김</h2>
            <p>{snap.closeReason}</p>
            <div className="actions">
              <PixelButton tone="gold" onClick={onLeave} autoFocus>
                처음으로
              </PixelButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
