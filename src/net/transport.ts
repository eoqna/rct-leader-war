import type { DataConnection, Peer as PeerInstance } from 'peerjs'
import { isNetMsg, type NetMsg } from './protocol.ts'

export type NetRole = 'host' | 'guest'

export interface NetLink {
  readonly role: NetRole
  send(msg: NetMsg): void
  onMessage(cb: (msg: NetMsg) => void): () => void
  onClose(cb: () => void): () => void
  close(): void
}

export interface HostedRoom {
  code: string
  /** 손님이 들어오면 연결된 링크를 돌려준다 */
  guest: Promise<NetLink>
  cancel(): void
}

const PREFIX = 'leaderwar-v1-'

/** 주소 끝에 ?net=local 을 붙이면 같은 브라우저의 두 탭끼리 서버 없이 연결된다 (테스트용). */
export const netMode: 'peer' | 'local' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('net') === 'local' ? 'local' : 'peer'

function randomCode(): string {
  return String(1000 + Math.floor(Math.random() * 9000))
}

class Link implements NetLink {
  readonly role: NetRole
  private readonly sendRaw: (msg: NetMsg) => void
  private readonly closeRaw: () => void
  private readonly messageListeners = new Set<(msg: NetMsg) => void>()
  private readonly closeListeners = new Set<() => void>()
  private readonly backlog: NetMsg[] = []
  private closed = false

  constructor(role: NetRole, sendRaw: (msg: NetMsg) => void, closeRaw: () => void) {
    this.role = role
    this.sendRaw = sendRaw
    this.closeRaw = closeRaw
  }

  send(msg: NetMsg): void {
    if (this.closed) return
    try {
      this.sendRaw(msg)
    } catch {
      this.markClosed()
    }
  }

  onMessage(cb: (msg: NetMsg) => void): () => void {
    this.messageListeners.add(cb)
    if (this.backlog.length > 0) {
      const items = this.backlog.splice(0)
      // 그사이 구독이 바뀌었으면(개발 모드 이중 마운트 등) 지금 구독자에게 넘긴다
      queueMicrotask(() => {
        for (const msg of items) this.deliver(msg)
      })
    }
    return () => {
      this.messageListeners.delete(cb)
    }
  }

  onClose(cb: () => void): () => void {
    this.closeListeners.add(cb)
    return () => {
      this.closeListeners.delete(cb)
    }
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    try {
      this.closeRaw()
    } catch {
      // 이미 닫힘
    }
  }

  /** 화면이 바뀌는 사이에 도착한 메시지는 다음 구독자에게 넘긴다 */
  deliver(msg: NetMsg): void {
    if (this.messageListeners.size === 0) {
      this.backlog.push(msg)
      return
    }
    for (const cb of this.messageListeners) cb(msg)
  }

  markClosed(): void {
    if (this.closed) return
    this.closed = true
    for (const cb of this.closeListeners) cb()
  }
}

// ── PeerJS (WebRTC) ─────────────────────────────

function peerLink(role: NetRole, conn: DataConnection, peer: PeerInstance): Link {
  const link = new Link(
    role,
    (msg) => {
      void conn.send(msg)
    },
    () => {
      conn.close()
      peer.destroy()
    },
  )
  conn.on('data', (data) => {
    if (isNetMsg(data)) link.deliver(data)
  })
  conn.on('close', () => link.markClosed())
  conn.on('error', () => link.markClosed())
  return link
}

function describePeerError(type: string): string {
  switch (type) {
    case 'peer-unavailable':
      return '그 번호의 방이 없어요. 번호를 다시 확인해 주세요.'
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return '연결 서버에 닿지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.'
    case 'browser-incompatible':
      return '이 브라우저는 온라인 대전을 지원하지 않아요. 크롬이나 엣지로 열어 주세요.'
    default:
      return '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
  }
}

