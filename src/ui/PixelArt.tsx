import { useEffect, useRef } from 'react'
import type { LeaderId } from '../data/leaders.ts'
import type { ItemId } from '../game/items.ts'
import { getFlag, getFood, getHead, getItemIcon, getSprite, type Pose } from '../game/sprites.ts'

/** 도트 캔버스를 정수배로 키워서 그린다 */
function PixelCanvas({
  image,
  scale,
  flip = false,
  className,
  label,
}: {
  image: HTMLCanvasElement
  scale: number
  flip?: boolean
  className?: string
  label?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = image.width
    canvas.height = image.height
    canvas.style.width = `${image.width * scale}px`
    canvas.style.height = `${image.height * scale}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, image.width, image.height)
    ctx.save()
    if (flip) {
      ctx.translate(image.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(image, 0, 0)
    ctx.restore()
  }, [image, scale, flip])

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
  return <PixelCanvas image={getSprite(id, pose)} scale={scale} flip={flip} label={label} />
}

export function LeaderHead({ id, scale = 3 }: { id: LeaderId; scale?: number }) {
  return <PixelCanvas image={getHead(id)} scale={scale} />
}

export function FlagIcon({ id, scale = 2, className = 'flag' }: { id: LeaderId; scale?: number; className?: string }) {
  return <PixelCanvas image={getFlag(id)} scale={scale} className={className} />
}

export function FoodIcon({ id, scale = 2, className }: { id: LeaderId; scale?: number; className?: string }) {
  return <PixelCanvas image={getFood(id)} scale={scale} className={className} />
}

export function ItemIcon({ id, scale = 2 }: { id: ItemId; scale?: number }) {
  return <PixelCanvas image={getItemIcon(id)} scale={scale} />
}
