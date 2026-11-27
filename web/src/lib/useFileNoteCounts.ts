import { liveEntries } from '@scout/shared'
import { useMemo } from 'react'
import { useJournalState } from '@/state/journal-context'

/** The live (not superseded) agent notes per file path; files without any are absent. */
export function useFileNoteCounts(): ReadonlyMap<string, number> {
  const { journal } = useJournalState()
  return useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of liveEntries(journal)) if (entry.file !== null) counts.set(entry.file, (counts.get(entry.file) ?? 0) + 1)
    return counts
  }, [journal])
}
