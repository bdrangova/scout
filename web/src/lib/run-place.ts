import { createContext, useContext, useMemo } from 'react'
import { useParams } from 'react-router'
import { evidenceRunRoute, testRunRoute } from './paths'
import { useSessionContext } from './session-context'

/** `?scenario=` of a test run shown inside a development session's Evidence tab. */
export const SCENARIO_PARAM = 'scenario'
/** `?run=` of the Evidence tab: the test run shown there. */
export const RUN_PARAM = 'run'

/** Where a test run's Review page lives: its own page (`/t/:id/review/:scenario`), or inside a development session's Evidence tab. */
export interface RunPlace {
  /** The scenario in the address; empty when there is none. */
  scenarioId: string
  /** The Review page on a scenario (none: the run's first), keeping `search` (with its `?`) apart from the scenario. */
  to: (scenarioId: string | undefined, search: string) => { pathname: string; search: string }
  /** The same as a link target (no other parameters). */
  link: (scenarioId?: string) => string
  /** A target written for the Send sheet (`../review/<scenario>`, `../gaps?item=`, `../logs?item=`) moved into this place; null leaves it alone. */
  resolve?: (target: string) => string | null
}

export const RunPlaceContext = createContext<RunPlace | null>(null)

/** The place of the open test run's Review page: the context's when a surface embeds the run, else its own routes. */
export function useRunPlace(): RunPlace {
  const embedded = useContext(RunPlaceContext)
  const { sessionId } = useSessionContext()
  const { scenarioId = '' } = useParams()
  const own = useMemo<RunPlace>(
    () => ({
      scenarioId,
      to: (id, search) => ({ pathname: testRunRoute(sessionId, 'review', id), search }),
      link: (id) => testRunRoute(sessionId, 'review', id),
    }),
    [sessionId, scenarioId],
  )
  return embedded ?? own
}

/** The place of a test run inside the Evidence tab of development session `workspaceId`. */
export function embeddedRunPlace(workspaceId: string, runId: string, scenarioId: string): RunPlace {
  const pathname = evidenceRunRoute(workspaceId, runId).split('?')[0] ?? ''
  const link = (id?: string, extra?: Record<string, string>) => {
    const params = new URLSearchParams({ [RUN_PARAM]: runId })
    if (id !== undefined) params.set(SCENARIO_PARAM, id)
    for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value)
    return `${pathname}?${params.toString()}`
  }
  return {
    scenarioId,
    to: (id, search) => {
      const params = new URLSearchParams(search)
      params.set(RUN_PARAM, runId)
      if (id === undefined) params.delete(SCENARIO_PARAM)
      else params.set(SCENARIO_PARAM, id)
      return { pathname, search: `?${params.toString()}` }
    },
    link: (id) => link(id),
    resolve: (target) => {
      const [route = '', query = ''] = target.split('?')
      const item = new URLSearchParams(query).get('item')
      if (route === '../review') return link()
      if (route.startsWith('../review/')) return link(decodeURIComponent(route.slice('../review/'.length)))
      if (route === '../gaps') return link(undefined, { details: 'bugs', ...(item === null ? {} : { item }) })
      if (route === '../logs') return link(undefined, { details: 'logs', ...(item === null ? {} : { item }) })
      return null
    },
  }
}
