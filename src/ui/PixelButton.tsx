import type { ButtonHTMLAttributes } from 'react'
import { sfx } from '../game/sound.ts'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'paper' | 'gold'
  size?: 'normal' | 'small'
}

export function PixelButton({ tone = 'paper', size = 'normal', className, onClick, type = 'button', ...rest }: Props) {
  const classes = ['pbtn', tone === 'gold' ? 'pbtn--gold' : '', size === 'small' ? 'pbtn--small' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      onClick={(e) => {
        sfx.select()
        onClick?.(e)
      }}
    />
  )
}
