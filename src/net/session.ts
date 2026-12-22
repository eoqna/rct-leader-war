import { isLeaderId, type LeaderId } from '../data/leaders.ts'
import { NET_VERSION, W } from '../game/constants.ts'
import { Match } from '../game/match.ts'
import { makeOnlineStart, type OnlineStart, onlineMatchConfig } from '../modes.ts'
import type { NetMsg } from './protocol.ts'
import type { NetLink, NetRole } from './transport.ts'

export interface SessionSnapshot {
  role: NetRole
  stage: 'lobby' | 'match'
  myPick: LeaderId | null
  myReady: boolean
  peerPick: LeaderId | null
  peerReady: boolean
  match: Match | null
  matchId: number
  closed: boolean
  closeReason: string
  versionMismatch: boolean
}

/**
 * 친구 대전 한 번의 연결을 맡는다 (대기실 → 대결 → 다시 대기실).
 * 대결은 메시지를 받는 즉시 만들어서, 화면이 바뀌는 사이에 오는 메시지도 놓치지 않는다.
 */
export class OnlineSession {
  private readonly link: NetLink
  private snap: SessionSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly unsubs: Array<() => void> = []

  constructor(link: NetLink) {
    this.link = link
    this.snap = {
      role: link.role,
      stage: 'lobby',
      myPick: null,
      myReady: false,
      peerPick: null,
      peerReady: false,
      match: null,
      matchId: 0,
      closed: false,
      closeReason: '',
      versionMismatch: false,
    }
    this.unsubs.push(link.onMessage((msg) => this.onMessage(msg)))
    this.unsubs.push(
      link.onClose(() => {
        if (!this.snap.closed) this.update({ closed: true, closeReason: '상대와 연결이 끊겼어요.' })
      }),
    )
    link.send({ t: 'hello', v: NET_VERSION })
  }

  readonly subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }

  readonly getSnapshot = (): SessionSnapshot => this.snap

  get role(): NetRole {
    return this.link.role
  }

  get canStart(): boolean {
    const s = this.snap
    return s.role === 'host' && !s.closed && !s.versionMismatch && s.myPick !== null && s.peerPick !== null && s.peerReady
  }

  pick(leader: LeaderId): void {
    if (this.snap.stage !== 'lobby' || this.snap.closed) return
    this.update({ myPick: leader, myReady: false })
    this.sendPick()
  }

  setReady(ready: boolean): void {
    if (this.snap.stage !== 'lobby' || this.snap.myPick === null) return
    this.update({ myReady: ready })
    this.sendPick()
  }

  /** 방장: 대결 시작 (같은 정상으로 한 판 더도 이걸 쓴다) */
  start(): void {
    const { myPick, peerPick } = this.snap
    if (this.link.role !== 'host' || this.snap.closed || myPick === null || peerPick === null) return
    if (this.snap.stage === 'lobby' && !this.canStart) return
    const start = makeOnlineStart([myPick, peerPick])
    this.link.send({ t: 'start', ...start })
    this.beginMatch(start)
  }

  /** 방장: 둘 다 대기실로 */
  backToLobby(): void {
    if (this.link.role !== 'host' || this.snap.closed) return
    this.link.send({ t: 'lobby' })
    this.goLobby()
  }

  /** 나가기: 상대에게 알리고 연결을 끊는다 */
  leave(): void {
    if (!this.snap.closed) this.link.send({ t: 'leave' })
    this.dispose()
  }

  dispose(): void {
    for (const unsub of this.unsubs) unsub()
    this.unsubs.length = 0
    this.snap.match?.dispose()
    this.link.close()
    if (!this.snap.closed) this.update({ closed: true, closeReason: '연결을 끊었어요.' })
  }

  private sendPick(): void {
    this.link.send({ t: 'pick', leader: this.snap.myPick, ready: this.snap.myReady })
  }

  private onMessage(msg: NetMsg): void {
    switch (msg.t) {
      case 'hello':
        if (msg.v !== NET_VERSION) this.update({ versionMismatch: true })
        if (this.snap.myPick !== null) this.sendPick()
        break
      case 'pick':
        if (msg.leader !== null && !isLeaderId(msg.leader)) return
        this.update({ peerPick: msg.leader, peerReady: msg.leader !== null && msg.ready === true })
        break
      case 'start':
        if (this.link.role === 'guest' && validStart(msg)) {
          this.beginMatch({ seed: msg.seed, heights: msg.heights, spawns: msg.spawns, leaders: msg.leaders, first: msg.first })
        }
        break
      case 'lobby':
        if (this.link.role === 'guest') this.goLobby()
        break
      case 'leave':
        this.update({ closed: true, closeReason: '상대가 방을 나갔어요.' })
        this.link.close()
        break
      default:
        break
    }
  }

  private beginMatch(start: OnlineStart): void {
    this.snap.match?.dispose()
    const match = new Match(onlineMatchConfig(start, this.link.role, this.link))
    this.update({ stage: 'match', match, matchId: this.snap.matchId + 1 })
  }

  private goLobby(): void {
    this.snap.match?.dispose()
    this.update({ stage: 'lobby', match: null, myReady: false, peerReady: false })
  }

  private update(patch: Partial<SessionSnapshot>): void {
    this.snap = { ...this.snap, ...patch }
    for (const cb of this.listeners) cb()
  }
}

function validStart(msg: Extract<NetMsg, { t: 'start' }>): boolean {
  return (
    Number.isFinite(msg.seed) &&
    Array.isArray(msg.heights) &&
    msg.heights.length === W &&
    msg.heights.every((h) => Number.isFinite(h)) &&
    Array.isArray(msg.spawns) &&
    msg.spawns.length === 2 &&
    Array.isArray(msg.leaders) &&
    isLeaderId(msg.leaders[0]) &&
    isLeaderId(msg.leaders[1]) &&
    (msg.first === 0 || msg.first === 1)
  )
}
