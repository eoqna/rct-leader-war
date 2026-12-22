import { useLayoutEffect, useRef } from 'react'
import { STAGE_W } from './Stage.tsx'

/** 화면 2px = 도트 1칸 (대전 화면의 도트와 같은 크기) */
const DOT = 2
const SHADOW = 2
/** 대전 화면 위쪽 명패가 끝나는 높이 (무대 px) */
const HUD_BOTTOM = 80
const INK = [25, 20, 40] as const
const PAPER = [255, 255, 255] as const

interface Props {
  text: string
  /** 꼬리 끝이 닿을 위치(무대 px). 주면 그 위에 떠 있고, 없으면 일반 블록으로 놓인다 */
  anchorX?: number
  anchorY?: number
  /** 블록으로 놓일 때 꼬리 길이(px) */
  tailHeight?: number
  maxTextWidth?: number
  size?: 'big' | 'small'
  seed?: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const even = (v: number) => Math.ceil(v / 2) * 2
const noise = (seed: number, i: number) => {
  const s = Math.sin(seed * 91.17 + i * 12.9898) * 43758.5453
  return s - Math.floor(s)
}

/**
 * 뾰족뾰족한 외침 말풍선 윤곽 (도트 단위).
 * 타원 둘레를 같은 간격으로 나눠 가시 끝(타원 위)과 골(안쪽으로 depth)을 번갈아 찍는다.
 * 꼬리는 꼬리 끝에서 가장 가까운 가시 하나를 길게 늘인 것.
 */
function burst(w: number, bodyH: number, depth: number, tailH: number, tailX: number | null, seed: number) {
  const cx = w / 2
  const cy = bodyH / 2
  const rx = w / 2 - 1.5
  const ry = bodyH / 2 - 1.5
  const SAMPLES = 720
  const ring: Array<[number, number, number]> = []
  const lens: number[] = [0]
  for (let i = 0; i <= SAMPLES; i++) {
    const t = -Math.PI / 2 + (i / SAMPLES) * Math.PI * 2
    ring.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, t])
    if (i > 0) lens.push(lens[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]))
  }
  const perimeter = lens[SAMPLES]
  const spikes = Math.max(10, Math.round(perimeter / (depth * 1.9)))
  const pts: Array<[number, number]> = []
  let j = 0
  for (let k = 0; k < spikes * 2; k++) {
    const target = (k / (spikes * 2)) * perimeter
    while (j < SAMPLES - 1 && lens[j + 1] < target) j++
    const [x, y, t] = ring[j]
    let nx = Math.cos(t) / rx
    let ny = Math.sin(t) / ry
    const nl = Math.hypot(nx, ny)
    nx /= nl
    ny /= nl
    const d = k % 2 === 0 ? -noise(seed, k) * depth * 0.25 : depth * (0.8 + noise(seed, k) * 0.35)
    pts.push([x - nx * d, y - ny * d])
  }
  if (tailX !== null && tailH > 0) {
    const tip: [number, number] = [tailX, bodyH + tailH - 1]
    let best = 0
    let bestD = Infinity
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = pts[i]
      if (y < cy) continue
      const dist = Math.hypot(x - tip[0], y - tip[1])
      if (dist < bestD) {
        bestD = dist
        best = i
      }
    }
    pts[best] = tip
  }
  return pts
}

