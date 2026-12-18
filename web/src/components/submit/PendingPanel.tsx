import { CopyIcon, ExternalLinkIcon } from 'lucide-react'
import { useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { Panel, PanelBody, PanelFooter, PanelHeader, PanelTitle } from '@/components/ui/panel'
import { StatusDot } from '@/components/ui/status-dot'
import { applyReviewCommand, desktopNewSessionUrl, type SendTarget } from '@/lib/runs'
import { cn } from '@/lib/utils'
import { useAgent } from '@/state/agent-context'

export interface PendingPanelProps {
  sessionId: string
  /** Absolute path of the agent's working directory, for the Claude Desktop deep link in `new` mode. */
  repoPath: string
  mode: SendTarget
  /** Submit already put the command on the clipboard. */
  copied?: boolean
  className?: string
}

/**
 * Shown after a send. `current`: the reviewer's open Claude Code session picks the feedback up on
 * their next message (or `/scout-apply-review` there). `new`: a Desktop deep link opens a fresh session
 * with the command prefilled. The command can always be copied.
 */
export function PendingPanel({ sessionId, repoPath, mode, copied: autoCopied = false, className }: PendingPanelProps) {
  const agent = useAgent()
  const presence = agent?.presence ?? 'away'
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const command = applyReviewCommand(sessionId)

  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy; select the command and copy it yourself.')
    }
  }

  const code = <code className="rounded-md border-fine border-line bg-paper-2 px-1.5 py-px font-mono text-xs">{command}</code>

  return (
    <Panel role="region" aria-label="Feedback pending" className={cn('border-warn-bd', className)}>
      <PanelHeader className="bg-warn-bg">
        <StatusDot tone="warn" label="" aria-hidden />
        <PanelTitle>Feedback saved</PanelTitle>
        <span className="text-[12.5px] font-medium text-ink-muted">{presence === 'working' ? 'picked up' : 'not started'}</span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-2 text-[13.5px] leading-[1.45]">
        {mode === 'new' ? (
          <p>The new Claude Desktop session opens with {code} ready; confirm it there.</p>
        ) : (
          <p>{presence === 'working' ? 'Claude picked this up and is working on it.' : presence === 'listening' ? 'Claude is listening and picks this up on its own.' : <>Paste {code} into your open Claude Code session to pick it up.</>}</p>
        )}
        {autoCopied && <p className="font-medium text-ink-muted">The command is on your clipboard.</p>}
      </PanelBody>
      <PanelFooter className="flex flex-wrap items-center gap-2">
        {mode === 'new' && (
          <a href={desktopNewSessionUrl(repoPath, sessionId)} className={buttonVariants({ size: 'sm' })}>
            <ExternalLinkIcon aria-hidden />
            Open in Claude Desktop
          </a>
        )}
        <Button size="sm" onClick={copy}>
          <CopyIcon aria-hidden />
          {copied ? 'Copied' : 'Copy command'}
        </Button>
        {error && (
          <Notice tone="err" className="basis-full">
            {error}
          </Notice>
        )}
      </PanelFooter>
    </Panel>
  )
}
