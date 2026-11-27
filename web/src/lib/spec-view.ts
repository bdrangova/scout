import { MODE_PARAM } from './mode'
import { DOC_PARAM } from './spec-docs'

/** The Spec tab's two views: a tile per document, or one document using the whole content area. */
export type SpecView = 'grid' | 'full'

export const SPEC_VIEWS: readonly SpecView[] = ['grid', 'full']

export const SPEC_VIEW_LABELS: Record<SpecView, string> = { grid: 'Grid', full: 'Full' }

/** The params that show `view`, and `doc` as the open document when given (the grid keeps it for the way back); the others are kept. */
export function specViewParams(params: URLSearchParams, view: SpecView, doc?: string): URLSearchParams {
  const next = new URLSearchParams(params)
  if (view === 'grid') next.set(MODE_PARAM, 'grid')
  else next.delete(MODE_PARAM)
  if (doc !== undefined) next.set(DOC_PARAM, doc)
  return next
}
