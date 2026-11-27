import { ScoutMascot } from '@/components/brand/Scout'
import type { CodeReviewDetail } from '@scout/shared'
import { ArrowLeftIcon, CopyIcon, FileTextIcon, ImageIcon, SendIcon, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel'

export interface ReviewCompleteProps {
  sessionId: string
  /** A PR review only copies its comments: the end panel offers "Copy review comments", not Send. */
  copyOnly?: boolean
  /** The section counts, as the header tabs show them; an empty section gets no button. */
  detail: Pick<CodeReviewDetail, 'evidence' | 'spec' | 'extras'>
  /** Leave the end state and return to the changes. */
  onBack: () => void
  /** The current view (cards, list or grid), kept behind the panel, blurred and inert. */
  children: ReactNode
}

const SECTIONS: readonly { to: 'evidence' | 'spec'; label: string; icon: LucideIcon }[] = [
  { to: 'evidence', label: 'Evidence', icon: ImageIcon },
  { to: 'spec', label: 'Spec', icon: FileTextIcon },
]

/**
 * The end of the review: the view stays on screen but blurred and out of reach (inert, hidden
 * from assistive tech), under a centered panel that leads to the other sections, Send first.
 */
export function ReviewComplete({ sessionId, copyOnly = false, detail, onBack, children }: ReviewCompleteProps) {
  const base = `/s/${encodeURIComponent(sessionId)}`
  const sections = SECTIONS.map((section) => ({ ...section, count: detail[section.to].length + (section.to === 'spec' ? detail.extras.length : 0) })).filter((section) => section.count > 0)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-paper" data-review-complete>
      <div inert aria-hidden className="pointer-events-none flex min-h-0 flex-1 scale-[1.02] flex-col blur-[7px] select-none">
        {children}
      </div>
      <div aria-hidden className="absolute inset-0 bg-sunken/55" />
      <section aria-labelledby="review-complete-title" className="absolute inset-0 flex items-center justify-center p-6">
        <Panel className="w-full max-w-[460px]">
          <PanelHeader className="min-h-[52px] justify-center">
            <PanelTitle id="review-complete-title" className="text-lg">
              Review complete
            </PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col items-center gap-5 px-7 pt-[26px] pb-[22px]">
            <ScoutMascot mode="ready" />
            <Notice tone="ok" data-status="ready">
              {copyOnly ? 'Ready to copy' : 'Ready to send'}
            </Notice>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {sections.map(({ to, label, icon: Icon, count }) => (
                <Link key={to} to={`${base}/${to}`} aria-label={`${label} ${count}`} title={label} className={buttonVariants({ variant: 'default' })}>
                  <Icon aria-hidden />
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">{count}</span>
                </Link>
              ))}
              <Link to={`${base}/files?send=1`} className={buttonVariants({ variant: 'primary' })}>
                {copyOnly ? <CopyIcon aria-hidden /> : <SendIcon aria-hidden />}
                {copyOnly ? 'Copy review comments' : 'Send'}
              </Link>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Back to changes" onClick={onBack} className="text-ink-muted shadow-none hover:text-ink">
              <ArrowLeftIcon aria-hidden />
            </Button>
          </PanelBody>
        </Panel>
      </section>
    </div>
  )
}
