import { useEffect, useState } from 'react'

/** Minimal client-side routing: "/" is the home page, "/create" the editor. */
export type Route = 'home' | 'create'

const routeOf = (path: string): Route => (path.replace(/\/+$/, '') === '/create' ? 'create' : 'home')

export function navigate(to: string) {
  if (location.pathname === to) return
  history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => routeOf(location.pathname))
  useEffect(() => {
    const on = () => setRoute(routeOf(location.pathname))
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, [])
  return route
}
