import { useEffect, useState, type ReactNode } from 'react'
import { Outlet } from 'react-router'
import { ViewFade } from '@/components/common/ViewFade'
import { ShortcutHelp } from '@/components/common/ShortcutHelp'
import { SendProvider } from '@/components/send/SendProvider'
import { SendSheet } from '@/components/send/SendSheet'
import { RunDetailsProvider } from '@/components/testrun/details/RunDetailsProvider'
import { useAppShell } from '@/components/shell/app-shell-context'
import { hotkeyGroupsFor } from '@/lib/keyboard'
import { useSessionContext } from '@/lib/session-context'
import { DockFeedback } from '@/components/shell/FeedbackTray'
import { RunDetailsSheet } from '@/components/testrun/details/RunDetailsSheet'
import { RailSlotProvider } from './RailSlot'
import { SessionBar } from './SessionBar'
import { SessionHotkeys } from './SessionHotkeys'
import { SessionLiveUpdates } from './SessionLiveUpdates'
import { SessionRail } from './SessionRail'
import { useShellConfig, visibleSectionsOf } from './shell-config'
import { useCurrentSection } from './useCurrentSection'
import { SidebarProvider } from './SidebarProvider'
import { SkipLink } from './SkipLink'

/** Every session sends from the bar's Send button and its sheet; a test run also has the Run details sheet, its state in the URL. */
function WithSheets({ children }: { children: ReactNode }) {
  const testRun = useShellConfig().kind === 'test-run'
  return <SendProvider>{testRun ? <RunDetailsProvider>{children}</RunDetailsProvider> : children}</SendProvider>
}

/**
 * The frame of every session page: the sticky bar on top, then the rail beside the page
 * (`Outlet`), the Send sheet over it, plus the session-wide hotkeys and the shortcut help. Needs the session and review contexts.
 */
export function SessionShell() {
  const [helpOpen, setHelpOpen] = useState(false)
  const config = useShellConfig()
  const { detail } = useSessionContext()
  const testRun = config.kind === 'test-run'
  const section = useCurrentSection()
  // The shortcut help and `?` are this shell's (the keys depend on the kind of session), not the app shell's.
  const registerHelp = useAppShell()?.registerHelp
  useEffect(() => registerHelp?.(() => setHelpOpen((open) => !open)), [registerHelp])
  return (
    <SidebarProvider>
      <RailSlotProvider>
        <WithSheets>
          <div className="flex min-h-screen flex-col">
            <SkipLink />
            <SessionBar />
            <SessionLiveUpdates />
            <div className="flex flex-1">
              <SessionRail />
              <ViewFade view={section ?? 'index'} className="flex min-w-0 flex-1 flex-col">
                <Outlet />
              </ViewFade>
            </div>
          </div>
          <SendSheet />
          <DockFeedback />
          {testRun && <RunDetailsSheet />}
          <SessionHotkeys onToggleHelp={() => setHelpOpen((open) => !open)} />
        </WithSheets>
        <ShortcutHelp open={helpOpen} onOpenChange={setHelpOpen} groups={hotkeyGroupsFor(config.kind, visibleSectionsOf(config, detail).map(config.sectionLabel))} />
      </RailSlotProvider>
    </SidebarProvider>
  )
}