async function peerHost(): Promise<HostedRoom> {
  const { Peer } = await import('peerjs')
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode()
    const peer = new Peer(PREFIX + code, { debug: 0 })
    const opened = await new Promise<true | string>((resolve) => {
      peer.on('open', () => resolve(true))
      peer.on('error', (err) => resolve(err.type))
    })
    if (opened === 'unavailable-id') {
      peer.destroy()
      continue
    }
    if (opened !== true) {
      peer.destroy()
      throw new Error(describePeerError(opened))
    }
    let accepted = false
    const guest = new Promise<NetLink>((resolve, reject) => {
      peer.on('connection', (conn) => {
        if (accepted) {
          conn.close()
          return
        }
        accepted = true
        conn.on('open', () => resolve(peerLink('host', conn, peer)))
      })
      peer.on('error', (err) => {
        if (!accepted) reject(new Error(describePeerError(err.type)))
      })
    })
    return { code, guest, cancel: () => peer.destroy() }
  }
  throw new Error('방 번호를 만들지 못했어요. 다시 시도해 주세요.')
}

async function peerJoin(code: string): Promise<NetLink> {
  const { Peer } = await import('peerjs')
  return new Promise<NetLink>((resolve, reject) => {
    const peer = new Peer({ debug: 0 })
    let done = false
    const fail = (message: string) => {
      if (done) return
      done = true
      clearTimeout(timer)
      peer.destroy()
      reject(new Error(message))
    }
    const timer = setTimeout(() => fail('응답이 없어요. 번호를 확인하고 다시 시도해 주세요.'), 15000)
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' })
      conn.on('open', () => {
        if (done) return
        done = true
        clearTimeout(timer)
        resolve(peerLink('guest', conn, peer))
      })
      conn.on('error', () => fail('연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'))
    })
    peer.on('error', (err) => fail(describePeerError(err.type)))
  })
}

// ── 같은 브라우저 탭끼리 (BroadcastChannel) ──────────

type LocalFrame = { k: 'join' } | { k: 'accept' } | { k: 'msg'; from: NetRole; m: unknown } | { k: 'bye'; from: NetRole }

function localLink(role: NetRole, channel: BroadcastChannel): Link {
  const link = new Link(
    role,
    (msg) => channel.postMessage({ k: 'msg', from: role, m: msg } satisfies LocalFrame),
    () => {
      channel.postMessage({ k: 'bye', from: role } satisfies LocalFrame)
      channel.close()
    },
  )
  channel.onmessage = (e: MessageEvent<LocalFrame>) => {
    const frame = e.data
    if (frame.k === 'msg' && frame.from !== role && isNetMsg(frame.m)) link.deliver(frame.m)
    if (frame.k === 'bye' && frame.from !== role) link.markClosed()
  }
  return link
}

async function localHost(): Promise<HostedRoom> {
  const code = randomCode()
  const channel = new BroadcastChannel(PREFIX + code)
  const guest = new Promise<NetLink>((resolve) => {
    channel.onmessage = (e: MessageEvent<LocalFrame>) => {
      if (e.data.k !== 'join') return
      channel.postMessage({ k: 'accept' } satisfies LocalFrame)
      resolve(localLink('host', channel))
    }
  })
  return { code, guest, cancel: () => channel.close() }
}

async function localJoin(code: string): Promise<NetLink> {
  const channel = new BroadcastChannel(PREFIX + code)
  return new Promise<NetLink>((resolve, reject) => {
    const timer = setTimeout(() => {
      channel.close()
      reject(new Error('그 번호의 방이 없어요. 번호를 다시 확인해 주세요.'))
    }, 3000)
    channel.onmessage = (e: MessageEvent<LocalFrame>) => {
      if (e.data.k !== 'accept') return
      clearTimeout(timer)
      resolve(localLink('guest', channel))
    }
    channel.postMessage({ k: 'join' } satisfies LocalFrame)
  })
}

export function hostRoom(): Promise<HostedRoom> {
  return netMode === 'local' ? localHost() : peerHost()
}

export function joinRoom(code: string): Promise<NetLink> {
  return netMode === 'local' ? localJoin(code) : peerJoin(code)
}
