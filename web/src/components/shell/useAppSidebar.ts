import { useCallback, useState } from 'react'
import { readStored, writeStored } from './stored'
import { useMinWidth } from './useMinWidth'

/** `full` is the 260px sidebar, `strip` the 48px icon strip, `hidden` below 1024px (a drawer opened by a button). */
export type SidebarView = 'full' | 'strip' | 'hidden'

const KEY = 'scout:app-sidebar:home'

/** From this width the sidebar may start open; below it, it starts as the strip. */
const WIDE_PX = 1280
/** From this width the sidebar sits beside the page; below it, it is a drawer. */
const DESKTOP_PX = 1024

function readChoice(): boolean | null {
  const value = readStored(KEY)
  return value === 'open' ? true : value === 'closed' ? false : null
}

export interface AppSidebarState {
  view: SidebarView
  /** The drawer (below 1024px) is showing. */
  drawerOpen: boolean
  /** Collapses or expands the sidebar; below 1024px opens or closes the drawer. */
  toggle: () => void
  openDrawer: () => void
  closeDrawer: () => void
}

/**
 * The app sidebar's size (it is only on the list pages: a session has its own rail and the Scout menu). A remembered choice wins; without
 * one it starts open from 1280px and as the strip below. Below 1024px there is no strip: a drawer.
 */
export function useAppSidebar(): AppSidebarState {
  const wide = useMinWidth(WIDE_PX)
  const desktop = useMinWidth(DESKTOP_PX)
  const [choice, setChoice] = useState<boolean | null>(readChoice)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const expanded = choice ?? wide

  const toggle = useCallback(() => {
    if (!desktop) {
      setDrawerOpen((open) => !open)
      return
    }
    writeStored(KEY, expanded ? 'closed' : 'open')
    setChoice(!expanded)
  }, [desktop, expanded])
  const openDrawer = useCallback(() => setDrawerOpen(true), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return { view: !desktop ? 'hidden' : expanded ? 'full' : 'strip', drawerOpen: !desktop && drawerOpen, toggle, openDrawer, closeDrawer }
}
