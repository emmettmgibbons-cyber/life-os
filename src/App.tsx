import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useMemo } from 'react'
import { useHashRoute, type Route } from './hooks/useHashRoute'
import { AuthProvider, useAuth } from './lib/auth'
import { DataProvider } from './lib/data'
import { PriceProvider } from './lib/prices'
import { StoreProvider } from './lib/store'
import { ToastProvider } from './lib/toast'
import { UICtx } from './lib/ui'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Manage } from './pages/Manage'
import { Menu, Nav, type NavLink } from './ui'

// the code page carries its own highlighter: load it on demand
const CodePage = lazy(() => import('./pages/code/CodePage'))

const LINKS: NavLink<Route>[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'code', label: 'Code' },
]

function Shell() {
  const [route, navigate] = useHashRoute()
  const reduce = useReducedMotion()
  const { email, signOut } = useAuth()
  const ui = useMemo(() => ({ navigate, openPalette: () => {} }), [navigate])

  if (route === 'code')
    return (
      <UICtx.Provider value={ui}>
        <Suspense fallback={<div className="fixed inset-0 bg-bg" />}>
          <CodePage />
        </Suspense>
      </UICtx.Provider>
    )

  return (
    <UICtx.Provider value={ui}>
      <div aria-hidden className="backdrop" />
      <Nav links={LINKS} active={route} onNavigate={navigate} menu={<Menu header={email} items={[{ label: 'Manage data', onSelect: () => navigate('manage') }, { label: 'Sign out', onSelect: signOut }]} />} />
      <main className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pb-24 pt-[calc(var(--nav-h)+40px)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={route} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            {route === 'manage' ? <Manage /> : <Dashboard />}
          </motion.div>
        </AnimatePresence>
      </main>
    </UICtx.Provider>
  )
}

/** Nothing renders behind this gate without a signed-in session. */
function Gate() {
  const { session } = useAuth()
  if (session === undefined) return <div className="fixed inset-0 bg-bg" />
  if (!session) return <Login />
  return (
    <DataProvider>
      <StoreProvider>
        <ToastProvider>
          <PriceProvider>
            <Shell />
          </PriceProvider>
        </ToastProvider>
      </StoreProvider>
    </DataProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
