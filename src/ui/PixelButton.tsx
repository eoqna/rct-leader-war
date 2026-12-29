import type { ComponentProps } from 'react'
import { sfx } from '../game/sound.ts'

interface Props extends ComponentProps<'button'> {
  tone?: 'paper' | 'gold'
  size?: 'normal' | 'small'
}

export function PixelButton({
  tone = 'paper',
  size = 'normal',
  className,
  onClick,
  onKeyDown,
  type = 'button',
  ...rest
}: Props) {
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
      onKeyDown={(e) => {
        // 앞 화면에서부터 누르고 있던 Enter로 다음 화면의 버튼까지 눌리지 않게 한다
        if (e.key === 'Enter' && e.repeat) e.preventDefault()
        onKeyDown?.(e)
      }}
    />
  )
}
