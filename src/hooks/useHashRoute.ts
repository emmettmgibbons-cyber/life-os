import { useEffect, useState } from 'react'

const PAGES = ['home', 'learn', 'frameworks', 'framework', 'cards', 'calls', 'road', 'notes', 'note', 'books', 'book', 'streak'] as const
/** `id` is the framework or note; on the notes page it is the area, on Calls, Cards and My Road which view. `area` files a new note, or opens a script to change it. */
export type Route = { page: (typeof PAGES)[number]; id?: string; area?: string }

function parse(): Route {
  const [page, id, area] = window.location.hash.replace(/^#\/?/, '').split('/')
  const known = PAGES.find((p) => p === page)
  if (!known || ((known === 'framework' || known === 'note' || known === 'book') && !id)) return { page: 'home' }
  return { page: known, id: id || undefined, area: area || undefined }
}

export const hrefFor = (r: Route) => `#/${[r.page, r.id, r.area].filter(Boolean).join('/')}`
export const go = (r: Route) => {
  window.location.hash = hrefFor(r)
}

/** Tiny hash router: `#/framework/<id>` etc. Keeps the page on refresh and works with the back button. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const onHash = () => setRoute(parse())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}
