import { Terminal, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useLocation } from 'react-router'
import { Eyebrow } from '@/components/common/Eyebrow'
import { useExitDelay } from '@/hooks/useExitDelay'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Panel, PanelBody } from '@/components/ui/panel'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppShell } from './app-shell-context'
import { DockResizeHandle } from './DockResizeHandle'

/**
 * The right dock: a reserved, resizable column that is empty by default (from 1024px up; below that there is no room for it). For now a calm placeholder for the agent (Claude Code or Codex, once Scout is
 * a desktop app) and the feedback tray: a session's open comments, put in by `DockFeedback`. The landmark is `complementary` "Agent".
 */
export function AgentDock() {
  const shell = useAppShell()
  const { pathname } = useLocation()
  const open = shell?.dock.open === true
  // Closing keeps the dock mounted while its column folds to zero width; where motion is off it goes at once.
  const present = useExitDelay(open, 180)
  if (!shell || !present) return null
  const { dock, setFeedbackTarget } = shell
  const inSession = /^\/(s|t)\/[^/]+/.test(pathname)
  return (
    <TooltipProvider delay={150}>
      <div
        data-slot="dock-wrap"
        style={{ '--dock-w': `${open ? dock.width : 0}px` } as CSSProperties}
        className="sticky top-0 hidden h-screen w-(--dock-w) shrink-0 overflow-hidden transition-[width] duration-(--motion-base) ease-(--motion-ease) starting:w-0 lg:flex lg:justify-end"
      >
      <aside
        id="agent-dock"
        aria-label="Agent"
        data-slot="agent-dock"
        inert={!open}
        style={{ width: dock.width }}
        className="relative flex h-full shrink-0 flex-col overflow-hidden border-l-fine border-line bg-paper-2"
      >
        <DockResizeHandle {...dock} />
        <header className="flex h-(--shell-h) shrink-0 items-center gap-2 border-b-fine border-line px-4">
          <Terminal aria-hidden className="size-4" />
          <h2 className="m-0 text-[15px] font-bold">Agent</h2>
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Close Agent dock" tip={false} onClick={dock.close} />}>
              <X aria-hidden />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Close
              <Kbd>E</Kbd>
            </TooltipContent>
          </Tooltip>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
          <Panel>
            <PanelBody className="flex flex-col gap-1.5">
              <h3 className="m-0 text-[14px] font-bold">Agent</h3>
              <p className="m-0 text-[13px] leading-snug font-medium text-ink-muted">Run Claude Code or Codex here once Scout is a desktop app.</p>
            </PanelBody>
          </Panel>
          <section aria-label="Feedback tray" className="flex flex-col gap-2">
            <Eyebrow as="h3">Feedback tray</Eyebrow>
            {inSession ? <div ref={setFeedbackTarget} data-slot="feedback-slot" /> : <p className="m-0 text-[12.5px] font-medium text-ink-muted">Open a session to see its feedback.</p>}
          </section>
        </div>
      </aside>
      </div>
    </TooltipProvider>
  )
}
