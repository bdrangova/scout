import { useEffect, useRef } from 'react'
import { useAppShell } from './app-shell-context'

/** Runs `refresh` after Settings were saved in the app shell (new folders, repositories or teams change what a list shows); not on the first render. */
export function useRefreshOnSettingsSaved(refresh: () => void): void {
  const version = useAppShell()?.settingsVersion ?? 0
  const latest = useRef(refresh)
  useEffect(() => {
    latest.current = refresh
  })
  useEffect(() => {
    if (version > 0) latest.current()
  }, [version])
}
