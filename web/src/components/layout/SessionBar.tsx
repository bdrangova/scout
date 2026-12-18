import { useState } from 'react'
import { SendButton } from '@/components/send/SendButton'
import { SkillsHelp } from '@/components/common/SkillsHelp'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AgentToggle } from '@/components/shell/AgentToggle'
import { AgentPresence } from './AgentPresence'
import { ScoutMenu } from '@/components/shell/ScoutMenu'
import { RunDetailsButton } from '@/components/testrun/details/RunDetailsButton'
import { RunResultLine } from './RunResultLine'
import { useBlueprintPreload } from '@/lib/blueprint'
import { useHotkeys } from '@/lib/useHotkeys'
import { useSessionContext } from '@/lib/session-context'
import { cn } from '@/lib/utils'
import { useReview } from '@/state/review-context'
import { HEADER_INK_VARS } from './AppHeader'
import { BackButton } from './BackButton'
import { BarMenu } from './BarMenu'
import { BarProgress } from './BarProgress'
import { ModeToggle } from './ModeToggle'
import { SectionTabs, type SubmitState } from './SectionTabs'
import { TITLE_TABS_CLASS } from './segment'
import { SessionTitle } from './SessionTitle'
import { useShellConfig } from './shell-config'
import { SidebarToggle } from './SidebarToggle'
import { WorkspaceLink } from './WorkspaceLink'
import { useCurrentSection } from './useCurrentSection'
import { useSessionSummary } from './useSessionSummary'

function submitState({ status }: Pick<ReturnType<typeof useSessionSummary>, 'status'>): SubmitState {
  return status === 'ready' ? 'ready' : null
}

/**
 * The 52px bar on top of every session page, left to right: the Scout menu (the mark: Work and Inbox with their latest lists, the utilities; `W`), a back arrow (to Work, or to the Inbox from a PR review), the rail's toggle (below 1024px only; from 1024px the rail's edge handle does it),
 * ONE title-and-tabs control (the session's title, a button for its details with the status, then the section tabs with their counts; a test run has the title alone and its result line beside it), and on the right the save state,
 * the mode switch (PR Findings and Summary), the review's one short progress count (its thin line runs along the bar's bottom edge), the Send split button (Send or Copy, with the "More actions" caret:
 * Mark as done or the review status, Archive, Delete) and the Agent dock button at the far right. Its height is `--shell-h` (index.css).
 */
export function SessionBar() {
  const [skillsOpen, setSkillsOpen] = useState(false)
  // The `help` hotkey toggles the skills help.
  useHotkeys({ help: () => setSkillsOpen((open) => !open) })
  const { detail } = useSessionContext()
  const { kind } = useShellConfig()
  const { saveStatus } = useReview()
  const summary = useSessionSummary()
  const section = useCurrentSection()
  const testRun = kind === 'test-run'
  // The Diagram's data loads with the session: its first visit shows no skeleton.
  useBlueprintPreload(detail.manifest.id, !testRun)
  // A PR review's Evidence page has its own swipe and grid; its Summary tab stacks its cards or shows tiles.
  const onPrEvidence = kind === 'pr-review' && section === 'evidence'
  const onSummary = kind === 'pr-review' && section === 'summary'
  const saveText = saveStatus === 'saving' ? 'Saving…' : saveStatus === 'error' ? 'Not saved' : ''

  return (
    <TooltipProvider delay={150}>
      <header
        data-slot="session-bar"
        className={cn(
          '@container sticky top-0 z-20 flex h-(--shell-h) items-center gap-3 border-b-fine border-line bg-hdr px-5 text-hdr-ink max-lg:gap-2.5 max-lg:px-3.5 max-[520px]:gap-1.5! max-[520px]:px-2.5!',
          HEADER_INK_VARS,
        )}
      >
        <ScoutMenu />
        <BackButton />
        <SidebarToggle />
        <div data-slot="title-tabs" className={TITLE_TABS_CLASS}>
          <SessionTitle />
          {!testRun && <SectionTabs detail={detail} submit={{ openComments: summary.openComments, state: submitState(summary) }} />}
        </div>
        {testRun && (
          <>
            <RunResultLine />
            <WorkspaceLink />
          </>
        )}
        <div className="ml-auto flex items-center gap-3 max-lg:gap-2.5 max-[520px]:gap-1.5!">
          <span className="sr-only" aria-live="polite">
            {saveText}
          </span>
          {saveText && (
            <span aria-hidden className="text-xs font-semibold whitespace-nowrap max-[520px]:hidden">
              {saveText}
            </span>
          )}
          {onPrEvidence && <ModeToggle scope="findings" fullMode="swipe" />}
          {onSummary && <ModeToggle scope="summary" fullMode="scroll" />}
          {/* A PR review's other pages keep the switch's room (unseen), so the title and tabs do not give way and come back as the reader moves between its tabs. */}
          {kind === 'pr-review' && !onPrEvidence && !onSummary && (
            <div aria-hidden inert className="invisible">
              <ModeToggle scope="findings" fullMode="swipe" />
            </div>
          )}
          <BarProgress />
          {testRun && <RunDetailsButton />}
          <div data-slot="send-split" className="flex shrink-0 [&>*+*]:-ml-[1.5px] [&>*:first-child:not(:last-child)]:rounded-r-none [&>*:last-child:not(:first-child)]:rounded-l-none">
            <SendButton />
            <BarMenu />
          </div>
          {kind !== 'pr-review' && <AgentPresence />}
          <AgentToggle />
        </div>
      </header>
      <SkillsHelp open={skillsOpen} onOpenChange={setSkillsOpen} />
    </TooltipProvider>
  )
}
