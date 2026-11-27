import type { ReactNode } from 'react'
import { SessionLinkBaseContext } from './session-link'

/**
 * Says the links below sit in a panel over any page of the session (`base` is `/s/:id`): their targets are written relative to a page of the
 * session (`../files/a.ts`), which only holds when the panel is itself that page's neighbour (the Submit page of a test run).
 */
export function SessionLinkBase({ base, children }: { base: string; children: ReactNode }) {
  return <SessionLinkBaseContext.Provider value={base}>{children}</SessionLinkBaseContext.Provider>
}
