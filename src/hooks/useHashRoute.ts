import { useEffect, useState } from 'react'

export const ROUTES = ['dashboard', 'log', 'quests', 'terminal', 'portfolio', 'finances', 'settings', 'kit'] as const
export type Route = (typeof ROUTES)[number]

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '') as Route
  return ROUTES.includes(h) ? h : 'dashboard'
}

/** Tiny hash router: `#/quests` etc. Keeps the page on refresh without a router dependency. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(parse)

  useEffect(() => {
    const onHash = () => setRoute(parse())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (to: Route) => {
    if (to !== route) window.location.hash = `/${to}`
  }

  return [route, navigate] as const
}
