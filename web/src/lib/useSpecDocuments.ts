import { useMemo } from 'react'
import { useJournalState } from '@/state/journal-context'
import { useCodeReviewDetail } from './detail-kind'
import { specDocuments, type SpecDocument } from './spec-docs'

/** The Spec tab's documents of the open code review, in order, with the agent's notes once the journal has loaded. */
export function useSpecDocuments(): SpecDocument[] {
  const detail = useCodeReviewDetail()
  const { journal } = useJournalState()
  return useMemo(() => specDocuments(detail.spec, detail.extras, journal), [detail.spec, detail.extras, journal])
}
