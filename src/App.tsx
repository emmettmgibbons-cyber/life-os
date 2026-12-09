import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useHashRoute, type Route } from './hooks/useHashRoute'
import { AuthProvider, useAuth } from './lib/auth'
import { BillingProvider, useBilling } from './lib/billing'
import { DataProvider } from './lib/data'
import { PriceProvider } from './lib/prices'
import { Dashboard } from './pages/Dashboard'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Manage } from './pages/Manage'
import { Paywall } from './pages/Paywall'
import { Share } from './pages/Share'
import { Menu, Nav, type NavLink } from './ui'

const LINKS: NavLink<Route>[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'share', label: 'Share' },
  { id: 'manage', label: 'Manage' },
]

function Shell() {
  const [route, navigate] = useHashRoute()
  const reduce = useReducedMotion()
  const { email, signOut } = useAuth()

  return (
    <>
      <div aria-hidden className="backdrop" />
      <Nav links={LINKS} active={route} onNavigate={navigate} menu={<Menu header={email} items={[{ label: 'Sign out', onSelect: signOut }]} />} />
      <main className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pb-24 pt-[calc(var(--nav-h)+40px)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={route} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            {route === 'manage' ? <Manage /> : route === 'share' ? <Share /> : <Dashboard />}
          </motion.div>
        </AnimatePresence>
      </main>
    </>
  )
}

/** Nothing renders behind this gate without a signed-in session. */
function useWantsSignIn() {
  const read = () => /^#\/?sign(in|up)/.test(window.location.hash)
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return v
}

function Gate() {
  const { session } = useAuth()
  const wantsSignIn = useWantsSignIn()
  if (session === undefined) return <div className="fixed inset-0 bg-bg" />
  // visitors see the landing page; #/signin and #/signup open the sign-in screen
  if (!session) return wantsSignIn ? <Login /> : <Landing />
  return (
    <BillingProvider>
      <Paid />
    </BillingProvider>
  )
}

/** Without an active subscription or trial, the paywall shows instead of the app. */
function Paid() {
  const { billing } = useBilling()
  if (!billing?.access) return <Paywall />
  return (
    <DataProvider>
      <PriceProvider>
        <Shell />
      </PriceProvider>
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
