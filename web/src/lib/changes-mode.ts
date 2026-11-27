import { MODE_PARAM, parseChangesMode, type ChangesMode } from './mode'

function storageKey(sessionId: string): string {
  return `scout:changes-mode:${sessionId}`
}

/** The view the reader last used on this session's Changes page; null when it was never opened (or the browser refuses storage). */
export function rememberedChangesMode(sessionId: string): ChangesMode | null {
  try {
    const raw = window.localStorage.getItem(storageKey(sessionId))
    return raw === 'diagram' || raw === 'grid' || raw === 'swipe' ? raw : null
  } catch {
    return null
  }
}

export function rememberChangesMode(sessionId: string, mode: ChangesMode): void {
  try {
    window.localStorage.setItem(storageKey(sessionId), mode)
  } catch {
    // No storage: the page just opens on the Diagram next time.
  }
}

/**
 * The view the Changes page is in: an explicit `?mode=` wins, a file in the path (a deep link) is File view, else the view last used in
 * this session, else the Diagram.
 */
export function changesModeOf(params: URLSearchParams, filePath: string, sessionId: string): ChangesMode {
  const explicit = params.get(MODE_PARAM)
  if (explicit !== null) return parseChangesMode(explicit, 'swipe')
  if (filePath !== '') return 'swipe'
  return rememberedChangesMode(sessionId) ?? 'diagram'
}
