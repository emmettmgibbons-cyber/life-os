import { Check, LayoutDashboard, ListOrdered, NotebookPen, Phone, Plus, Signpost, WalletCards } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { go, hrefFor, useHashRoute } from './hooks/useHashRoute'
import { AuthProvider, useAuth } from './lib/auth'
import { downloadCopy } from './lib/download'
import { SIDES, type Side } from './lib/book'
import { cn } from './lib/cn'
import { LogProvider, useLog } from './lib/log'
import type { Studio } from './lib/sales'
import { RoadProvider, useRoad } from './lib/roadStore'
import { BookProvider, useBook } from './lib/store'
import { Calls } from './pages/Calls'
import { Cards } from './pages/Cards'
import { FrameworkPage } from './pages/FrameworkPage'
import { Frameworks } from './pages/Frameworks'
import { Home } from './pages/Home'
import { MyRoad } from './pages/MyRoad'
import { Login } from './pages/Login'
import { NotePage } from './pages/NotePage'
import { NotesPage } from './pages/NotesPage'
import { PushbackPage } from './pages/Pushback'
import { QuickAdd, type Draft, type Kind, type Saved } from './pages/QuickAdd'
import { Celebration, StreakChip, StreakPage } from './pages/Streak'
import { Button, Menu, Nav, Quiet, Skeleton } from './ui'

const LINKS = [
  { id: 'home' as const, label: 'Overview', icon: LayoutDashboard },
  { id: 'road' as const, label: 'My Road', icon: Signpost },
  { id: 'frameworks' as const, label: 'Frameworks', icon: ListOrdered },
  { id: 'cards' as const, label: 'Cards', icon: WalletCards },
  { id: 'calls' as const, label: 'Calls', icon: Phone },
  { id: 'notes' as const, label: 'Notes', icon: NotebookPen },
]
/** Add opens on the thing the page is about. */
const KIND_FOR: Partial<Record<string, Kind>> = { calls: 'call', cards: 'card', framework: 'framework', frameworks: 'framework' }
const PARENT = { framework: 'frameworks', note: 'notes' } as const

function Page({ add, log, onSaved }: { add: (k: Kind) => void; log: (s?: Studio) => void; onSaved: (s: Saved) => void }) {
  const route = useHashRoute()
  const { status, error, reload, book, side, setSide } = useBook()

  // opening something from the other side turns the switch with it
  useEffect(() => {
    const rows = route.page === 'framework' ? book.frameworks : route.page === 'note' ? book.notes : route.page === 'cards' ? book.cards : []
    const its = (rows as { id: string; side: Side | null }[]).find((r) => r.id === route.id)?.side
    if (its && its !== side) setSide(its)
  }, [hrefFor(route), status])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hrefFor(route)])

  if (status === 'loading')
    return (
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]" role="status" aria-label="Loading">
        <Skeleton className="h-80 !rounded-[var(--radius-card)]" />
        <Skeleton className="h-80 !rounded-[var(--radius-card)]" />
      </div>
    )
  if (status === 'missing') return <Quiet title="One step left">In Supabase, open SQL Editor, paste your setup file and press Run. Then reload this page.</Quiet>
  if (status === 'error')
    return (
      <div className="flex flex-col items-center">
        <Quiet title="Could not load your data">{error}</Quiet>
        <Button onClick={reload}>Try again</Button>
      </div>
    )

  switch (route.page) {
    case 'frameworks':
      return <Frameworks add={add} />
    case 'framework': {
      if (route.id === 'pushback') return <PushbackPage />
      const f = book.frameworks.find((x) => x.id === route.id)
      return f ? <FrameworkPage key={f.id} framework={f} /> : <Quiet title="That framework is not here">It may have been deleted.</Quiet>
    }
    case 'cards':
      return <Cards add={add} />
    case 'calls':
      return <Calls key={side} onSaved={onSaved} />
    case 'road':
      return <MyRoad onSaved={onSaved} />
    case 'notes':
      return <NotesPage areaId={route.id} />
    case 'note':
      return <NotePage key={route.id} id={route.id!} areaId={route.area} />
    case 'streak':
      return <StreakPage add={add} />
    default:
      return <Home add={add} log={log} />
  }
}

/** Cold calls or closing meetings: changes everything below it. */
function SideSwitch() {
  const route = useHashRoute()
  const { side, setSide } = useBook()
  const pick = (s: Side) => {
    setSide(s)
    // what was open may not be on that side
    if (route.page === 'framework' && route.id !== 'pushback') go({ page: 'frameworks' })
    if (route.page === 'note') go({ page: 'notes' })
    if (route.page === 'cards' && route.id) go({ page: 'cards' })
  }
  return (
    <div role="group" aria-label="Cold calls or closing meetings" className="grid grid-cols-2 rounded-full bg-white/[0.06] p-1">
      {SIDES.map((s) => (
        <button key={s.value} type="button" aria-pressed={side === s.value} onClick={() => side !== s.value && pick(s.value)} className={cn('h-8 whitespace-nowrap rounded-full px-5 text-[14px] font-medium transition-colors', side !== s.value ? 'text-text-2 hover:text-text' : s.value === 'cold' ? 'bg-card-1 text-ink' : 'bg-card-2 text-ink')}>
          {s.label}
        </button>
      ))}
    </div>
  )
}

