import { ITEMS } from './items.ts'

const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'])
const ITEM_KEYS = new Set(ITEMS.map((i) => i.code))

/** 키보드 상태. 프레임마다 endFrame()으로 '방금 눌림/뗌'을 비운다. */
export class Keys {
  private down = new Set<string>()
  /** 이번 프레임에 눌린 횟수 (한 프레임에 여러 번 톡톡 쳐도 센다) */
  private pressed = new Map<string, number>()
  private released = new Set<string>()

  attach(target: Window): () => void {
    const onDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      // ⌘S, Ctrl+D 같은 브라우저 단축키를 아이템 키로 잘못 받지 않는다
      if (ITEM_KEYS.has(e.code) && (e.metaKey || e.ctrlKey || e.altKey)) return
      if (GAME_KEYS.has(e.code)) e.preventDefault()
      if (!this.down.has(e.code)) this.pressed.set(e.code, (this.pressed.get(e.code) ?? 0) + 1)
      this.down.add(e.code)
    }
    const onUp = (e: KeyboardEvent) => {
      if (this.down.delete(e.code)) this.released.add(e.code)
    }
    const onBlur = () => {
      for (const code of this.down) this.released.add(code)
      this.down.clear()
    }
    target.addEventListener('keydown', onDown)
    target.addEventListener('keyup', onUp)
    target.addEventListener('blur', onBlur)
    return () => {
      target.removeEventListener('keydown', onDown)
      target.removeEventListener('keyup', onUp)
      target.removeEventListener('blur', onBlur)
    }
  }

  isDown(code: string): boolean {
    return this.down.has(code)
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code)
  }

  pressCount(code: string): number {
    return this.pressed.get(code) ?? 0
  }

  wasReleased(code: string): boolean {
    return this.released.has(code)
  }

  endFrame(): void {
    this.pressed.clear()
    this.released.clear()
  }
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
}
