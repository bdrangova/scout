import type { SessionDetail } from '@scout/shared'
import { Bug, Database, FileText, Files, Image, LayoutDashboard, ListChecks, ScrollText, Send, Check, type LucideIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { isTestRunDetail } from '@/lib/detail-kind'
import { sessionNotes } from '@/lib/spec-docs'
import { useJournalState } from '@/state/journal-context'
import { useLinkedRuns } from '@/state/linked-runs-context'
import { PrTab } from './PrTab'
import { SEGMENT_CLASS } from './segment'
import { useShellConfig, visibleSectionsOf, type ShellConfig } from './shell-config'
import { useCurrentSection } from './useCurrentSection'
import { SegmentedIndicator } from '@/components/ui/segmented'
import { useSlidingIndicator } from '@/lib/useSlidingIndicator'
import { cn } from '@/lib/utils'

interface SectionTab {
  to: string
  label: string
  icon: LucideIcon
  /** Shown when > 0 (Files and Review always show their count). */
  count?: number
  /** Submit only (a test run's tab): the review is ready to send. */
  state?: SubmitState
}

/** Submit's own signal: green with a check when ready. */
export type SubmitState = 'ready' | null

export interface SubmitTab {
  /** The open comments, the number Submit sends. */
  openComments: number
  state: SubmitState
}

const SECTION_ICONS: Record<string, LucideIcon> = {
  spec: FileText,
  evidence: Image,
  files: Files,
  submit: Send,
  overview: LayoutDashboard,
  review: ListChecks,
  gaps: Bug,
  'data-setup': Database,
  logs: ScrollText,
}

/** Sections whose tab shows its count even at zero. */
const ALWAYS_COUNTED: ReadonlySet<string> = new Set(['files', 'review'])

/** Tabs in the kind's section order (also the number-hotkey order), only the visible ones; the PR link is not one of them. */
function sectionTabs(config: ShellConfig, detail: SessionDetail, submit: SubmitTab, notes: number, runs: number): SectionTab[] {
  return visibleSectionsOf(config, detail).map((section) => ({
    to: section,
    label: config.sectionLabel(section),
    icon: SECTION_ICONS[section] ?? FileText,
    count:
      section === 'submit'
        ? submit.openComments
        : section === 'spec'
          ? (config.sectionCount?.(section, detail) ?? 0) + notes
          : section === 'evidence' && config.kind === 'code-review'
            ? (config.sectionCount?.(section, detail) ?? 0) + runs
            : config.sectionCount?.(section, detail),
    state: section === 'submit' ? submit.state : undefined,
  }))
}

const STATE_CLASS = { ready: 'bg-st-ready text-paper hover:bg-st-ready' } as const
const STATE_ICON = { ready: Check } as const
const STATE_WORDS = { ready: 'ready' } as const

/** `Spec 4`, `Submit, ready, 2 open comments`: what a tab says to assistive technology. */
function tabName(tab: SectionTab, counted: boolean): string {
  if (tab.to !== 'submit') return counted ? `${tab.label} ${tab.count}` : tab.label
  const parts = [tab.label]
  if (tab.state) parts.push(STATE_WORDS[tab.state])
  if (counted) parts.push(`${tab.count} open ${tab.count === 1 ? 'comment' : 'comments'}`)
  return parts.join(', ')
}

function showsCount(tab: SectionTab): tab is SectionTab & { count: number } {
  return tab.count !== undefined && (ALWAYS_COUNTED.has(tab.to) || tab.count > 0)
}

/**
 * The section tabs, the segments that follow the title in the bar's one title-and-tabs control (purely visual; every tab is a plain link): icon, full label and count on every tab, the open one inked.
 * From a 960px bar (the viewport is 1000px or more) every tab shows its word; narrower, the inactive tabs fall back to icon and count (the open one keeps its word). Each link is named `Label count` for assistive technology.
 * A test run's Submit counts the open comments and, while another page is open, turns green with a check when the review is ready (a code or PR review sends from the bar's Send button).
 */
export function SectionTabs({ detail, submit }: { detail: SessionDetail; submit: SubmitTab }) {
  const location = useLocation()
  const config = useShellConfig()
  const onFiles = useCurrentSection() === 'files'
  // The agent's notes about the session are one more document of Spec, once the journal has loaded.
  const { journal } = useJournalState()
  // The development session's Evidence tab counts its captures and the test runs of its work.
  const { runs } = useLinkedRuns()
  const tabs = sectionTabs(config, detail, submit, sessionNotes(journal).length > 0 ? 1 : 0, runs?.length ?? 0)
  const { container, indicator } = useSlidingIndicator<HTMLElement>('[aria-current="page"]')
  return (
    <nav ref={container} aria-label="Sections" className="relative flex items-stretch">
      <SegmentedIndicator indicatorRef={indicator} className="rounded-none bg-hdr-ink" />
      {tabs.map((tab) => {
        const counted = showsCount(tab)
        const to = tab.to === 'files' && onFiles ? { pathname: tab.to, search: location.search } : tab.to
        return (
          <NavLink key={tab.to} to={to} aria-label={tabName(tab, counted)} title={tab.label} className={({ isActive }) => cn(SEGMENT_CLASS, isActive ? 'z-[1] text-hdr-chip hover:bg-transparent' : tab.state && STATE_CLASS[tab.state])}>
            {({ isActive }) => {
              const signal = isActive ? null : tab.state
              const Icon = signal ? STATE_ICON[signal] : tab.icon
              return (
                <>
                  <Icon aria-hidden className={signal ? 'stroke-[3]' : undefined} />
                  <span className={cn(isActive ? 'max-[520px]:sr-only' : config.kind === 'test-run' ? '@max-[1536px]:sr-only' : '@max-[960px]:sr-only')}>{tab.label}</span>
                  {/* No room is kept for an absent count: every tab is as wide as what it shows. */}
                  {counted && <span className={cn('text-[11.5px] font-semibold tabular-nums max-md:hidden', isActive || signal ? 'opacity-85' : 'text-ink-muted')}>{tab.count}</span>}
                </>
              )
            }}
          </NavLink>
        )
      })}
      {!isTestRunDetail(detail) && detail.pr && <PrTab pr={detail.pr} />}
    </nav>
  )
}