function Shell() {
  const route = useHashRoute()
  const { email, signOut } = useAuth()
  const { status, error, saving, behind } = useBook()
  const { home, everything } = useLog()
  const road = useRoad()
  const [adding, setAdding] = useState<Kind | null>(null)
  const [about, setAbout] = useState<Studio>()
  const [copyError, setCopyError] = useState(false)
  const [saved, setSaved] = useState<Saved | null>(null)
  const kept = useRef<Draft | null>(null)
  const close = useCallback(() => (setAdding(null), setAbout(undefined)), [])
  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(null), 7000)
    return () => window.clearTimeout(t)
  }, [saved])

  return (
    <>
      <div aria-hidden className="backdrop" />
      <Nav
        links={LINKS}
        active={route.page in PARENT ? PARENT[route.page as keyof typeof PARENT] : route.page}
        onNavigate={(page) => go({ page })}
        middle={<SideSwitch />}
        menu={
          <div className="flex items-center gap-2">
            <span role="status" className="text-[12px] text-muted">
              {saving ? 'Saving…' : ''}
            </span>
            {status === 'ready' && <StreakChip />}
            <Button variant="primary" size="sm" disabled={status !== 'ready'} onClick={() => setAdding(KIND_FOR[route.page] ?? 'note')}>
              <Plus aria-hidden size={13} strokeWidth={2} /> Add
            </Button>
            <Menu
              header={email}
              items={[
                { label: 'Download my data', onSelect: () => downloadCopy(everything(), road.everything()).then(() => setCopyError(false), () => setCopyError(true)) },
                { label: 'Sign out', onSelect: signOut },
              ]}
            />
          </div>
        }
      />
      <main className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pb-28 pt-6 max-sm:pt-0">
        {((error && status === 'ready') || copyError) && (
          <p role="alert" className="panel mb-6 !rounded-[14px] px-4 py-3 text-[13px] text-text-2">
            {copyError ? 'The download did not work. Check your connection and try again.' : error}
          </p>
        )}
        {behind && status === 'ready' && (
          <p role="status" className="panel mb-6 !rounded-[14px] px-4 py-3 text-[13px] text-text-2">
            One step left: in Supabase, open SQL Editor, paste the new setup and press Run. Then reload this page. Until then, goals, examples, the fourth level and the split into two pages cannot be saved.
          </p>
        )}
        {!behind && home === 'device' && status === 'ready' && (
          <p role="status" className="panel mb-6 !rounded-[14px] px-4 py-3 text-[13px] text-text-2">
            Your practice and calls are saved on this device only. To keep them in your account, open SQL Editor in Supabase, paste the new setup and press Run.
          </p>
        )}
        <Page add={setAdding} log={(s) => (setAbout(s), setAdding('call'))} onSaved={setSaved} />
      </main>
      {status === 'ready' && <Celebration />}
      <div role="status" className={cn('pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4', route.page === 'road' ? 'bottom-[calc(68px+env(safe-area-inset-bottom))] sm:bottom-6' : 'top-[calc(var(--nav-h)+12px)]')}>
        {saved && (
          <p className="pointer-events-auto flex min-w-0 items-center gap-3 rounded-full border border-line-2 bg-surface-3 py-2.5 pl-4 pr-5 text-[13px] text-text shadow-2xl">
            <Check aria-hidden size={15} className="shrink-0 text-pos" />
            <span className="line-clamp-2 min-w-0">{saved.text}</span>
            {saved.to && (
              <a href={hrefFor(saved.to)} onClick={() => setSaved(null)} className="shrink-0 underline underline-offset-4">
                Open
              </a>
            )}
            {saved.undo && (
              <button type="button" onClick={() => (saved.undo!(), setSaved(null))} className="-my-2 min-h-11 shrink-0 underline underline-offset-4">
                Undo
              </button>
            )}
          </p>
        )}
      </div>
      {adding && <QuickAdd start={adding} about={about} page={route} kept={kept} onClose={close} onSaved={setSaved} />}
    </>
  )
}

/** Nothing renders behind this gate without a signed-in session. */
function Gate() {
  const { session } = useAuth()
  if (session === undefined) return <div className="fixed inset-0 bg-bg" />
  if (!session) return <Login />
  return (
    <BookProvider key={session.user.id}>
      <LogProvider>
        <RoadProvider>
          <Shell />
        </RoadProvider>
      </LogProvider>
    </BookProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
