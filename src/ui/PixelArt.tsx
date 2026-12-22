import { useEffect, useRef } from 'react'
import type { LeaderId } from '../data/leaders.ts'
import { getFlag, getHead, getSprite, type Pose } from '../game/sprites.ts'

type Art = 'idle' | 'walk' | 'hurt' | 'dead' | 'head' | 'flag'

function artFor(id: LeaderId, art: Art): HTMLCanvasElement {
  if (art === 'head') return getHead(id)
  if (art === 'flag') return getFlag(id)
  return getSprite(id, art)
}

/** 도트 캔버스를 정수배로 키워서 그린다 */
function PixelCanvas({
  id,
  art,
  scale,
  flip = false,
  className,
  label,
}: {
  id: LeaderId
  art: Art
  scale: number
  flip?: boolean
  className?: string
  label?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const img = artFor(id, art)
    canvas.width = img.width
    canvas.height = img.height
    canvas.style.width = `${img.width * scale}px`
    canvas.style.height = `${img.height * scale}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, img.width, img.height)
    ctx.save()
    if (flip) {
      ctx.translate(img.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(img, 0, 0)
    ctx.restore()
  }, [id, art, scale, flip])

  return (
    <canvas
      ref={ref}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}

export function LeaderSprite({
  id,
  scale = 4,
  pose = 'idle',
  flip = false,
  label,
}: {
  id: LeaderId
  scale?: number
  pose?: Pose
  flip?: boolean
  label?: string
}) {
  return <PixelCanvas id={id} art={pose} scale={scale} flip={flip} label={label} />
}

export function LeaderHead({ id, scale = 3 }: { id: LeaderId; scale?: number }) {
  return <PixelCanvas id={id} art="head" scale={scale} />
}

export function FlagIcon({ id, scale = 2, className = 'flag' }: { id: LeaderId; scale?: number; className?: string }) {
  return <PixelCanvas id={id} art="flag" scale={scale} className={className} />
}
