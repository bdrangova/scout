import { ChevronLeft, PackageX } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import type { WorktreeDetail } from '@scout/shared'
import { CopyButton } from '@/components/common/CopyButton'
import { Eyebrow } from '@/components/common/Eyebrow'
import { RefreshButton } from '@/components/common/RefreshButton'
import { BranchPair, BranchRef } from '@/components/common/BranchRef'
import { TicketStrip } from '@/components/session/TicketStrip'
import { LiveSessionCard } from '@/components/sessions/SessionCards'
import { ErrorState, ListNote, LoadingState } from '@/components/sessions/SessionListStates'
import { SessionsBar } from '@/components/sessions/SessionsBar'
import { Button, buttonVariants } from '@/components/ui/button'
import { NotFoundState } from '@/components/common/NotFoundState'
import { DisposeDialog } from '@/components/worktrees/DisposeDialog'
import { StartMenu } from '@/components/worktrees/StartMenu'
import { WorktreeStats } from '@/components/worktrees/WorktreeStats'
import { useWorktree } from '@/hooks/useWorktrees'
import { ApiRequestError } from '@/lib/api'
import { archiveErrorMessage, archiveSession, unarchiveSession } from '@/lib/archive'
import { AppLink } from '@/components/worktrees/AppLink'
import { workItemTabTitle, useDocumentTitle } from '@/lib/document-title'
import { otherKindRoute, WORK_ROUTE } from '@/lib/paths'
import { isLiveSummary, type LiveSummary } from '@/lib/session-status'
import { useHotkeys } from '@/lib/useHotkeys'
import { cn } from '@/lib/utils'

function Heading({ worktree, onDispose }: { worktree: WorktreeDetail; onDispose: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 min-w-0 text-[26px] leading-[1.1] font-bold tracking-[-.01em] break-words">{worktree.name}</h1>
        {worktree.ticket && <TicketStrip tickets={[{ key: worktree.ticket, url: null }]} />}
        <div className="ml-auto flex items-center gap-2.5">
          <StartMenu folder={worktree.name} />
          <Button variant={worktree.pr?.state === 'merged' ? 'primary' : 'reject'} size="sm" onClick={onDispose} title="Archive its sessions, remove the worktree, delete the local branch when the PR is merged"><PackageX aria-hidden />Dispose</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {worktree.baseRef ? <BranchPair baseRef={worktree.baseRef} branch={worktree.branch} /> : <BranchRef name={worktree.branch} />}
        <WorktreeStats worktree={worktree} />
      </div>
      <div className="flex min-w-0 items-center gap-1 text-xs text-ink-muted">
        <code title={worktree.path} className="min-w-0 truncate font-mono">{worktree.path}</code>
        <CopyButton value={worktree.path} label="path" />
      </div>
      {worktree.appUrl && <AppLink url={worktree.appUrl} className="-ml-1 self-start" />}
    </div>
  )
}

/** `/w/:id`: one work item (a worktree): the Start menu for a new session in it, and its live sessions. */
export function WorktreeDetailPage() {
  const { id } = useParams()
  const { worktree, busy, error, reload } = useWorktree(id)
  const navigate = useNavigate()
  const [disposing, setDisposing] = useState(false)
  useDocumentTitle(worktree ? workItemTabTitle(worktree.name) : null)
  useHotkeys({ toggleKind: () => navigate(otherKindRoute('work')) })

  async function archive(session: LiveSummary) {
    try {
      await archiveSession(session.id)
      reload()
      toast('Session archived', {
        description: session.title,
        duration: 10_000,
        action: {
          label: 'Undo',
          onClick: () => {
            void unarchiveSession(session.id).then(reload, (reason: unknown) => toast.error("Couldn't restore the session", { description: archiveErrorMessage(reason) }))
          },
        },
      })
    } catch (err) {
      toast.error("Couldn't archive the session", { description: archiveErrorMessage(err) })
    }
  }

  const sessions = (worktree?.linkedSessions ?? []).filter(isLiveSummary)

  return (
    <div data-page="worktree-detail" className="flex min-h-screen flex-col">
      <SessionsBar />

      <main className="flex flex-1 flex-col px-6 pt-7 pb-14">
        <div className="mx-auto flex w-full max-w-[1300px] flex-col gap-6">
          <Link to={WORK_ROUTE} className={cn(buttonVariants({ size: 'sm' }), 'self-start')}>
            <ChevronLeft aria-hidden />
            Work
          </Link>

          {error instanceof ApiRequestError && error.status === 404 && !worktree ? (
            <NotFoundState title="This work item isn't here any more" backTo={WORK_ROUTE} backLabel="Work" />
          ) : error && !worktree ? (
            <ErrorState message={`Couldn't load the work item: ${error.message}`} onRetry={reload} />
          ) : !worktree ? (
            <LoadingState label="Loading work item…" />
          ) : (
            <>
              <Heading worktree={worktree} onDispose={() => setDisposing(true)} />

              <section aria-label="Sessions" className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Eyebrow as="h2">Sessions</Eyebrow>
                  <div className="ml-auto flex items-center gap-3">
                    <RefreshButton busy={busy} label="Refresh work item" onClick={reload} />
                  </div>
                </div>
                <ul aria-label="Linked sessions" className="m-0 flex list-none flex-col gap-3.5 p-0">
                  {sessions.map((item) => <LiveSessionCard key={item.id} session={item} layout="list" showKind onArchive={archive} appUrl={worktree.appUrl} />)}
                  {sessions.length === 0 && <ListNote>No sessions for this work item yet.</ListNote>}
                </ul>
              </section>

              {disposing && <DisposeDialog worktree={worktree} onClose={() => setDisposing(false)} onDisposed={() => navigate(WORK_ROUTE)} />}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
