// 효과음은 파일 없이 WebAudio로 직접 만든다.
let ctx: AudioContext | null = null
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('leaderwar.muted') === '1'

function audio(): AudioContext | null {
  if (muted) return null
  if (!ctx) {
    try {
      ctx = new AudioContext()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(value: boolean): void {
  muted = value
  try {
    localStorage.setItem('leaderwar.muted', value ? '1' : '0')
  } catch {
    // 저장 못 해도 게임은 계속
  }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; delay?: number } = {}) {
  const a = audio()
  if (!a) return
  const t0 = a.currentTime + (opts.delay ?? 0)
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = opts.type ?? 'square'
  osc.frequency.setValueAtTime(freq, t0)
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur)
  const vol = opts.vol ?? 0.06
  gain.gain.setValueAtTime(vol, t0)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(a.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

function noise(dur: number, vol: number, from: number, to: number) {
  const a = audio()
  if (!a) return
  const t0 = a.currentTime
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = a.createBufferSource()
  src.buffer = buffer
  const filter = a.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(from, t0)
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  const gain = a.createGain()
  gain.gain.setValueAtTime(vol, t0)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filter).connect(gain).connect(a.destination)
  src.start(t0)
}

export const sfx = {
  select: () => tone(660, 0.06, { vol: 0.05 }),
  deny: () => tone(160, 0.12, { vol: 0.04, to: 110 }),
  confirm: () => {
    tone(523, 0.07, { vol: 0.05 })
    tone(784, 0.1, { vol: 0.05, delay: 0.07 })
  },
  step: () => tone(140, 0.03, { type: 'triangle', vol: 0.04 }),
  throw: () => noise(0.25, 0.12, 2400, 300),
  hit: () => {
    tone(180, 0.18, { type: 'square', vol: 0.09, to: 60 })
    noise(0.2, 0.15, 1800, 120)
  },
  thud: () => noise(0.22, 0.12, 900, 80),
  splash: () => noise(0.4, 0.1, 3000, 400),
  warp: () => [440, 660, 990].forEach((f, i) => tone(f, 0.09, { type: 'triangle', vol: 0.07, delay: i * 0.05 })),
  rumble: () => noise(1.5, 0.22, 420, 60),
  taunt: () => tone(392, 0.05, { vol: 0.04 }),
  tick: () => tone(1046, 0.03, { vol: 0.03 }),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, { vol: 0.05, delay: i * 0.12 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.06, delay: i * 0.15 })),
}
