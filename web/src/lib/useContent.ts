import { apiGet } from './api'
import { useKeptAsync } from './hooks'
import { artifactPath } from './paths'

export interface ContentState {
  content: string | null
  loading: boolean
  error: Error | null
  reload: () => void
}

/** Text of an extras or spec file (`GET /api/sessions/:id/<extras|spec>/*path`). */
export function useContent(sessionId: string, kind: 'extras' | 'spec', path: string): ContentState {
  // Kept: stepping back to a document (or flipping Grid and Full) shows its text at once while the fresh copy loads.
  const state = useKeptAsync(`content:${sessionId}:${kind}:${path}`, () => apiGet<string>(artifactPath(sessionId, kind, path)))
  return { content: state.data, loading: state.loading, error: state.error, reload: state.reload }
}
