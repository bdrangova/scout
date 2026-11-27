import { FileText, MessageSquare } from 'lucide-react'
import { useReducer } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { PageToolbar } from '@/components/common/PageToolbar'
import { ViewFade } from '@/components/common/ViewFade'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceNav } from '@/components/evidence/EvidenceNav'
import { DocumentGrid } from '@/components/spec/DocumentGrid'
import { DocumentRail } from '@/components/spec/DocumentRail'
import { DocumentView } from '@/components/spec/DocumentView'
import { SpecViewSwitch } from '@/components/spec/SpecViewSwitch'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { searchString } from '@/lib/scope'
import { useSessionContext } from '@/lib/session-context'
import { DOC_PARAM, documentTarget } from '@/lib/spec-docs'
import { specViewParams, type SpecView } from '@/lib/spec-view'
import { rememberView, viewOf } from '@/lib/view-memory'
import { useHotkeys } from '@/lib/useHotkeys'
import { useSpecDocuments } from '@/lib/useSpecDocuments'

/**
 * The Spec tab: every document of the session in one list (the tickets, the spec sources, the files of `extras/`, the agent's
 * notes about the session). Full (the default) shows one document using the whole content area, the list in the rail and
 * ←/→ stepping through it; Grid is a tile per document. `?doc=` names the open document, `?mode=grid` the grid.
 */
export function SpecPage() {
  const { sessionId } = useSessionContext()
  const docs = useSpecDocuments()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const [commentToken, bumpComment] = useReducer((count: number) => count + 1, 0)
  const view = viewOf(searchParams, 'spec', sessionId, searchParams.has(DOC_PARAM))
  const index = Math.max(0, docs.findIndex((doc) => doc.key === searchParams.get(DOC_PARAM)))
  const current = docs[index]

  function show(next: SpecView, doc?: string) {
    rememberView('spec', sessionId, next)
    navigate({ pathname, search: searchString(specViewParams(searchParams, next, doc)) }, { replace: true })
  }
  const open = (key: string) => show('full', key)
  const step = (delta: number) => {
    const next = docs[index + delta]
    if (next) show('full', next.key)
  }
  const commentable = current !== undefined && documentTarget(current) !== null

  useHotkeys({
    toggleGrid: () => show(view === 'grid' ? 'full' : 'grid'),
    toggleFile: () => show('full'),
    ...(view === 'full' ? { prev: () => step(-1), next: () => step(1), ...(commentable ? { comment: bumpComment } : {}) } : {}),
  })

  if (current === undefined) {
    return (
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 py-6">
        <EmptyState
          icon={FileText}
          title="No documents"
          description={
            <>
              Nothing in the session's <code className="font-mono">spec/</code> or <code className="font-mono">extras/</code> folder. A Jira ticket, a plan, an exported artifact or an architecture note would show here.
            </>
          }
        />
      </main>
    )
  }

  return (
    <main className="flex h-[calc(100dvh-var(--shell-h))] min-w-0 flex-col" data-view={view}>
      <DocumentRail docs={docs} currentKey={view === 'full' ? current.key : null} onSelect={open} />
      <PageToolbar aria-label="Spec" data-slot="spec-toolbar">
        <SpecViewSwitch view={view} onChange={(next) => show(next)} />
        {view === 'full' && (
          <>
            <EvidenceNav index={index} total={docs.length} onGo={step} />
            {commentable && (
              <Button size="sm" className="ml-auto" title="Comment" shortcut="C" onClick={bumpComment}>
                <MessageSquare aria-hidden />
                Comment
                <Kbd>C</Kbd>
              </Button>
            )}
          </>
        )}
      </PageToolbar>
      <ViewFade view={view} className="scroll-stable min-h-0 flex-1 overflow-y-auto">
        {view === 'grid' ? (
          <div className="mx-auto w-full max-w-[1400px] px-4 py-4 md:px-6">
            <DocumentGrid docs={docs} onOpen={open} />
          </div>
        ) : (
          <div key={current.key} className="mx-auto w-full max-w-[1600px] px-4 py-4 md:px-6">
            <DocumentView doc={current} sessionId={sessionId} commentFocusToken={commentToken} />
          </div>
        )}
      </ViewFade>
    </main>
  )
}
