import { useEffect, useEffectEvent, useRef } from 'react'
import { sfx } from '../game/sound.ts'

interface Options {
  /** 고를 수 있는 버튼 수 */
  count: number
  /** 지금 고른 번호 (아직 없으면 -1) */
  index: number
  /** 한 줄에 놓인 버튼 수. ↑ ↓는 이만큼 옮긴다. 한 줄짜리 메뉴는 1로 두면 ← →와 똑같이 움직인다 */
  columns?: number
  /** 버튼에 초점이 없어도 화면 어디서나 키를 받는다 */
  anywhere?: boolean
  disabled?: boolean
  onMove: (index: number) => void
  /** Enter로 정했다. 넘기지 않으면 그 버튼을 누른 것으로 친다 */
  onEnter?: (index: number) => void
}

/** 방향키로 고르고 Enter로 정하는 메뉴. 돌려받은 함수로 각 버튼의 ref를 채운다: ref={item(i)} */
export function useMenuKeys({
  count,
  index,
  columns = 1,
  anywhere = true,
  disabled = false,
  onMove,
  onEnter,
}: Options) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([])

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const focused = buttons.current.findIndex((button) => button === e.target)
    if (focused < 0 && !anywhere) return
    // Alt+← 같은 브라우저 단축키는 건드리지 않는다
    if (e.altKey || e.ctrlKey || e.metaKey) return
    // Tab으로 다른 버튼에 가 있으면 골라 둔 것보다 그 버튼이 먼저다
    const at = focused < 0 ? index : focused
    if (e.key === 'Enter') {
      // '뒤로' 같은 다른 버튼에 초점이 있으면 그 버튼이 눌리게 둔다
      if (at < 0 || (focused < 0 && e.target instanceof HTMLButtonElement)) return
      e.preventDefault()
      // 앞 화면에서부터 누르고 있던 Enter로는 정하지 않는다
      if (e.repeat) return
      if (onEnter) onEnter(at)
      else buttons.current[at]?.click()
      return
    }
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: count - 1,
      ArrowDown: columns,
      ArrowUp: count - columns,
    }
    const step = steps[e.key]
    if (step === undefined) return
    e.preventDefault()
    if (disabled) return
    const next = (Math.max(at, 0) + step) % count
    sfx.select()
    onMove(next)
    buttons.current[next]?.focus()
  })

  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (i: number) => (el: HTMLButtonElement | null) => {
    buttons.current[i] = el
  }
}
