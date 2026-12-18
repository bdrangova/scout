import { anchorLabel, hashPrBody, type PostPrReviewRequest, type PostPrReviewResult, type PrPostPlan, type PrPostPlanItem, type PrReviewEvent, type ReviewResponse } from '@scout/shared'
import { Check, ExternalLink, Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { useCurrentPrReport } from '@/components/prreview/pr-review-context'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Notice } from '@/components/ui/notice'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel'
import { Segmented, SegmentedItem } from '@/components/ui/segmented'
import { Tag } from '@/components/ui/tag'
import { Textarea } from '@/components/ui/textarea'
import { ApiRequestError, apiGet, apiPost } from '@/lib/api'
import { pluralize } from '@/lib/format'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'

const EVENTS: { value: PrReviewEvent; label: string }[] = [
  { value: 'approve', label: 'Approve' },
  { value: 'comment', label: 'Comment' },
  { value: 'request-changes', label: 'Request changes' },
]

function errorText(err: unknown): string {
  if (err instanceof ApiRequestError) {
    const message = (err.body as { error?: unknown } | null)?.error
    if (typeof message === 'string' && message !== '') return message
  }
  return err instanceof Error ? err.message : String(err)
}

/** Where an item lands, in words. */
function placementText(item: PrPostPlanItem, reply: boolean): string {
  if (reply && item.thread) return `Reply in @${item.thread.author}'s thread`
  if (item.placement === 'summary') return 'In the review summary'
  if (item.placement === 'file') return `File comment on ${item.path}${item.anchor ? ` (${anchorLabel(item.anchor)} is outside the diff)` : ''}`
  return `${item.path} · ${item.anchor ? anchorLabel(item.anchor) : ''}`
}

/**
 * Post the review to GitHub: a verdict and a summary here, then a dialog that lists exactly what will post, one tick per comment.
 * It is one GitHub review with the inline comments; lines outside the diff go as file comments, and a point an existing human thread
 * already raises can go as a reply there. Anything posted before with the same text is shown as posted and never sent again.
 */
export function PrPostPanel({ plan, onPosted }: { plan: PrPostPlan; onPosted: () => void }) {
  const [event, setEvent] = useState<PrReviewEvent>('comment')
  const [summary, setSummary] = useState('')
  const [open, setOpen] = useState(false)
  const own = plan.ownPr === true
  const chosen = own ? 'comment' : event
  const waiting = plan.items.filter((i) => i.posted === null).length
  const last = plan.reviews.at(-1) ?? null
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Post to GitHub</PanelTitle>
        {last?.url && (
          <a className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-muted underline underline-offset-2" href={last.url} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden className="size-3.5" />
            Last posted review
          </a>
        )}
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <Segmented aria-label="Verdict">
          {EVENTS.map((e) => (
            <SegmentedItem key={e.value} pressed={chosen === e.value} disabled={own && e.value !== 'comment'} onClick={() => setEvent(e.value)}>
              {e.label}
            </SegmentedItem>
          ))}
        </Segmented>
        {own && <p className="m-0 text-xs text-ink-muted">This is your own PR: GitHub only lets you comment on it.</p>}
        <Textarea aria-label="Review summary" placeholder="Summary for the PR author (optional for Approve and Comment)" value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} />
        <p className="m-0 text-xs text-ink-muted">
          {plan.items.length === 0 ? 'No comments yet: approve a suggestion or add feedback in Review. You can still post a verdict and summary.' : waiting === 0 ? 'Every comment here is already posted.' : `${pluralize(waiting, 'comment')} ready. You pick which ones in the next step.`}
        </p>
        <Button variant="primary" className="self-start" onClick={() => setOpen(true)} disabled={chosen === 'request-changes' && summary.trim() === ''}>
          <Send aria-hidden />
          Post to GitHub…
        </Button>
        {open && <PostDialog plan={plan} event={chosen} summary={summary} onClose={() => setOpen(false)} onPosted={() => { setOpen(false); setSummary(''); onPosted() }} />}
      </PanelBody>
    </Panel>
  )
}

