import { createContext, useContext } from 'react'
import type { AppSidebarState } from './useAppSidebar'
import type { DockState } from './useDock'

export interface AppShellValue {
  sidebar: AppSidebarState
  dock: DockState
  /** Grows each time Settings were saved, so the lists behind the shell can reload. */
  settingsVersion: number
  openSkills: () => void
  openSettings: () => void
  openHelp: () => void
  /** A session's own shell says it owns the shortcut help (its keys depend on the kind of session); returns the undo. */
  registerHelp: (toggle: () => void) => () => void
  /** Where a session puts its feedback list inside the dock; null while the dock is closed. */
  setFeedbackTarget: (element: HTMLElement | null) => void
  feedbackTarget: HTMLElement | null
}

export const AppShellContext = createContext<AppShellValue | null>(null)

/** The app shell around the page; null when a part renders on its own (tests), so each user of it must cope with that. */
export function useAppShell(): AppShellValue | null {
  return useContext(AppShellContext)
}
