import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { useEffect } from 'react'

/**
 * A faint accent light that trails the cursor and brightens over glass panels.
 * One composited layer, moved by transform; disabled on touch and reduced motion.
 */
export function CursorGlow() {
  const reduce = useReducedMotion()
  const x = useMotionValue(-1000)
  const y = useMotionValue(-1000)
  const sx = useSpring(x, { stiffness: 180, damping: 26, mass: 0.6 })
  const sy = useSpring(y, { stiffness: 180, damping: 26, mass: 0.6 })
  const o = useMotionValue(0)
  const so = useSpring(o, { stiffness: 120, damping: 24 })

  useEffect(() => {
    if (reduce || !matchMedia('(pointer: fine)').matches) return
    const onMove = (e: PointerEvent) => {
      x.set(e.clientX - 260)
      y.set(e.clientY - 260)
      const overGlass = (e.target as Element | null)?.closest?.('.glass')
      o.set(overGlass ? 1 : 0.25)
    }
    const onLeave = () => o.set(0)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [reduce, x, y, o])

  if (reduce) return null
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[5] size-[520px] rounded-full"
      style={{
        x: sx,
        y: sy,
        opacity: so,
        background: 'radial-gradient(closest-side, rgb(var(--accent-rgb) / 0.075), rgb(var(--accent-rgb) / 0.02) 55%, transparent)',
      }}
    />
  )
}
