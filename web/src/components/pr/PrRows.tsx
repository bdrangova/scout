import type { AssignedPr, LocalPrReview, PrReviewState } from '@scout/shared'
import { ExternalLink, EyeOff, GitPullRequest, Users, X } from 'lucide-react'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tag } from '@/components/ui/tag'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatAdditions, formatDeletions } from '@/lib/format'
import { createPendingPr, ignorePr, prSessionRoute, publishPrReviewCommand, removePendingPr, reopenPr } from '@/lib/github'
import { describeApiError } from '@/lib/runs'
import { cn } from '@/lib/utils'

const REVIEW_TONE: Record<PrReviewState, 'ok' | 'err' | 'neutral'> = { approved: 'ok', 'changes-requested': 'err', commented: 'neutral', dismissed: 'neutral' }
const REVIEW_LABEL: Record<PrReviewState, string> = { approved: 'approved', 'changes-requested': 'changes requested', commented: 'commented', dismissed: 'dismissed' }

/** A ghost icon button with a tooltip; `label` is its accessible name. */
function IconAction({ label, tip, disabled, onClick, className, children }: { label: string; tip: string; disabled: boolean; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label} tip={false} disabled={disabled} aria-busy={disabled} onClick={(event) => { event.stopPropagation(); onClick() }} className={className} />}>{children}</TooltipTrigger>
      <TooltipContent side="top">{tip}</TooltipContent>
    </Tooltip>
  )
}

/** A labelled line of chips; nothing when empty. */
function People({ label, children }: { label: string; children: ReactNode[] }) {
  if (children.length === 0) return null
  return (
    <div aria-label={label} className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="shrink-0 text-[11px] font-semibold text-ink-muted">{label}</span>
      {children}
    </div>
  )
}

/** Who is asked to review (people, then teams) and who already reviewed, with their verdict. */
function Reviewers({ pr }: { pr: AssignedPr }) {
  const assigned = [
    ...pr.requested.users.map((login) => <Tag key={login} size="sm" pill mono tone="info">{login}</Tag>),
    ...pr.requested.teams.map((team) => <Tag key={team} size="sm" pill mono tone="info" title={team}><Users aria-hidden />{team.split('/').at(-1)}</Tag>),
  ]
  const reviewed = pr.reviews.map((review) => (
    <Tag key={review.login} size="sm" pill mono tone={REVIEW_TONE[review.state]} title={`${review.login}: ${REVIEW_LABEL[review.state]}`}>{review.login} · {REVIEW_LABEL[review.state]}</Tag>
  ))
  if (assigned.length === 0 && reviewed.length === 0) return null
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
      <People label="Assigned">{assigned}</People>
      <People label="Reviewed">{reviewed}</People>
    </div>
  )
}

/** Runs a row action with a busy flag; a failure is a toast. */
function useRowAction(): { busy: boolean; run: (action: () => Promise<void>, failure: string) => void } {
  const [busy, setBusy] = useState(false)
  function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    action().then(
      () => setBusy(false),
      (err: unknown) => {
        toast.error(failure, { description: describeApiError(err) })
        setBusy(false)
      },
    )
  }
  return { busy, run }
}

/**
 * The row frame: details on the left, the actions (Start review, Ignore) on the right. Clicking anywhere (or Enter on it) runs
 * `onOpen` when there is one; links and buttons inside keep their own clicks.
 */