function PostDialog({ plan, event, summary, onClose, onPosted }: { plan: PrPostPlan; event: PrReviewEvent; summary: string; onClose: () => void; onPosted: () => void }) {
  const { sessionId } = useSessionContext()
  const { detail, report } = useCurrentPrReport()
  const { flushSave } = useReview()
  const fresh = plan.items.filter((i) => i.posted === null)
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(fresh.map((i) => i.key)))
  const [reply, setReply] = useState<Set<string>>(() => new Set(fresh.filter((i) => i.thread !== null).map((i) => i.key)))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PostPrReviewResult | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  const toggle = (set: Set<string>, key: string) => { const next = new Set(set); if (next.has(key)) next.delete(key); else next.add(key); return next }
  const label = EVENTS.find((e) => e.value === event)!.label

  async function post() {
    if (!report || !detail) return
    setPending(true)
    setError(null)
    try {
      if (!(await flushSave())) throw new Error('Your review has unsaved changes. Try again.')
      const saved = await apiGet<ReviewResponse>(`/sessions/${encodeURIComponent(sessionId)}/review`)
      const request: PostPrReviewRequest = {
        event, summary, items: fresh.filter((i) => ticked.has(i.key)).map((i) => i.key), replyInThread: [...reply].filter((k) => ticked.has(k)),
        reportRevision: hashPrBody(JSON.stringify(report)), treeFingerprint: detail.tree.fingerprint, reviewUpdatedAt: saved.review.updatedAt,
      }
      const done = await apiPost<PostPrReviewResult>(`/sessions/${encodeURIComponent(sessionId)}/pr-review/post`, request)
      if (done.failed.length > 0) {
        setResult(done)
      } else {
        toast.success(`${label} posted to PR #${plan.pr.number}`, { description: `${pluralize(done.posted.length, 'comment')}${done.movedToFile.length > 0 ? ` · ${done.movedToFile.length} as file comments` : ''}` })
        onPosted()
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !pending && (result ? onPosted() : onClose())} disablePointerDismissal>
      <DialogContent initialFocus={cancelRef} className="grid-cols-[minmax(0,1fr)] wrap-anywhere sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{result ? 'Posted, with problems' : `${label} PR #${plan.pr.number}?`}</DialogTitle>
          <DialogDescription>{result ? 'The review is on GitHub; these did not post. Try again later.' : `This posts to ${plan.pr.repository} on GitHub as you. Only ticked comments post.`}</DialogDescription>
        </DialogHeader>
        {result ? (
          <ul aria-label="Not posted" className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm">
            {result.failed.map((f) => <li key={f.key}>{plan.items.find((i) => i.key === f.key)?.title ?? f.key}: {f.reason}</li>)}
          </ul>
        ) : (
          <ul aria-label="What will post" className="m-0 flex max-h-[50vh] list-none flex-col gap-2 overflow-y-auto p-0">
            {summary.trim() !== '' && <li className="rounded-lg border-fine border-line p-2.5 text-sm"><strong className="text-xs text-ink-muted">Summary</strong><p className="m-0 whitespace-pre-wrap">{summary}</p></li>}
            {plan.items.map((item) => (
              <li key={item.key} aria-label={`Post item ${item.title}`} className="flex gap-2.5 rounded-lg border-fine border-line p-2.5 text-sm">
                {item.posted ? (
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-green" />
                ) : (
                  <input type="checkbox" className="mt-1 shrink-0" aria-label={`Post ${item.title}`} checked={ticked.has(item.key)} onChange={() => setTicked((s) => toggle(s, item.key))} />
                )}
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.severity && <Tag size="sm" tone={item.severity === 'critical' || item.severity === 'high' ? 'err' : item.severity === 'medium' ? 'warn' : 'info'}>{item.severity}</Tag>}
                    {item.posted && <Tag size="sm" tone="ok">posted</Tag>}
                    {item.editedSincePost && <Tag size="sm" tone="warn">edited since posted</Tag>}
                    <span className="font-mono text-xs text-ink-muted">{placementText(item, reply.has(item.key))}</span>
                  </div>
                  <p className="m-0 line-clamp-4 whitespace-pre-wrap">{item.body}</p>
                  {item.thread && !item.posted && (
                    <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <input type="checkbox" checked={reply.has(item.key)} onChange={() => setReply((s) => toggle(s, item.key))} />
                      Already raised by @{item.thread.author}: reply in that thread instead of a new comment
                    </label>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {error !== null && <Notice tone="err">{error}</Notice>}
        <DialogFooter>
          <DialogClose ref={cancelRef} disabled={pending} render={<Button />}>{result ? 'Close' : 'Cancel'}</DialogClose>
          {!result && (
            <Button variant="primary" disabled={pending || !report || !detail} aria-busy={pending} onClick={() => void post()}>
              {pending ? 'Posting…' : `Post ${label.toLowerCase()} with ${pluralize(fresh.filter((i) => ticked.has(i.key)).length, 'comment')}`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
