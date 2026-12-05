import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Backdrop, NAV, Sidebar } from './components'
import { ROUTES, useHashRoute } from './hooks/useHashRoute'
import { DesignDemo } from './pages/DesignDemo'
import { Placeholder } from './pages/Placeholder'
import { useRef } from 'react'

export default function App() {
  const [route, navigate] = useHashRoute()
  const reduce = useReducedMotion()

  // slide direction follows nav order (down the list → slide up/left)
  const prev = useRef(route)
  const dir = ROUTES.indexOf(route) >= ROUTES.indexOf(prev.current) ? 1 : -1
  prev.current = route

  const item = NAV.find((n) => n.id === route)!

  return (
    <>
      <Backdrop />
      <Sidebar active={route} onNavigate={navigate} />

      <main className="relative min-h-dvh px-4 pb-32 pt-6 sm:px-6 md:pb-10 md:pl-32 md:pr-8 md:pt-10">
        <div className="mx-auto max-w-6xl">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={route}
              custom={dir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : 32 * d }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : -32 * d }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {route === 'dashboard' ? <DesignDemo /> : <Placeholder title={item.label} icon={item.icon} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </>
  )
}
