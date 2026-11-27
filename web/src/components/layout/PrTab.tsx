import type { PrSummary } from '@scout/shared'
import { ExternalLink, GitMerge, GitPullRequest, GitPullRequestClosed, GitPullRequestDraft, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { safePrUrl } from './pr-url'
import { SEGMENT_CLASS } from './segment'

const STATE: Record<PrSummary['state'], { icon: LucideIcon; word: string }> = {
  open: { icon: GitPullRequest, word: 'open' },
  draft: { icon: GitPullRequestDraft, word: 'draft' },
  merged: { icon: GitMerge, word: 'merged' },
  closed: { icon: GitPullRequestClosed, word: 'closed' },
}

/**
 * The last segment: an external link to the session's pull request, not a route. Same segment as the
 * section tabs; the state is its icon alone (the word is in the accessible name and the tooltip), and
 * below 1024px it is icon and number. Renders nothing unless `pr.url` is a github.com pull URL.
 */
export function PrTab({ pr }: { pr: PrSummary }) {
  const href = safePrUrl(pr.url)
  if (!href) return null
  const { icon: Icon, word } = STATE[pr.state]
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Pull request #${pr.number}, ${word}, opens on GitHub`}
      title={`${pr.title} (#${pr.number}, ${word})`}
      data-pr-state={pr.state}
      className={cn(SEGMENT_CLASS, 'max-[520px]:hidden')}
    >
      <Icon aria-hidden />
      <span className="tabular-nums">PR #{pr.number}</span>
      <ExternalLink aria-hidden className="size-3! text-ink-muted max-lg:hidden" />
    </a>
  )
}
