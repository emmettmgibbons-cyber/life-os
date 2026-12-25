import { useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './lib/auth'
import { isBook } from './lib/books'
import { Leftovers } from './lib/leftovers'
import { LogProvider } from './lib/log'
import { BookProvider, useBook } from './lib/store'
import { BookPage, Books } from './pages/Books'
import { Calls } from './pages/Calls'
import { Cards } from './pages/Cards'
import { Login } from './pages/Login'

const PAGES = [
  ['cards', 'Cards'],
  ['calls', 'Calls'],
  ['books', 'Books'],
] as const

function useHash() {
  const read = () => window.location.hash.replace(/^#\/?/, '')
  const [hash, setHash] = useState(read)
  useEffect(() => {
    const on = () => (setHash(read()), window.scrollTo(0, 0))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

function Shell() {
  const hash = useHash()
  const { status, error, reload, note_areas } = useBook()
  const [name, id] = hash.split('/')
  const book = name === 'book' ? note_areas.find((a) => a.id === id && isBook(a)) : undefined
  // old links open the cards
  const page = name === 'book' || name === 'books' ? 'books' : name === 'calls' ? 'calls' : 'cards'
  return (
    <>
      <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col gap-3.5 px-5 pb-[calc(84px+env(safe-area-inset-bottom))] pt-6">
        {error && status === 'ready' && (
          <p role="alert" className="text-center text-[15px]">
            {error}
          </p>
        )}
        {status === 'loading' ? (
          <p role="status" className="sr-only">
            Loading
          </p>
        ) : page === 'calls' ? (
          <Calls />
        ) : status === 'error' ? (
          <div className="grid flex-1 content-center gap-4 text-center text-[17px]">
            <p>Could not load. Check your connection.</p>
            <button type="button" onClick={() => reload()} className="h-[54px] rounded-full border border-line-2">
              Try again
            </button>
          </div>
        ) : page === 'cards' ? (
          <Cards />
        ) : book ? (
          <BookPage key={book.id} area={book} />
        ) : (
          <Books key={hash} />
        )}
      </main>
      <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-[520px] grid-cols-3">
          {PAGES.map(([p, label]) => (
            <a key={p} href={`#/${p}`} aria-current={p === page ? 'page' : undefined} className="grid h-16 place-items-center text-[16px] text-text-2 aria-[current]:font-semibold aria-[current]:text-white">
              {label}
            </a>
          ))}
        </div>
      </nav>
    </>
  )
}

/** Nothing renders behind this gate without a signed-in session. */
function Gate() {
  const { session } = useAuth()
  if (session === undefined) return null
  if (!session) return <Login />
  return (
    <BookProvider key={session.user.id}>
      <LogProvider>
        <Shell />
        <Leftovers uid={session.user.id} />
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
