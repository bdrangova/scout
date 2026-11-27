import { MessageSquare } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export interface CommentBoxProps {
  /** `Comment on useTrial.ts` or `Why reject useTrial.ts?` while a reject is pending. */
  label: string
  /** The reject verdict waits for this comment: the submit reads "Comment & Reject". */
  pendingReject: boolean
  onSubmit: (body: string) => void
  onCancelReject: () => void
  /** Offered as a Cancel button and on Escape (a line comment box that closes without saving). */
  onCancel?: () => void
  /** Bump to move focus into the textarea (the `C` hotkey, the Comment button). */
  focusToken?: number
  /**
   * Start as a one-line "Leave a comment…" row that opens on click, on a `focusToken` bump or on a
   * pending reject, and folds back after a submit or an Escape on an empty draft.
   */
  collapsible?: boolean
  /**
   * With `collapsible`: show nothing while folded (the card has its own Comment button and `C` key
   * to open the box) instead of the one-line row.
   */
  hideWhenFolded?: boolean
  /** Shown above the box while it is open (e.g. a comment-kind picker). */
  above?: ReactNode
  placeholder?: string
  /** Controlled draft, so the card can send it along with an approve or reject. */
  draft?: string
  onDraftChange?: (draft: string) => void
  className?: string
}

export function CommentBox({
  label,
  pendingReject,
  onSubmit,
  onCancelReject,
  onCancel,
  focusToken = 0,
  collapsible = false,
  hideWhenFolded = false,
  above,
  placeholder = 'Leave a comment…',
  draft: controlledDraft,
  onDraftChange,
  className,
}: CommentBoxProps) {
  const [localDraft, setLocalDraft] = useState('')
  const draft = controlledDraft ?? localDraft
  const setDraft = onDraftChange ?? setLocalDraft
  const [expanded, setExpanded] = useState(!collapsible || pendingReject || draft !== '')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const body = draft.trim()

  // A focus request or a pending reject opens the box; the focus effects below run once the
  // textarea exists.
  const [seen, setSeen] = useState({ focusToken, pendingReject })
  if (seen.focusToken !== focusToken || seen.pendingReject !== pendingReject) {
    setSeen({ focusToken, pendingReject })
    if (seen.focusToken !== focusToken || pendingReject) setExpanded(true)
  }

  useEffect(() => {
    if (pendingReject && expanded) textareaRef.current?.focus()
  }, [pendingReject, expanded])

  useEffect(() => {
    if (focusToken > 0 && expanded) textareaRef.current?.focus()
  }, [focusToken, expanded])

  useEffect(() => {
    if (collapsible && expanded) textareaRef.current?.focus()
  }, [collapsible, expanded])

  function submit() {
    if (body === '') return
    onSubmit(body)
    setDraft('')
    if (collapsible && !pendingReject) setExpanded(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      submit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (pendingReject) {
        onCancelReject()
      } else if (onCancel) {
        onCancel()
      } else if (collapsible && body === '') {
        setExpanded(false)
      }
      event.currentTarget.blur()
    }
  }

  if (!expanded) {
    if (hideWhenFolded) return null
    return (
      <button
        type="button"
        aria-label={label}
        data-slot="comment-compose"
        onClick={() => setExpanded(true)}
        className={cn(
          'flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border-fine border-dashed border-line bg-paper pr-2.5 pl-3.5 text-left text-sm font-medium text-ink-muted transition-colors',
          'hover:border-solid hover:bg-paper-2 hover:text-ink',
          className,
        )}
      >
        <MessageSquare aria-hidden className="size-4 shrink-0" />
        <span className="flex-1 truncate">{placeholder}</span>
        <Kbd>C</Kbd>
      </button>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)} data-slot="comment-box">
      {above}
      <label htmlFor={id} className={cn('text-[13px] font-bold', pendingReject ? 'text-red' : 'text-ink')}>
        {label}
      </label>
      <Textarea
        id={id}
        ref={textareaRef}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={2}
        className={cn('min-h-14 resize-none text-[13px] leading-relaxed', pendingReject && 'border-red')}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink-muted">
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>↵</Kbd>
          </KbdGroup>{' '}
          to add{pendingReject || onCancel ? ' · Esc to cancel' : ''}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {(pendingReject || onCancel) && (
            <Button size="sm" onClick={pendingReject ? onCancelReject : onCancel}>
              Cancel
            </Button>
          )}
          <Button size="sm" variant={pendingReject ? 'reject' : 'default'} disabled={body === ''} onClick={submit}>
            {pendingReject ? 'Comment & Reject' : 'Comment'}
          </Button>
        </div>
      </div>
    </div>
  )
}
