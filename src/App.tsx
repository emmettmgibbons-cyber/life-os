import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { go, hrefFor, useHashRoute } from './hooks/useHashRoute'
import { AuthProvider, useAuth } from './lib/auth'
import { downloadCopy } from './lib/download'
import { NotesProvider, useNotes } from './lib/notes'
import { FrameworkPage } from './pages/FrameworkPage'
import { Frameworks } from './pages/Frameworks'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { QuickAdd } from './pages/QuickAdd'
import { Topic } from './pages/Topic'
import { Button, Menu, Nav, Quiet, Skeleton } from './ui'

const LINKS = [
  { id: 'notes', label: 'Notes' },
  { id: 'frameworks', label: 'Frameworks' },
] as const

function Page() {
  const route = useHashRoute()
  const { status, error, reload, funnel } = useNotes()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [hrefFor(route)])

  if (status === 'loading')
    return (
      <div className="flex flex-col gap-4" role="status" aria-label="Loading your notes">
        <Skeleton className="h-12 !rounded-[14px]" />
        <Skeleton className="h-40 !rounded-[var(--radius-card)]" />
        <Skeleton className="h-40 !rounded-[var(--radius-card)]" />
      </div>
    )
  if (status === 'missing') return <Quiet title="One step left">In Supabase, open SQL Editor, paste the file supabase/schema.sql from this project, press Run, then reload.</Quiet>
  if (status === 'error')
    return (
      <div className="flex flex-col items-center">
        <Quiet title="Could not load your notes">{error}</Quiet>
        <Button onClick={reload}>Try again</Button>
      </div>
    )

  if (route.page === 'topic') {
    const skill = funnel.skills.find((s) => s.id === route.id)
    return skill ? <Topic key={skill.id} skill={skill} /> : <Quiet title="That note is not here">It may have been deleted.</Quiet>
  }
  if (route.page === 'framework') {
    const framework = funnel.frameworks.find((f) => f.id === route.id)
    return framework ? <FrameworkPage key={framework.id} framework={framework} /> : <Quiet title="That framework is not here">It may have been deleted.</Quiet>
  }
  return route.page === 'frameworks' ? <Frameworks /> : <Home />
}

function Shell() {
  const route = useHashRoute()
  const { email, signOut } = useAuth()
  const { status, error, saving } = useNotes()
  const [adding, setAdding] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const active = route.page === 'topic' ? 'notes' : route.page === 'framework' ? 'frameworks' : route.page

  return (
    <>
      <div aria-hidden className="backdrop" />
      <Nav
        links={[...LINKS]}
        active={active}
        onNavigate={(id) => go({ page: id })}
        menu={
          <div className="flex items-center gap-2">
            <span role="status" className="text-[12px] text-muted max-sm:sr-only">
              {saving ? 'Saving…' : ''}
            </span>
            <Button variant="primary" size="sm" disabled={status !== 'ready'} onClick={() => setAdding(true)}>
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
      <main className="mx-auto max-w-[calc(var(--page-max)+2*var(--page-x))] px-[var(--page-x)] pb-24 pt-[calc(var(--nav-h)+32px)]">
        {((error && status === 'ready') || copyError) && (
          <p role="alert" className="panel mb-6 !rounded-[14px] px-4 py-3 text-[13px] text-text-2">
            {copyError ? 'The download did not work. Check your connection and try again.' : error}
          </p>
        )}
        <Page />
      </main>
      {adding && <QuickAdd topicId={route.page === 'topic' ? route.id : undefined} onClose={() => setAdding(false)} />}
    </>
  )
}

/** Nothing renders behind this gate without a signed-in session. */
function Gate() {
  const { session } = useAuth()
  if (session === undefined) return <div className="fixed inset-0 bg-bg" />
  if (!session) return <Login />
  return (
    <NotesProvider key={session.user.id}>
      <Shell />
    </NotesProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
