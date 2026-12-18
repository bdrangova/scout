import { anchorKey, anchorLabel, type CommentWithStatus, type LineAnchor } from '@scout/shared'
import { useState } from 'react'
import { Eyebrow } from '@/components/common/Eyebrow'
import { CommentBox } from '@/components/common/CommentBox'
import { ReplyChip } from '@/components/journal/JournalParts'
import { CommentList } from '@/components/common/CommentList'
import type { LineAnnotationContent, LineCommentsValue } from './line-comments'

interface LineAnnotationProps {
  content: Exclude<LineAnnotationContent, { kind: 'pr' | 'proposal' | 'journal' }>
  comments: LineCommentsValue
  onCancelDraft: () => void
  /** The draft's text, kept by the diff so changing its lines loses nothing. */
  draftText?: string
  onDraftText?: (text: string) => void
  /** Move the draft to other lines; false when they are not lines of the diff. */
  onDraftRange?: (anchor: LineAnchor) => boolean
}

/** The draft's lines as two small number fields: type a first and last line to widen or narrow what the comment is about. */
function RangeEditor({ anchor, onChange }: { anchor: LineAnchor; onChange: (anchor: LineAnchor) => boolean }) {
  const [from, setFrom] = useState(String(anchor.line))
  const [to, setTo] = useState(String(anchor.endLine ?? anchor.line))
  const [seen, setSeen] = useState(anchorKey(anchor))
  const [bad, setBad] = useState(false)
  if (seen !== anchorKey(anchor)) {
    setSeen(anchorKey(anchor))
    setFrom(String(anchor.line))
    setTo(String(anchor.endLine ?? anchor.line))
    setBad(false)
  }
  const apply = (nextFrom: string, nextTo: string) => {
    const a = Number(nextFrom)
    const b = Number(nextTo)
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) return setBad(true)
    const start = Math.min(a, b)
    const end = Math.max(a, b)
    setBad(!onChange(start === end ? { side: anchor.side, line: start } : { side: anchor.side, line: start, endLine: end }))
  }
  const field = 'h-6 w-14 rounded-md border-fine border-line bg-paper px-1.5 font-mono text-xs tabular-nums aria-invalid:border-red'
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted" role="group" aria-label="Comment lines">
      <span>{anchor.side === 'old' ? 'Old lines' : 'Lines'}</span>
      <input aria-label="First line" type="number" min={1} className={field} aria-invalid={bad || undefined} value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => apply(from, to)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply(from, to))} />
      <span>to</span>
      <input aria-label="Last line" type="number" min={1} className={field} aria-invalid={bad || undefined} value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => apply(from, to)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply(from, to))} />
      {bad ? <span className="text-red">Those lines aren't all in the diff.</span> : <span>Shift-click a line number to extend.</span>}
    </div>
  )
}

/** The slot under a diff line, back in the UI font; comment cards bring their own box. */
export const SLOT_CLASS = 'my-1.5 ml-3 mr-3 flex flex-col gap-2 font-sans text-[13px] leading-normal text-ink'

/** A small raised panel under the diff line (Scout's notes, the draft box). */
export const PANEL_CLASS = 'my-1.5 ml-3 mr-3 flex flex-col gap-2 rounded-lg border-fine border-line bg-surface px-3 py-2 font-sans text-[13px] leading-normal text-ink'

/** The React content of one annotation slot under a diff line: saved comments, the draft box, or the orphaned comments. */
export function LineAnnotation({ content, comments, onCancelDraft, draftText, onDraftText, onDraftRange }: LineAnnotationProps) {
  const list = (items: CommentWithStatus[]) => (
    <CommentList comments={items} onEdit={comments.onEdit} onDelete={comments.onDelete} onResolve={comments.onResolve} onReopen={comments.onReopen} />
  )
  switch (content.kind) {
    case 'draft':
      return (
        <div className={PANEL_CLASS} data-line-draft>
          {content.reply && <ReplyChip reply={content.reply} onCancel={onCancelDraft} />}
          {onDraftRange && !content.reply && <RangeEditor anchor={content.anchor} onChange={onDraftRange} />}
          <CommentBox
            label={`Comment on ${anchorLabel(content.anchor)}`}
            pendingReject={false}
            focusToken={1}
            {...(onDraftText ? { draft: draftText ?? '', onDraftChange: onDraftText } : {})}
            onSubmit={(body) => (content.reply ? comments.onAdd(content.anchor, body, content.reply.id) : comments.onAdd(content.anchor, body))}
            onCancelReject={() => {}}
            onCancel={onCancelDraft}
          />
        </div>
      )
    case 'comments':
      return (
        <div className={SLOT_CLASS} data-line-comments={anchorKey(content.anchor)}>
          {list(content.comments)}
        </div>
      )
    case 'orphans':
      return (
        <div className={SLOT_CLASS} data-line-comments="changed">
          {groupOrphans(content.comments).map(({ key, label, items }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <Eyebrow>{label} (changed)</Eyebrow>
              {list(items)}
            </div>
          ))}
        </div>
      )
  }
}

function groupOrphans(comments: CommentWithStatus[]): { key: string; label: string; items: CommentWithStatus[] }[] {
  const groups = new Map<string, { key: string; label: string; items: CommentWithStatus[] }>()
  for (const comment of comments) {
    const anchor = comment.target.anchor
    if (anchor === undefined) continue
    const key = anchorKey(anchor)
    const group = groups.get(key)
    if (group) group.items.push(comment)
    else groups.set(key, { key, label: anchorLabel(anchor), items: [comment] })
  }
  return [...groups.values()]
}
