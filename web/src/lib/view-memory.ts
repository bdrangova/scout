import { MODE_PARAM } from './mode'
import type { SpecView } from './spec-view'

/** The pages with a Grid | Full switch (the Changes page keeps its own three-way memory in `changes-mode.ts`). */
export type ViewScope = 'spec' | 'evidence' | 'review' | 'findings' | 'summary'

function storageKey(scope: ViewScope, sessionId: string): string {
  return `scout:view:${scope}:${sessionId}`
}

/** The view the reader last used on this page of this session; null when there is none (or the browser refuses storage). */
function rememberedView(scope: ViewScope, sessionId: string): SpecView | null {
  try {
    const raw = window.localStorage.getItem(storageKey(scope, sessionId))
    return raw === 'grid' || raw === 'full' ? raw : null
  } catch {
    return null
  }
}

/** Written on every view change, from the switch, the key or a grid tile, like the Changes page. */
export function rememberView(scope: ViewScope, sessionId: string, view: SpecView): void {
  try {
    window.localStorage.setItem(storageKey(scope, sessionId), view)
  } catch {
    // No storage: the page just opens on Full next time.
  }
}

/**
 * The view a Grid | Full page is in: an explicit `?mode=` wins (`grid`; anything else, the retired `scroll` and `swipe` included, is Full),
 * else Full for a deep link (a link to one document), else the view last used on this page in this session, else Full.
 */
export function viewOf(params: URLSearchParams, scope: ViewScope, sessionId: string, deepLinked = false): SpecView {
  const explicit = params.get(MODE_PARAM)
  if (explicit !== null) return explicit === 'grid' ? 'grid' : 'full'
  if (deepLinked) return 'full'
  return rememberedView(scope, sessionId) ?? 'full'
}
