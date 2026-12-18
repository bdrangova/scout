import type { DisposePlan } from '@scout/shared'
import { Check, ClipboardCopy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Notice } from '@/components/ui/notice'
import { fetchDisposePlan, runDispose } from '@/hooks/useWorktrees'
import { ApiRequestError } from '@/lib/api'
import { pluralize } from '@/lib/format'

function errorText(err: unknown): string {
  if (err instanceof ApiRequestError) {
    const message = (err.body as { error?: unknown } | null)?.error
    if (typeof message === 'string' && message !== '') return message
  }
  return err instanceof Error ? err.message : String(err)
}

function CopyInstructions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (timer.current !== null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy the instructions")
    }
  }
  return (
    <Button variant="primary" onClick={() => void copy()}>
      {copied ? <Check aria-hidden /> : <ClipboardCopy aria-hidden />}
      {copied ? 'Copied' : 'Copy instructions for Claude'}
    </Button>
  )
}

interface DisposeDialogProps {
  worktree: { id: string; name: string }
  onClose: () => void
  /** The worktree is gone. */
  onDisposed: () => void
}

/**
 * Dispose a piece of work in one go: archive its sessions, remove the worktree folder, and delete the local branch when its PR is
 * merged (never the GitHub branch). It first shows what will go. When something would be lost (uncommitted or unpushed work) it
 * can't run; it then offers a ready prompt that has Claude sort it out and finish with `scout dispose`.
 */
export function DisposeDialog({ worktree, onClose, onDisposed }: DisposeDialogProps) {
  const [plan, setPlan] = useState<DisposePlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    let live = true
    fetchDisposePlan(worktree.id).then(
      (next) => live && setPlan(next),
      (err: unknown) => live && setError(errorText(err)),
    )
    return () => {
      live = false
    }
  }, [worktree.id])

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      const result = await runDispose(worktree.id)
      toast.success('Work disposed', { description: `${worktree.name}${result.branchDeleted ? ' · local branch deleted' : ''}` })
      onDisposed()
    } catch (err) {
      setError(errorText(err))
      setPending(false)
      // Something changed since the plan was read (a new edit, a new commit): show the plan again.
      fetchDisposePlan(worktree.id).then(setPlan, () => undefined)
    }
  }

  const blocked = plan !== null && plan.blockers.length > 0
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()} disablePointerDismissal>
      <DialogContent role="alertdialog" initialFocus={cancelRef} showCloseButton={false} className="grid-cols-[minmax(0,1fr)] wrap-anywhere sm:max-w-md">
        <DialogHeader className="pr-0">
          <DialogTitle>{blocked ? "Can't dispose yet" : 'Dispose this work?'}</DialogTitle>
          <DialogDescription>
            {plan === null ? 'Checking what would go…' : blocked ? 'Something here would be lost. Claude can sort it out and finish the job.' : 'This cleans up everything Scout and git keep for it on this computer.'}
          </DialogDescription>
        </DialogHeader>

        {plan !== null && (
          <ul aria-label="What dispose does" className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm">
            <li>{plan.sessions.length === 0 ? 'No sessions to archive.' : `Archive ${pluralize(plan.sessions.length, 'session')}${plan.merged ? ' as Done' : ''}.`}</li>
            <li>
              Remove the worktree folder <code className="font-mono text-xs">{plan.path}</code>.
            </li>
            <li>
              {plan.branch === null ? 'No branch to keep or delete.' : plan.deleteBranch ? <>Delete the local branch <code className="font-mono text-xs">{plan.branch}</code> (its PR is merged).</> : <>Keep the branch <code className="font-mono text-xs">{plan.branch}</code>{plan.pr ? ` (PR ${plan.pr.state})` : ''}.</>}
            </li>
            <li className="text-ink-muted">The branch on GitHub is never touched.</li>
          </ul>
        )}

        {blocked && (
          <Notice tone="warn">
            <ul aria-label="Blockers" className="m-0 flex list-none flex-col gap-0.5 p-0">
              {plan.blockers.map((blocker) => <li key={blocker.kind}>{blocker.message}</li>)}
            </ul>
          </Notice>
        )}
        {error !== null && <Notice tone="err">{error}</Notice>}

        <DialogFooter>
          <DialogClose ref={cancelRef} disabled={pending} render={<Button />}>{blocked ? 'Close' : 'Cancel'}</DialogClose>
          {blocked ? (
            <CopyInstructions text={plan.instructions} />
          ) : (
            <Button variant="reject" disabled={plan === null || pending} aria-busy={pending} onClick={() => void confirm()}>
              {pending ? 'Disposing…' : 'Dispose'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
