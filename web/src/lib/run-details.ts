import type { ScenarioStatus } from '@scout/shared'
import { SCENARIO_STATUS_LABEL } from './scenario-status'

/** A test run's Run details sheet: `?details=<section>`, plus `item` (a bug, gap or log) and `lines` (`5-9`, a log excerpt) to land on. */
export const DETAILS_PARAM = 'details'
export const ITEM_PARAM = 'item'
export const LINES_PARAM = 'lines'

/** The sheet's sections, in order. A section is listed only when the run has something for it. */
export const DETAILS_SECTIONS = ['summary', 'plan', 'environment', 'data', 'logs', 'bugs', 'documents'] as const
export type DetailsSection = (typeof DETAILS_SECTIONS)[number]

export const DETAILS_LABELS: Record<DetailsSection, string> = {
  summary: 'Summary',
  plan: 'Test plan',
  environment: 'Environment',
  data: 'Data setup',
  logs: 'Logs',
  bugs: 'Bugs & gaps',
  documents: 'Documents',
}

/** The open section, null while the sheet is closed; an unknown value opens the Summary. */
export function detailsSectionOf(params: URLSearchParams): DetailsSection | null {
  const value = params.get(DETAILS_PARAM)
  if (value === null) return null
  return DETAILS_SECTIONS.find((section) => section === value) ?? 'summary'
}

/** The params that open `section` (null closes the sheet) on `item` and `lines`, the others kept. */
export function detailsParams(params: URLSearchParams, section: DetailsSection | null, item?: string, lines?: string): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(ITEM_PARAM)
  next.delete(LINES_PARAM)
  if (section === null) {
    next.delete(DETAILS_PARAM)
    return next
  }
  next.set(DETAILS_PARAM, section)
  if (item !== undefined) next.set(ITEM_PARAM, item)
  if (lines !== undefined) next.set(LINES_PARAM, lines)
  return next
}

/** What the retired pages `/t/:id/<page>` open now: the sheet's section. */
export const RETIRED_PAGE_SECTION: Record<string, DetailsSection> = {
  overview: 'summary',
  gaps: 'bugs',
  'data-setup': 'data',
  logs: 'logs',
}

/** `5-9` → `{ from: 5, to: 9 }`; null for anything else. */
export function parseLines(value: string | null): { from: number; to: number } | null {
  const match = /^(\d+)-(\d+)$/.exec(value ?? '')
  if (!match) return null
  const from = Number(match[1])
  const to = Number(match[2])
  return from >= 1 && to >= from ? { from, to } : null
}

/** The order the result line names the statuses in. */
const RESULT_ORDER: readonly ScenarioStatus[] = ['pass', 'fail', 'gap', 'uncertain', 'blocked', 'planned', 'na']

/** The run's result in plain text, only the statuses present: `2 pass · 2 fail · 1 gap · 1 blocked`. */
export function runResultLine(scenarios: readonly { status: ScenarioStatus }[]): string {
  const parts = RESULT_ORDER.flatMap((status) => {
    const count = scenarios.filter((scenario) => scenario.status === status).length
    return count === 0 ? [] : [`${count} ${SCENARIO_STATUS_LABEL[status].toLowerCase()}`]
  })
  return parts.join(' · ')
}
