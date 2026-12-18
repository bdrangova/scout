import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ShortcutHelp } from '@/components/common/ShortcutHelp'
import { hotkeyGroupsFor } from '@/lib/keyboard'
import { rememberBackTarget } from '@/lib/back-target'
import { SkillsHelp } from '@/components/common/SkillsHelp'
import { SettingsDialog } from '@/components/worktrees/SettingsDialog'
import { useHotkeys } from '@/lib/useHotkeys'
import { AgentDock } from './AgentDock'
import { AppShellContext, type AppShellValue } from './app-shell-context'
import { AppSidebar } from './AppSidebar'
import { useAppSidebar } from './useAppSidebar'
import { useDock } from './useDock'

/**
 * The frame around every page: the app sidebar on the left (list pages only: a session has its own rail and the Scout menu in its bar), the page (`Outlet`, with its own top bar) in the middle and the optional Agent dock on
 * the right. It owns what the sidebar's utilities open (Skills, Settings and, on the pages that have no session, the shortcut help) and the
 * `W` (sidebar, off a session) and `E` (dock) keys. A session's shell says it owns the shortcut help and `?`, because its keys depend on the kind of session.
 */
export function AppShell() {
  const { pathname, search } = useLocation()
  useEffect(() => rememberBackTarget(pathname, search), [pathname, search])
  const inSession = /^\/(s|t)\/[^/]+/.test(pathname)
  const sidebar = useAppSidebar()
  const dock = useDock()
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsVersion, setSettingsVersion] = useState(0)
  const [feedbackTarget, setFeedbackTarget] = useState<HTMLElement | null>(null)
  const [sessionOwnsHelp, setSessionOwnsHelp] = useState(false)
  const sessionHelp = useRef<(() => void) | null>(null)

  const closeDrawer = sidebar.closeDrawer
  useEffect(() => closeDrawer(), [pathname, closeDrawer])

  const registerHelp = useCallback((toggle: () => void) => {
    sessionHelp.current = toggle
    setSessionOwnsHelp(true)
    return () => {
      if (sessionHelp.current !== toggle) return
      sessionHelp.current = null
      setSessionOwnsHelp(false)
    }
  }, [])
  const openHelp = useCallback(() => {
    if (sessionHelp.current) sessionHelp.current()
    else setHelpOpen((open) => !open)
  }, [])
  const openSkills = useCallback(() => setSkillsOpen(true), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])

  useHotkeys({
    // In a session `W` is the Scout menu's and `B` the session rail's; on the list pages both fold the app sidebar (`B` is "the sidebar" everywhere).
    ...(inSession ? {} : { toggleAppSidebar: sidebar.toggle, toggleSidebar: sidebar.toggle }),
    toggleDock: dock.toggle,
    ...(sessionOwnsHelp ? {} : { help: () => setSkillsOpen((open) => !open), altHelp: () => setHelpOpen((open) => !open) }),
  })

  const value = useMemo<AppShellValue>(
    () => ({ sidebar, dock, settingsVersion, openSkills, openSettings, openHelp, registerHelp, setFeedbackTarget, feedbackTarget }),
    [sidebar, dock, settingsVersion, openSkills, openSettings, openHelp, registerHelp, feedbackTarget],
  )

  return (
    <AppShellContext.Provider value={value}>
      <div className="flex min-h-screen">
        {!inSession && <AppSidebar />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </div>
        <AgentDock />
      </div>
      <SkillsHelp open={skillsOpen} onOpenChange={setSkillsOpen} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} onSaved={() => setSettingsVersion((version) => version + 1)} />
      {!sessionOwnsHelp && <ShortcutHelp open={helpOpen} onOpenChange={setHelpOpen} groups={hotkeyGroupsFor('app')} />}
    </AppShellContext.Provider>
  )
}
