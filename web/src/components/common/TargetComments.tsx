import type { CommentTarget } from '@scout/shared'
import { draftKey } from '@/lib/comment-drafts'
import { cn } from '@/lib/utils'
import { useReview } from '@/state/review-context'
import { CommentBox } from './CommentBox'
import { CommentList } from './CommentList'

export interface TargetCommentsProps {
  /** An artifact target (`extra` or `spec`), keyed by the item's path. */
  target: CommentTarget
  /** `Comment on Architecture`. */
  label: string
  /**
   * Given, the box stays hidden until the page's own Comment button or `C` key bumps this token (one entry for the
   * document); absent, a one-line "Leave a comment…" row opens it.
   */
  focusToken?: number
  className?: string
}

/** The comment list plus the box for one extras or spec item; reads and dispatches through `useReview()`. */
export function TargetComments({ target, label, focusToken, className }: TargetCommentsProps) {
  const { dispatch, commentsFor, draftFor, setDraft } = useReview()
  const key = draftKey(target)
  const comments = commentsFor(target)
  return (
    <footer className={cn(className, "empty:hidden")}>
      <CommentList
        comments={comments}
        onEdit={(id, text) => dispatch({ type: 'EDIT_COMMENT', id, body: text })}
        onDelete={(id) => dispatch({ type: 'DELETE_COMMENT', id })}
        onResolve={(id) => dispatch({ type: 'RESOLVE_COMMENT', id })}
        onReopen={(id) => dispatch({ type: 'REOPEN_COMMENT', id })}
      />
      <CommentBox
        label={label}
        pendingReject={false}
        collapsible
        hideWhenFolded={focusToken !== undefined}
        focusToken={focusToken}
        draft={draftFor(key)}
        onDraftChange={(text) => setDraft(key, text)}
        onSubmit={(text) => dispatch({ type: 'ADD_COMMENT', target, body: text })}
        onCancelReject={() => {}}
      />
    </footer>
  )
}