function inside(px: number, py: number, poly: Array<[number, number]>): boolean {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

function paintBubble(canvas: HTMLCanvasElement, w: number, bh: number, depth: number, th: number, tx: number | null, seed: number) {
  const cw = w + SHADOW
  const ch = bh + th + SHADOW
  canvas.width = cw
  canvas.height = ch
  canvas.style.width = `${cw * DOT}px`
  canvas.style.height = `${ch * DOT}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const poly = burst(w, bh, depth, th, tx, seed)
  const mask = new Uint8Array(cw * ch)
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) mask[y * cw + x] = inside(x + 0.5, y + 0.5, poly) ? 1 : 0
  }
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= ch ? 0 : mask[y * cw + x])
  const img = ctx.createImageData(cw, ch)
  const put = (i: number, c: readonly [number, number, number]) => {
    img.data[i * 4] = c[0]
    img.data[i * 4 + 1] = c[1]
    img.data[i * 4 + 2] = c[2]
    img.data[i * 4 + 3] = 255
  }
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const i = y * cw + x
      if (mask[i]) {
        const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)
        put(i, edge ? INK : PAPER)
      } else if (at(x - SHADOW, y - SHADOW)) {
        put(i, INK)
      }
    }
  }
  ctx.putImageData(img, 0, 0)
}

/** 등장 대사용 뾰족 말풍선 */
export function SpikyBubble({ text, anchorX, anchorY, tailHeight = 16, maxTextWidth = 230, size = 'big', seed = 1 }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textRef = useRef<HTMLParagraphElement>(null)
  const anchored = anchorX !== undefined && anchorY !== undefined

  useLayoutEffect(() => {
    let cancelled = false
    const layout = () => {
      const box = boxRef.current
      const canvas = canvasRef.current
      const textEl = textRef.current
      if (cancelled || !box || !canvas || !textEl || textEl.offsetWidth === 0) return
      // 실제 글줄이 차지하는 크기 (무대가 확대돼 있으면 그만큼 나눈다)
      const zoom = textEl.getBoundingClientRect().width / textEl.offsetWidth || 1
      const range = document.createRange()
      range.selectNodeContents(textEl)
      const rect = range.getBoundingClientRect()
      const tw = rect.width / zoom / DOT
      const th = textEl.offsetHeight / DOT
      // 가시 골 안쪽 타원(반지름 - depth)에 글자 상자가 들어가도록
      const depth = size === 'big' ? 7 : 4
      const rx = tw / Math.SQRT2 + depth + 4
      const ry = th / Math.SQRT2 + depth + 3
      const w = Math.max(Math.ceil(rx * 2 + 3), size === 'big' ? 96 : 72)
      const bh = Math.max(Math.ceil(ry * 2 + 3), size === 'big' ? 40 : 28)
      let th2 = Math.round(tailHeight / DOT)
      let tx = Math.round(w / 2)
      if (anchorX !== undefined && anchorY !== undefined) {
        const bodyW = w * DOT
        const bodyH = bh * DOT
        const leftSide = anchorX < STAGE_W / 2
        const left = even(clamp(anchorX - bodyW * (leftSide ? 0.24 : 0.76), 8, STAGE_W - bodyW - 8))
        tx = Math.round(clamp(anchorX - left, 24, bodyW - 24) / DOT)
        // 가능하면 위쪽 명패(HUD) 아래에 두고, 자리가 모자라면 꼬리를 줄인다
        let tailPx = even(clamp(anchorY - bodyH - HUD_BOTTOM, 12, 56))
        const top = even(Math.max(4, anchorY - tailPx - bodyH))
        tailPx = even(Math.max(10, anchorY - top - bodyH))
        th2 = tailPx / DOT
        box.style.left = `${left}px`
        box.style.top = `${top}px`
      }
      box.style.width = `${w * DOT}px`
      box.style.height = `${(bh + th2) * DOT}px`
      box.style.transformOrigin = `${tx * DOT}px ${(bh + th2) * DOT}px`
      textEl.style.left = `${(w * DOT) / 2}px`
      textEl.style.top = `${(bh * DOT) / 2}px`
      paintBubble(canvas, w, bh, depth, th2, tx, seed)
    }
    layout()
    void document.fonts?.ready.then(layout)
    return () => {
      cancelled = true
    }
  }, [text, anchorX, anchorY, tailHeight, size, seed])

  return (
    <div ref={boxRef} className={`spiky spiky--${size}${anchored ? '' : ' spiky--inline'}`}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <p ref={textRef} className="spiky-text" style={{ maxWidth: maxTextWidth }}>
        {text}
      </p>
    </div>
  )
}
