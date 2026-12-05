import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BuildBadge, CommandPalette, NAV, Sidebar, TopBar, useSidebarWide } from './components'
import { cn } from './lib/cn'
import { ROUTES, useHashRoute, type Route } from './hooks/useHashRoute'
import { useUiSounds } from './hooks/useUiSounds'
import { StoreProvider, useStore } from './lib/store'
import { ToastProvider } from './lib/toast'
import { UICtx } from './lib/ui'
import { Dashboard } from './pages/Dashboard'
import { DesignKit } from './pages/DesignKit'
import { LogPage } from './pages/LogPage'
import { Placeholder } from './pages/Placeholder'
import { SettingsPage } from './pages/SettingsPage'

// the code page is a full-screen editor with its own fonts and highlighter: load it on demand
const CodePage = lazy(() => import('./pages/code/CodePage'))

function Page({ route }: { route: Route }) {
  if (route === 'dashboard') return <Dashboard />
  if (route === 'log') return <LogPage />
  if (route === 'kit') return <DesignKit />
  if (route === 'settings') return <SettingsPage />
  const item = NAV.find((n) => n.id === route)!
  return <Placeholder title={item.label} icon={item.icon} />
}

function Shell() {
  const [route, navigate] = useHashRoute()
  const reduce = useReducedMotion()
  const { settings } = useStore()
  const [palette, setPalette] = useState({ open: false, prefill: '', id: 0 })

  const wide = useSidebarWide()
  useUiSounds(settings.sound)

  // Night Shift: swap tokens on <html>; a brief dim masks the instant colour change
  const [dimKey, setDimKey] = useState(0)
  const firstShift = useRef(true)
  useEffect(() => {
    document.documentElement.dataset.shift = settings.nightShift ? 'night' : 'day'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#000000')
    if (firstShift.current) firstShift.current = false
    else setDimKey((k) => k + 1)
  }, [settings.nightShift])

  // ⌘K / Ctrl+K (the code page has its own quick open)
  const routeRef = useRef(route)
  routeRef.current = route
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (routeRef.current === 'terminal') return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => ({ open: !p.open, prefill: '', id: p.open ? p.id : p.id + 1 }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openPalette = useCallback((prefill = '') => setPalette((p) => ({ open: true, prefill, id: p.id + 1 })), [])
  const ui = useMemo(() => ({ navigate, openPalette }), [navigate, openPalette])

  // slide direction follows nav order
  const prev = useRef(route)
  const dir = ROUTES.indexOf(route) >= ROUTES.indexOf(prev.current) ? 1 : -1
  prev.current = route

  if (route === 'terminal')
    return (
      <UICtx.Provider value={ui}>
        <Suspense fallback={<div className="fixed inset-0 bg-[#0a0a0a]" />}>
          <CodePage />
        </Suspense>
      </UICtx.Provider>
    )

  return (
    <UICtx.Provider value={ui}>
      <TopBar />
      <Sidebar active={route} onNavigate={navigate} />

      <main
        className={cn(
          'relative min-h-dvh px-4 pb-36 pt-16 transition-[padding] duration-300 sm:px-6 md:pb-16 md:pl-[108px] md:pr-6 md:pt-[68px]',
          wide && 'xl:pl-[272px]',
        )}
      >
        <div className="mx-auto max-w-[1360px]">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={route}
              custom={dir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : 28 * d }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : -28 * d }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <Page route={route} />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <BuildBadge />
      <CommandPalette open={palette.open} openId={palette.id} prefill={palette.prefill} onClose={() => setPalette((p) => ({ ...p, open: false }))} />

      <AnimatePresence>
        {dimKey > 0 && (
          <motion.div
            key={dimKey}
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[95] bg-black"
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>
    </UICtx.Provider>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  )
}
