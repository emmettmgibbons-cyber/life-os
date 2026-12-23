import { LayoutDashboard, ListOrdered, NotebookPen, Plus, WalletCards } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { go, hrefFor, useHashRoute } from './hooks/useHashRoute'
import { AuthProvider, useAuth } from './lib/auth'
import { downloadCopy } from './lib/download'
import { BookProvider, useBook } from './lib/store'
import { Cards } from './pages/Cards'
import { FrameworkPage } from './pages/FrameworkPage'
import { Frameworks } from './pages/Frameworks'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { NotePage } from './pages/NotePage'
import { NotesPage } from './pages/NotesPage'
import { QuickAdd, type Kind } from './pages/QuickAdd'
import { Celebration, StreakChip, StreakPage } from './pages/Streak'
import { Button, Menu, Nav, Quiet, Skeleton } from './ui'

const LINKS = [
  { id: 'home' as const, label: 'Dashboard', icon: LayoutDashboard },
  { id: 'frameworks' as const, label: 'Frameworks', icon: ListOrdered },
  { id: 'cards' as const, label: 'Cards', icon: WalletCards },
  { id: 'notes' as const, label: 'Notes', icon: NotebookPen },
]
const PARENT = { framework: 'frameworks', note: 'notes' } as const

function Page({ add }: { add: (k: Kind) => void }) {
  const route = useHashRoute()
  const { status, error, reload, book } = useBook()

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
      const f = book.frameworks.find((x) => x.id === route.id)
      return f ? <FrameworkPage key={f.id} framework={f} /> : <Quiet title="That framework is not here">It may have been deleted.</Quiet>
    }
    case 'cards':
      return <Cards add={add} />
    case 'notes':
      return <NotesPage areaId={route.id} />
    case 'note':
      return <NotePage key={route.id} id={route.id!} areaId={route.area} />
    case 'streak':
      return <StreakPage add={add} />
    default:
      return <Home add={add} />
  }
}

function Shell() {
  const route = useHashRoute()
  const { email, signOut } = useAuth()
  const { status, error, saving } = useBook()
  const [adding, setAdding] = useState<Kind | null>(null)
  const [copyError, setCopyError] = useState(false)
  const close = useCallback(() => setAdding(null), [])

  return (
    <>
      <div aria-hidden className="backdrop" />
      <Nav
        links={LINKS}
        active={route.page in PARENT ? PARENT[route.page as keyof typeof PARENT] : route.page}
        onNavigate={(page) => go({ page })}
        menu={
          <div className="flex items-center gap-2">
            <span role="status" className="text-[12px] text-muted">
              {saving ? 'Saving…' : ''}
            </span>
            {status === 'ready' && <StreakChip />}
            <Button variant="primary" size="sm" disabled={status !== 'ready'} onClick={() => setAdding('note')}>
              <Plus aria-hidden size={13} strokeWidth={2} /> Add
            </Button>
            <Menu
              header={email}
              items={[
                { label: 'Download my data', onSelect: () => downloadCopy().then(() => setCopyError(false), () => setCopyError(true)) },
                { label: 'Sign out', onSelect: signOut },
              ]}
            />
          </div>
        }
      />
      <main className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pb-28 pt-[calc(var(--nav-h)+32px)]">
        {((error && status === 'ready') || copyError) && (
          <p role="alert" className="panel mb-6 !rounded-[14px] px-4 py-3 text-[13px] text-text-2">
            {copyError ? 'The download did not work. Check your connection and try again.' : error}
          </p>
        )}
        <Page add={setAdding} />
      </main>
      {status === 'ready' && <Celebration />}
      {adding && <QuickAdd start={adding} onClose={close} />}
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
      <Shell />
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
