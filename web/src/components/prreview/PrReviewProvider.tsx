import type { ReactNode } from 'react'
import type { CodeReviewDetail } from '@scout/shared'
import { FindingRevisions } from './FindingRevisions'
import { PrReviewContext } from './pr-review-context'

export function PrReviewProvider({ detail, children }: { detail: CodeReviewDetail; children: ReactNode }) {
  const pr = detail.manifest.kind === 'pr-review'
  return (
    <PrReviewContext.Provider value={pr ? detail : null}>
      {/* Claude's revised suggestions go in as they arrive, whichever page is open. */}
      {pr && <FindingRevisions />}
      {children}
    </PrReviewContext.Provider>
  )
}
