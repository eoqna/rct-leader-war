import { type ReactNode, useLayoutEffect, useRef } from 'react'

export const STAGE_W = 960
export const STAGE_H = 540

/** 960×540 무대를 창 크기에 맞춰 키운다 (글자·도트가 같은 비율로 커진다). */
export function Stage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      const scale = Math.max(0.5, Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H))
      el.style.zoom = String(scale)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <div className="stage-wrap">
      <div ref={ref} className="stage">
        {children}
      </div>
      <p className="touch-notice">PC 전용 게임이에요. 컴퓨터에서 열어 주세요.</p>
    </div>
  )
}
