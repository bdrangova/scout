import type { CommentTarget, EvidenceItem } from '@scout/shared'
import { Bot, ExternalLink } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { IconLink } from '@/components/common/IconLink'
import { Markdown } from '@/components/common/Markdown'
import { draftKey } from '@/lib/comment-drafts'
import { evidenceUrl, splitPath } from '@/lib/paths'
import { cn } from '@/lib/utils'
import { useReview } from '@/state/review-context'
import { EvidenceComments } from './EvidenceComments'
import { ImageViewer } from './ImageViewer'
import { VideoPlayer } from './VideoPlayer'

export interface EvidenceFullProps {
  item: EvidenceItem
  sessionId: string
  /** The toolbar's Comment button and `C` bump this: it opens the composer. */
  commentToken: number
}

/**
 * One evidence item using the whole content area: the image or video, then its caption and the agent's description. Zoom and "Open original" are
 * small controls on the media. The comments sit in a slim column on the right only while the item has some or the composer is open.
 */
export function EvidenceFull({ item, sessionId, commentToken }: EvidenceFullProps) {
  const { commentsFor, draftFor } = useReview()
  const target = useMemo<CommentTarget>(() => ({ kind: 'evidence', ref: item.path }), [item.path])
  const comments = commentsFor(target)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [composerOpen, setComposerOpen] = useState(draftFor(draftKey(target)) !== '')
  const [pendingTimestamp, setPendingTimestamp] = useState<number | null>(null)
  const [focusToken, setFocusToken] = useState(commentToken)
  const [time, setTime] = useState(0)
  const [seen, setSeen] = useState(commentToken)
  if (seen !== commentToken) {
    setSeen(commentToken)
    setFocusToken((count) => count + 1)
    setComposerOpen(true)
  }
  const { name } = splitPath(item.path)
  const src = evidenceUrl(sessionId, item.path)

  const activeCommentId = useMemo(() => {
    if (item.type !== 'video') return null
    let best: { id: string; at: number } | null = null
    for (const comment of comments) {
      const at = comment.timestampSec
      if (at === null || at > time + 0.001) continue
      if (!best || at >= best.at) best = { id: comment.id, at }
    }
    return best?.id ?? null
  }, [comments, item.type, time])

  function seek(seconds: number) {
    const video = videoRef.current
    if (!video) return
    video.currentTime = seconds
    setTime(seconds)
  }

  const showComments = comments.length > 0 || composerOpen
  return (
    <article aria-label={item.caption} data-evidence={item.type} className="flex h-full min-h-0 min-w-0 max-[899px]:flex-col min-[900px]:flex-row">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 p-4">
        <div className="relative flex min-h-0 flex-1 flex-col">
          {item.type === 'image' ? (
            <ImageViewer src={src} alt={item.caption} />
          ) : (
            <VideoPlayer
              src={src}
              videoRef={videoRef}
              comments={comments}
              activeCommentId={activeCommentId}
              active
              onTimeUpdate={setTime}
              onCommentAt={(seconds) => {
                setPendingTimestamp(Math.floor(seconds))
                setFocusToken((count) => count + 1)
                setComposerOpen(true)
              }}
            />
          )}
          {item.type === 'image' && (
            <IconLink label="Open original" href={src} className="absolute top-2.5 left-2.5 z-10 size-8 rounded-md shadow-icon hover:bg-yellow hover:text-on-yellow">
              <ExternalLink aria-hidden className="size-3.5" />
            </IconLink>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <p className="m-0 flex min-w-0 items-baseline gap-2.5 text-[13.5px]">
            <span className="shrink-0 font-mono text-[13px] font-bold" title={item.path}>
              {name}
            </span>
            <span className="min-w-0 truncate font-medium text-ink-muted" title={item.caption}>
              {item.caption}
            </span>
            {item.type === 'video' && (
              <a className="ml-auto shrink-0 text-xs font-bold underline underline-offset-2" href={src} target="_blank" rel="noreferrer noopener">
                Open original
              </a>
            )}
          </p>
          {item.description && (
            <div className="flex max-h-20 items-start gap-2 overflow-y-auto text-[13px] text-ink-muted">
              <Bot aria-label="Agent" className="mt-0.5 size-3.5 shrink-0" />
              <Markdown source={item.description} className="min-w-0 text-[13px]" />
            </div>
          )}
        </div>
      </section>
      {showComments && (
        <aside
          aria-label={`Comments on ${name}`}
          className={cn('flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto border-line bg-paper-2 p-4 max-[899px]:max-h-[40%] max-[899px]:border-t-fine min-[900px]:w-[320px] min-[900px]:shrink-0 min-[900px]:border-l-fine')}
        >
          <h3 className="m-0 text-[15px] font-bold">
            Comments
            {comments.length > 0 && <span className="ml-1.5 font-medium text-ink-muted tabular-nums">{comments.length}</span>}
          </h3>
          <EvidenceComments
            target={target}
            name={name}
            comments={comments}
            focusToken={focusToken}
            composerOpen={composerOpen}
            onCloseComposer={() => setComposerOpen(false)}
            pendingTimestamp={pendingTimestamp}
            onClearTimestamp={() => setPendingTimestamp(null)}
            onSeek={item.type === 'video' ? seek : undefined}
            activeCommentId={activeCommentId}
          />
        </aside>
      )}
    </article>
  )
}