function RowShell({ label, onOpen, children, actions }: { label: string; onOpen: (() => void) | null; children: ReactNode; actions: ReactNode }) {
  function onKeyDown(event: KeyboardEvent<HTMLLIElement>) {
    if (onOpen && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      onOpen()
    }
  }
  return (
    <li
      role={onOpen ? 'link' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={label}
      onClick={onOpen ?? undefined}
      onKeyDown={onKeyDown}
      className={cn(
        'view-fade flex min-w-0 items-start gap-4 rounded-2xl border-fine border-line bg-surface px-4 py-3',
        onOpen && 'cursor-pointer transition-colors hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-focus',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">{children}</div>
      <TooltipProvider delay={150}>
        <div className="-mr-1.5 flex shrink-0 items-center gap-1.5">{actions}</div>
      </TooltipProvider>
    </li>
  )
}

/** The row's one main action, a raised button; `onStart` is the same as clicking the row. */
function StartReviewButton({ title, disabled, onStart }: { title: string; disabled: boolean; onStart: () => void }) {
  return <Button size="sm" aria-label={`Start review of ${title}`} disabled={disabled} onClick={(event) => { event.stopPropagation(); onStart() }}>Start review</Button>
}

/** Ignore: the PR leaves the Inbox (nothing changes on GitHub); the toast offers Undo. */
function IgnoreAction({ url, title, busy, run, onChanged }: { url: string; title: string; busy: boolean; run: (action: () => Promise<void>, failure: string) => void; onChanged: () => void }) {
  return (
    <IconAction
      label={`Ignore ${title}`}
      tip="Ignore (nothing changes on GitHub)"
      disabled={busy}
      onClick={() =>
        run(async () => {
          await ignorePr(url)
          toast('PR ignored', {
            description: title,
            duration: 10_000,
            action: { label: 'Undo', onClick: () => void reopenPr(url).then(onChanged, (err: unknown) => toast.error("Couldn't undo", { description: describeApiError(err) })) },
          })
          onChanged()
        }, "Couldn't ignore the PR")
      }
    >
      <EyeOff aria-hidden />
    </IconAction>
  )
}

/**
 * One GitHub PR waiting for you: title (to GitHub), author and size, who is assigned and who reviewed (`showReviewers`; off in
 * "Assigned to me"). Start review (or clicking the row) opens the not-started review page, creating it first when there is none:
 * it has the review command, which is copied. Ignore takes it out of the Inbox; `onChanged` reloads the list.
 */
export function AssignedPrRow({ pr, showReviewers, onChanged }: { pr: AssignedPr; showReviewers: boolean; onChanged: () => void }) {
  const navigate = useNavigate()
  const { busy, run } = useRowAction()
  const { session } = pr

  function start() {
    if (session) {
      void navigate(prSessionRoute(session))
      return
    }
    // Copied while the click still counts as a user gesture, so it is ready to paste into Claude.
    void navigator.clipboard?.writeText(publishPrReviewCommand(pr.url)).then(
      () => toast.success('Command copied'),
      () => undefined,
    )
    run(async () => {
      await navigate(prSessionRoute(await createPendingPr(pr.url)))
    }, "Couldn't start the review")
  }

  return (
    <RowShell
      label={`Start a review of ${pr.title}`}
      onOpen={busy ? null : start}
      actions={
        <>
          <StartReviewButton title={pr.title} disabled={busy} onStart={start} />
          <IgnoreAction url={pr.url} title={pr.title} busy={busy} run={run} onChanged={onChanged} />
        </>
      }
    >
      <div className="flex min-w-0 items-center gap-2">
        <a href={pr.url} target="_blank" rel="noreferrer" title={`${pr.repo}#${pr.number} on GitHub`} onClick={(event) => event.stopPropagation()} className="inline-flex min-w-0 items-center gap-1.5 text-sm font-bold underline-offset-4 hover:underline">
          <span className="truncate">{pr.title}</span>
          <ExternalLink aria-hidden className="size-3 shrink-0 text-ink-muted" />
        </a>
        {pr.isDraft && <Tag size="sm" tone="warn" className="shrink-0">Draft</Tag>}
        {session?.state === 'pending' && <Tag size="sm" pill tone="neutral" className="shrink-0">Not started</Tag>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted">
        <span>by {pr.author}</span>
        <span aria-label="Size" className="inline-flex gap-1.5 font-mono"><span className="text-green">{formatAdditions(pr.additions)}</span><span className="text-red">{formatDeletions(pr.deletions)}</span></span>
      </div>
      {showReviewers && <Reviewers pr={pr} />}
    </RowShell>
  )
}

/**
 * A review you set up that no section covers and have not started: a not-started placeholder. The title opens the PR on GitHub in a
 * new tab when it has one; Start review (or the row) opens the placeholder page; Remove deletes the placeholder.
 */
export function LocalPrRow({ row, onChanged }: { row: LocalPrReview; onChanged: () => void }) {
  const navigate = useNavigate()
  const { busy, run } = useRowAction()
  const { session, pr } = row
  const open = () => void navigate(prSessionRoute(session))

  return (
    <RowShell
      label={`Start a review of ${row.title}`}
      onOpen={open}
      actions={
        <>
          <StartReviewButton title={row.title} disabled={busy} onStart={open} />
          {session.state === 'pending' && (
            <IconAction label={`Remove ${row.title}`} tip="Remove this not-started review" disabled={busy} onClick={() => run(() => removePendingPr(session.id, onChanged), "Couldn't remove the review")}><X aria-hidden /></IconAction>
          )}
        </>
      }
    >
      <div className="flex min-w-0 items-center gap-2">
        {pr === null ? (
          <span className="truncate text-sm font-bold" title={row.title}>{row.title}</span>
        ) : (
          <a href={pr.url} target="_blank" rel="noreferrer" title={`${pr.repo}#${pr.number} on GitHub`} onClick={(event) => event.stopPropagation()} className="inline-flex min-w-0 items-center gap-1.5 text-sm font-bold underline-offset-4 hover:underline">
            <span className="truncate">{row.title}</span>
            <ExternalLink aria-hidden className="size-3 shrink-0 text-ink-muted" />
          </a>
        )}
        <Tag size="sm" pill tone="neutral" className="shrink-0">Not started</Tag>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted">
        {pr === null ? (
          <Tag size="sm" pill tone="neutral">Local</Tag>
        ) : (
          <span className="inline-flex items-center gap-1.5"><GitPullRequest aria-hidden className="size-3.5" />{pr.repo} #{pr.number}</span>
        )}
      </div>
    </RowShell>
  )
}
