import { createContext, useContext } from 'react'
import { RunPlaceContext } from '@/lib/run-place'

export const SessionLinkBaseContext = createContext<string | null>(null)

export interface ResolvedLink {
  to: string
  relative?: 'path'
}

/** How to link to a session target written as `../section/…` (or `.`): relative to the page, or absolute inside a `SessionLinkBase`. */
export function useSessionLink(): (to: string) => ResolvedLink {
  const base = useContext(SessionLinkBaseContext)
  const place = useContext(RunPlaceContext)
  return (to) => {
    // A test run shown inside another session's page: its targets stay there.
    const moved = place?.resolve?.(to)
    if (moved) return { to: moved }
    if (base !== null && to.startsWith('../')) return { to: `${base}/${to.slice(3)}` }
    return { to, relative: 'path' }
  }
}
