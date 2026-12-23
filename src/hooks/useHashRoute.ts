import { useEffect, useState } from 'react'

export type Route = { page: 'notes' } | { page: 'frameworks' } | { page: 'topic' | 'framework'; id: string }

function parse(): Route {
  const [page, id] = window.location.hash.replace(/^#\/?/, '').split('/')
  if ((page === 'topic' || page === 'framework') && id) return { page, id }
  return page === 'frameworks' ? { page } : { page: 'notes' }
}

export const hrefFor = (r: Route) => `#/${r.page}${'id' in r ? `/${r.id}` : ''}`
export const go = (r: Route) => {
  window.location.hash = hrefFor(r)
}

/** Tiny hash router: `#/topic/<id>` etc. Keeps the page on refresh and works with the back button. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const onHash = () => setRoute(parse())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}
