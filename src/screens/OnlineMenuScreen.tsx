import { useEffect, useRef, useState } from 'react'
import { sfx } from '../game/sound.ts'
import { OnlineSession } from '../net/session.ts'
import { type HostedRoom, hostRoom, joinRoom, netMode } from '../net/transport.ts'
import { PixelButton } from '../ui/PixelButton.tsx'

interface Props {
  onBack: () => void
  onConnected: (session: OnlineSession, code: string) => void
}

type HostState =
  | { kind: 'idle' }
  | { kind: 'creating' }
  | { kind: 'waiting'; code: string }
  | { kind: 'error'; message: string }

type JoinState = { kind: 'idle' } | { kind: 'joining' } | { kind: 'error'; message: string }

const messageOf = (e: unknown) => (e instanceof Error ? e.message : '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')

/** 친구와 대결: 방 만들기 / 번호로 들어가기 */
export function OnlineMenuScreen({ onBack, onConnected }: Props) {
  const [host, setHost] = useState<HostState>({ kind: 'idle' })
  const [join, setJoin] = useState<JoinState>({ kind: 'idle' })
  const [code, setCode] = useState('')
  const roomRef = useRef<HostedRoom | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      roomRef.current?.cancel()
      roomRef.current = null
    }
  }, [])

  const cancelRoom = () => {
    roomRef.current?.cancel()
    roomRef.current = null
  }

  const createRoom = async () => {
    cancelRoom()
    setHost({ kind: 'creating' })
    let room: HostedRoom | null = null
    try {
      room = await hostRoom()
      if (!alive.current) {
        room.cancel()
        return
      }
      roomRef.current = room
      setHost({ kind: 'waiting', code: room.code })
      const link = await room.guest
      if (!alive.current || roomRef.current !== room) {
        link.close()
        return
      }
      // 연결된 방은 화면이 바뀌어도 닫지 않는다
      roomRef.current = null
      sfx.confirm()
      onConnected(new OnlineSession(link), room.code)
    } catch (e) {
      if (!alive.current || (room !== null && roomRef.current !== room)) return
      roomRef.current = null
      setHost({ kind: 'error', message: messageOf(e) })
    }
  }

  const stopHosting = () => {
    cancelRoom()
    setHost({ kind: 'idle' })
  }

  const joinByCode = async () => {
    if (!/^\d{4}$/.test(code)) {
      setJoin({ kind: 'error', message: '방 번호 4자리를 넣어 주세요.' })
      return
    }
    cancelRoom()
    setHost({ kind: 'idle' })
    setJoin({ kind: 'joining' })
    try {
      const link = await joinRoom(code)
      if (!alive.current) {
        link.close()
        return
      }
      sfx.confirm()
      onConnected(new OnlineSession(link), code)
    } catch (e) {
      if (alive.current) setJoin({ kind: 'error', message: messageOf(e) })
    }
  }

  return (
    <div className="screen backdrop">
      <header className="screen-head">
        <div>
          <h1 className="outlined">친구와 대결</h1>
          <p>
            {netMode === 'local'
              ? '테스트 모드예요. 같은 브라우저의 다른 탭에서 번호로 들어갈 수 있어요.'
              : '한 사람이 방을 만들고 번호를 불러 주면, 다른 사람이 그 번호로 들어와요.'}
          </p>
        </div>
      </header>

      <div className="online-panels">
        <section className="online-panel placard" aria-labelledby="host-title">
          <h2 id="host-title">방 만들기</h2>
          {host.kind === 'waiting' ? (
            <>
              <p>친구에게 이 번호를 알려 주세요.</p>
              <div className="code-digits" aria-label={`방 번호 ${host.code}`}>
                {host.code.split('').map((d, i) => (
                  <span key={i} className="code-digit">
                    {d}
                  </span>
                ))}
              </div>
              <p className="status blink" role="status">
                친구가 들어오기를 기다리는 중…
              </p>
              <div>
                <PixelButton size="small" onClick={stopHosting}>
                  방 닫기
                </PixelButton>
              </div>
            </>
          ) : (
            <>
              <p>방을 만들면 4자리 번호가 나와요. 방을 만든 사람이 왼쪽에서 시작해요.</p>
              <div>
                <PixelButton tone="gold" onClick={createRoom} disabled={host.kind === 'creating'} autoFocus>
                  {host.kind === 'creating' ? '만드는 중…' : '방 만들기'}
                </PixelButton>
              </div>
              <p className={`status${host.kind === 'error' ? ' error' : ''}`} role="status">
                {host.kind === 'error' ? host.message : ''}
              </p>
            </>
          )}
        </section>

        <section className="online-panel placard" aria-labelledby="join-title">
          <h2 id="join-title">번호로 들어가기</h2>
          <p>친구가 불러 준 방 번호 4자리를 넣어 주세요.</p>
          <input
            className="code-input"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={code}
            aria-label="방 번호 4자리"
            placeholder="0000"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void joinByCode()
            }}
          />
          <div>
            <PixelButton onClick={joinByCode} disabled={join.kind === 'joining'}>
              {join.kind === 'joining' ? '들어가는 중…' : '들어가기'}
            </PixelButton>
          </div>
          <p className={`status${join.kind === 'error' ? ' error' : ''}`} role="status">
            {join.kind === 'error' ? join.message : ''}
          </p>
        </section>
      </div>

      <footer className="screen-foot">
        <PixelButton onClick={onBack}>처음으로</PixelButton>
        <span className="hint">온라인 대전은 둘 다 인터넷에 연결되어 있어야 해요.</span>
      </footer>
    </div>
  )
}
