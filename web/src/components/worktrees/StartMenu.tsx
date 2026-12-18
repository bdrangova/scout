import { ChevronDown, Play } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuGroup, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu'

const STARTS: readonly { title: string; command: string }[] = [
  { title: 'Development review', command: '/scout-development-review' },
  { title: 'Walkthrough', command: '/scout-walkthrough <what to show>' },
  { title: 'Full test run', command: '/scout-full-test <feature>' },
  { title: 'PR review', command: '/scout-pr-review <PR-URL>' },
]

async function copyCommand(title: string, command: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(command)
    toast.success("Command copied", { description: `${title}. Paste it into a Claude Code session opened in this folder.` })
  } catch {
    toast.error("Couldn't copy the command", { description: command })
  }
}

/**
 * The one "Start" button of a checkout (a main checkout's row, a work item's page): a menu of the three sessions, each showing its
 * command, which a click copies. Nothing is launched from here: open Claude Code in the folder and paste it.
 */
export function StartMenu({ folder }: { folder: string }) {
  return (
    <span className="contents" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <Menu>
        <MenuTrigger render={<Button size="sm" aria-label={`Start a session in ${folder}`} />}>
          <Play aria-hidden />
          Start
          <ChevronDown aria-hidden className="-mr-1 size-3.5" />
        </MenuTrigger>
        <MenuContent align="end" className="min-w-64">
          <MenuGroup className="flex flex-col gap-0.5">
            <MenuLabel className="normal-case tracking-normal">Open Claude Code in {folder}, then run</MenuLabel>
            {STARTS.map((start) => (
              <MenuItem key={start.title} onClick={() => void copyCommand(start.title, start.command)} className="h-auto flex-col items-start gap-0.5 py-1.5">
                <span>{start.title}</span>
                <code className="font-mono text-xs font-normal text-ink-muted">{start.command}</code>
              </MenuItem>
            ))}
          </MenuGroup>
        </MenuContent>
      </Menu>
    </span>
  )
}
