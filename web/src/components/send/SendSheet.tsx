import { X } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { useExitDelay } from '@/hooks/useExitDelay'
import { SHEET_EXIT_MS } from '@/lib/motion'
import { SendBar } from '@/components/submit/SendBar'
import { Button } from '@/components/ui/button'
import { useShellConfig } from '@/components/layout/shell-config'
import { isTestRunDetail } from '@/lib/detail-kind'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { useReview } from '@/state/review-context'
import { CodeReviewSendBody } from './CodeReviewSendBody'
import { PrReviewSendBody } from './PrReviewSendBody'
import { useSendSheet } from './send-context'
import { SendResizeHandle } from './SendResizeHandle'
import { SessionLinkBase } from './SessionLinkBase'
import { TestRunSendBody } from './TestRunSendBody'
import { useSendWidth } from './useSendWidth'

export const SEND_SHEET_ID = 'send-sheet'

/**
 * The Send sheet: a right-side panel under the bar (480px, dragged by its left edge between 400px and half of the window; full width below 1024px) holding everything a send needs: the decision, the
 * overall feedback, the open comments, the PR description (a test run's sheet has the decision, the feedback and the comments) and the send button with its target. Not modal: the page behind stays visible and
 * scrollable. Esc, the cross or a click anywhere outside it closes it; the comments link to their place and the sheet gives way to it. A PR review's sheet is its copy-only list.
 */
export function SendSheet() {
  const sheet = useSendSheet()
  const { sessionId, detail } = useSessionContext()
  const { saveStatus } = useReview()
  const { basePath } = useShellConfig()
  const ref = useRef<HTMLElement>(null)
  const open = sheet?.open === true
  const setOpen = sheet?.setOpen
  // Closing keeps the sheet on screen, inert, while it slides away.
  const present = useExitDelay(open, SHEET_EXIT_MS)
  const closing = present && !open
  const sendWidth = useSendWidth()

  // A click anywhere else closes the sheet: not on its own Send button (that one toggles it) and not in a menu, dialog or toast above the page.
  useEffect(() => {
    if (!open || !setOpen) return
    function onPointerDown(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest(`[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [role=tooltip], [data-sonner-toaster], [data-slot=send-split]`)) return
      setOpen?.(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, setOpen])

  // Focus moves in while the sheet is open and back to where it came from after.
  useEffect(() => {
    if (!open) return
    const before = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (!open || !setOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      setOpen?.(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  if (!sheet || !present) return null
  const prReview = detail.kind !== 'test-run' && detail.manifest.kind === 'pr-review'
  return (
    <section
      ref={ref}
      id={SEND_SHEET_ID}
      role="dialog"
      aria-modal="false"
      aria-label={prReview ? 'Copy review comments' : 'Send review'}
      tabIndex={-1}
      inert={closing}
      style={{ '--send-w': `${sendWidth.width}px` } as CSSProperties}
      aria-hidden={closing || undefined}
      className={cn('fixed top-(--shell-h) right-0 bottom-0 z-30 flex w-(--send-w) max-w-full flex-col border-l-fine border-line bg-paper shadow-panel outline-none max-lg:w-full', closing ? 'sheet-out-right' : 'sheet-in-right')}
    >
      <SendResizeHandle {...sendWidth} controls={SEND_SHEET_ID} />
      <SessionLinkBase base={`${basePath}/${encodeURIComponent(sessionId)}`}>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b-fine border-line bg-paper-2 px-4">
          <h2 className="m-0 text-[15px] font-bold">{prReview ? 'Copy review comments' : 'Send review'}</h2>
          <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label="Close" shortcut="Esc" onClick={() => sheet.setOpen(false)}>
            <X aria-hidden />
          </Button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 *:shrink-0">{prReview ? <PrReviewSendBody /> : isTestRunDetail(detail) ? <TestRunSendBody send={sheet.send} /> : <CodeReviewSendBody send={sheet.send} />}</div>
        {!prReview && <SendBar send={sheet.send} saveStatus={saveStatus} className="px-4" />}
      </SessionLinkBase>
    </section>
  )
}
