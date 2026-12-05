import { useEffect } from 'react'
import { sound } from '../lib/sound'

/** Global hover tick + press click for every enabled button. One listener, no per-component wiring. */
export function useUiSounds(enabled: boolean) {
  useEffect(() => {
    sound.setEnabled(enabled)
  }, [enabled])

  useEffect(() => {
    let last: Element | null = null
    let lastAt = 0
    const target = (e: Event) => (e.target as Element | null)?.closest?.('button:not(:disabled), [data-sound]') ?? null

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const el = target(e)
      if (el === last) return
      last = el
      const now = performance.now()
      if (el && now - lastAt > 45) {
        lastAt = now
        sound.hover()
      }
    }
    const onDown = (e: PointerEvent) => {
      sound.unlock()
      if (target(e)) sound.press()
    }
    const onKey = () => sound.unlock()

    document.addEventListener('pointerover', onOver, { passive: true })
    document.addEventListener('pointerdown', onDown, { passive: true })
    document.addEventListener('keydown', onKey, { passive: true })
    return () => {
      document.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])
}
