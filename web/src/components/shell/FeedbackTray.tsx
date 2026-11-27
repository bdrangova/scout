import { useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { Eyebrow } from '@/components/common/Eyebrow'
import { commentSections } from '@/components/submit/open-comments-sections'
import { Tag } from '@/components/ui/tag'
import { useSessionContext } from '@/lib/session-context'
import { useReview } from '@/state/review-context'
import { useShellConfig } from '@/components/layout/shell-config'
import { useAppShell } from './app-shell-context'

/** A session target is written `../files/a.ts` (relative to a page of the session); the dock sits outside the session's routes, so it gets the absolute path. */
function absolute(base: string, to: string): string {
  return to.startsWith('../') ? `${base}/${to.slice(3)}` : base
}

/**
 * The open review comments of the current session, compact and read-only: the open ones only, grouped by file, scenario, spec or evidence
 * item exactly as the Send sheet groups them, each group a link to its place. Editing, resolving and sending stay in the Send sheet.
 */
function FeedbackList() {
  const { sessionId, detail } = useSessionContext()
  const { comments, state } = useReview()
  const { basePath } = useShellConfig()
  const open = useMemo(() => comments.filter((comment) => comment.status === 'open'), [comments])
  const sections = useMemo(() => commentSections(open, state.review, detail), [open, state.review, detail])
  const base = `${basePath}/${encodeURIComponent(sessionId)}`

  if (sections.length === 0) return <p className="m-0 text-[12.5px] font-medium text-ink-muted">No open comments in this session.</p>
  return (
    <div className="flex flex-col gap-3">
      {sections.map((section) => (
        <section key={section.key} aria-label={section.heading} className="flex flex-col gap-1.5">
          <Eyebrow as="h4">{section.heading}</Eyebrow>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {section.groups.map((group) => (
              <li key={group.key} className="flex min-w-0 flex-col gap-1">
                <Link to={absolute(base, group.to)} title={group.label} className="truncate font-mono text-[12.5px] font-semibold text-ink hover:underline">
                  {group.label}
                </Link>
                <ul aria-label={`Open comments on ${group.label}`} className="m-0 flex list-none flex-col gap-1 p-0">
                  {group.comments
                    .filter((comment) => comment.status === 'open')
                    .map((comment) => (
                      <li key={comment.id} className="line-clamp-2 border-l-2 border-line pl-2 text-[12px] leading-snug whitespace-pre-line text-ink-muted">
                        {comment.body}
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Tag size="sm" tone="warn" className="self-start" aria-label={`${open.length} open`}>
        {open.length} open
      </Tag>
    </div>
  )
}

/** Mounted by a session's shell: puts its feedback into the dock's slot (when the dock is open), keeping the session's contexts. */
export function DockFeedback() {
  const target = useAppShell()?.feedbackTarget ?? null
  return target ? createPortal(<FeedbackList />, target) : null
}
