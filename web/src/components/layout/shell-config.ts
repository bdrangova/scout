import type { SessionDetail } from '@scout/shared'
import { createContext, useContext } from 'react'
import { isTestRunDetail } from '@/lib/detail-kind'
import { basePathOf, type SessionKind } from '@/lib/paths'

/**
 * What differs between a code review and a test run in the shared session shell (bar tabs, rail,
 * hotkeys, live updates): the route prefix, the sections and how they are named and counted.
 */
export interface ShellConfig {
  kind: SessionKind
  basePath: '/s' | '/t'
  /** Every section of the kind, in tab order (the `1-n` hotkey order, among the visible ones). */
  sections: readonly string[]
  sectionLabel: (section: string) => string
  /** The count the tab shows; undefined shows none (Files always shows its count, the others when > 0). */
  sectionCount?: (section: string, detail: SessionDetail) => number | undefined
  /** Sections with a tab for this session (optional pages of a test run are absent when the index does not list them). Defaults to `sections`. */
  visibleSections?: (detail: SessionDetail) => readonly string[]
  hotkeys: {
    /** `S` / `G` switch between swipe and grid: the Changes page of a code or PR review (a test run's Review page binds its own keys). */
    modes: boolean
  }
}

const CODE_REVIEW_LABELS: Record<string, string> = { spec: 'Spec', files: 'Changes', evidence: 'Evidence' }

/**
 * The tabs of a development session. Extras and the journal are documents of Spec (`/s/:id/extras` and `/journal` redirect there), Blueprint is a view of Changes
 * (`/s/:id/blueprint` redirects), Submit is the Send sheet (`/s/:id/submit` redirects): none has a tab.
 */
const CODE_REVIEW_SECTIONS = ['spec', 'files', 'evidence'] as const

export const CODE_REVIEW_SHELL: ShellConfig = {
  kind: 'code-review',
  basePath: basePathOf('code-review'),
  sections: CODE_REVIEW_SECTIONS,
  sectionLabel: (section) => CODE_REVIEW_LABELS[section] ?? section,
  sectionCount: (section, detail) => {
    if (isTestRunDetail(detail)) return undefined
    switch (section) {
      case 'spec':
        // Every document: the tickets and spec sources and the extras (the agent's session notes add one once the journal has loaded: see `SectionTabs`).
        return detail.spec.length + detail.extras.length
      case 'evidence':
        return detail.evidence.length
      case 'files':
        return detail.tree.files.length
      default:
        return undefined
    }
  },
  hotkeys: { modes: true },
}

/** A test run is one page, Review (`/t/:id/review`); what its other pages held is the Run details sheet and the Send sheet. No tabs. */
const TEST_RUN_SECTIONS = ['review'] as const

export const TEST_RUN_SHELL: ShellConfig = {
  kind: 'test-run',
  basePath: basePathOf('test-run'),
  sections: TEST_RUN_SECTIONS,
  sectionLabel: () => 'Review',
  // The Review page binds its own `G` (Grid) and `F` (Full) and its card keys.
  hotkeys: { modes: false },
}

/** Summary (what the PR is), Changes (the diagram, grid and files of the diff), Findings (each finding's reproduction and what was said about it); Send is a sheet. */
const PR_REVIEW_SECTIONS = ['summary', 'files', 'evidence'] as const

/** A PR review has a summary once its review skill wrote the overview; the Summary tab is absent (and never a landing page) before that. */
export function hasPrSummary(detail: SessionDetail): boolean {
  return !isTestRunDetail(detail) && detail.prReview?.overview !== undefined
}

export const PR_REVIEW_SHELL: ShellConfig = {
  ...CODE_REVIEW_SHELL,
  kind: 'pr-review',
  sections: PR_REVIEW_SECTIONS,
  visibleSections: (detail) => (hasPrSummary(detail) ? PR_REVIEW_SECTIONS : PR_REVIEW_SECTIONS.filter((section) => section !== 'summary')),
  sectionLabel: (section) => (section === 'summary' ? 'Summary' : section === 'evidence' ? 'Findings' : CODE_REVIEW_SHELL.sectionLabel(section)),
  sectionCount: (section, detail) => {
    if (section !== 'evidence') return CODE_REVIEW_SHELL.sectionCount?.(section, detail)
    return isTestRunDetail(detail) ? undefined : (detail.prReview?.findings.length ?? 0)
  },
}

export const SHELL_CONFIGS: Record<SessionKind, ShellConfig> = { 'code-review': CODE_REVIEW_SHELL, 'test-run': TEST_RUN_SHELL, 'pr-review': PR_REVIEW_SHELL }

/** Code review unless a `ShellConfigProvider` says otherwise (so widgets render standalone in tests). */
export const ShellConfigContext = createContext<ShellConfig>(CODE_REVIEW_SHELL)

export function useShellConfig(): ShellConfig {
  return useContext(ShellConfigContext)
}

/** The sections with a tab for this session, in order. */
export function visibleSectionsOf(config: ShellConfig, detail: SessionDetail): readonly string[] {
  return config.visibleSections ? config.visibleSections(detail) : config.sections
}
