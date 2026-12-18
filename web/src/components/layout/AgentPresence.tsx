import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { resumePrompt, useAgent } from '@/state/agent-context'
import { HEADER_CHIP_CLASS } from './AppHeader'

const DOT: Record<'listening' | 'working' | 'away', string> = {
  listening: 'bg-green',
  working: 'bg-yellow animate-pulse',
  away: 'bg-ink-muted/50',
}

/**
 * Whether Claude is on the line: listening (waiting for requests from this page), working (answering one), or not listening. When it is
 * not, the chip copies the prompt that starts the loop again; nothing is typed into a terminal for you.
 */
export function AgentPresence() {
  const agent = useAgent()
  const [copied, setCopied] = useState(false)
  if (agent === null) return null
  const { presence, openCount } = agent
  const label = presence === 'listening' ? 'Listening' : presence === 'working' ? 'Working' : 'Not listening'
  const tip =
    presence === 'listening'
      ? 'Claude is waiting for your questions on comments (Ask agent).'
      : presence === 'working'
        ? `Claude is answering${openCount > 1 ? ` (${openCount} waiting)` : ''}.`
        : 'Claude is not listening. Copy the resume prompt and paste it into its Claude Code session.'

  async function copy() {
    try {
      await navigator.clipboard.writeText(resumePrompt(agent!.sessionId))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Couldn't copy the resume prompt")
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            aria-label={presence === 'away' ? 'Agent not listening: copy resume prompt' : `Agent ${label.toLowerCase()}`}
            data-presence={presence}
            onClick={presence === 'away' ? () => void copy() : undefined}
            className={cn(HEADER_CHIP_CLASS, 'gap-1.5 px-2.5 max-lg:hidden', presence !== 'away' && 'cursor-default hover:bg-hdr-chip hover:text-hdr-chip-ink')}
          />
        }
      >
        <span aria-hidden className={cn('size-2 rounded-full', DOT[presence])} />
        <span className="text-xs">{label}</span>
        {presence === 'away' && (copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />)}
      </TooltipTrigger>
      <TooltipContent side="bottom">{tip}</TooltipContent>
    </Tooltip>
  )
}
