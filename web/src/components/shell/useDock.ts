import { useCallback, useEffect, useState } from 'react'
import { readStored, writeStored } from './stored'

const OPEN_KEY = 'scout:dock'
const WIDTH_KEY = 'scout:dock-width'
const DEFAULT_WIDTH = 360
const MIN_WIDTH = 280
const MAX_WIDTH = 560

function maxWidth(viewport: number): number {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(viewport / 2.5)))
}

function clampWidth(width: number, viewport: number): number {
  return Math.round(Math.min(Math.max(width, MIN_WIDTH), maxWidth(viewport)))
}

export interface DockState {
  open: boolean
  toggle: () => void
  close: () => void
  /** The width to draw, fitted to the window. */
  width: number
  min: number
  max: number
  setWidth: (width: number) => void
  reset: () => void
}

/** The right dock: closed by default, its open state and its dragged width remembered. */
export function useDock(): DockState {
  const [open, setOpen] = useState(() => readStored(OPEN_KEY) === 'open')
  const [chosen, setChosen] = useState(() => {
    const stored = Number(readStored(WIDTH_KEY))
    return Number.isFinite(stored) && stored > 0 ? stored : DEFAULT_WIDTH
  })
  const [viewport, setViewport] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setViewport(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const toggle = useCallback(() => {
    setOpen((current) => {
      writeStored(OPEN_KEY, current ? 'closed' : 'open')
      return !current
    })
  }, [])
  const close = useCallback(() => {
    writeStored(OPEN_KEY, 'closed')
    setOpen(false)
  }, [])
  const setWidth = useCallback((width: number) => {
    const next = clampWidth(width, window.innerWidth)
    setChosen(next)
    writeStored(WIDTH_KEY, String(next))
  }, [])
  const reset = useCallback(() => setWidth(DEFAULT_WIDTH), [setWidth])

  return { open, toggle, close, width: clampWidth(chosen, viewport), min: MIN_WIDTH, max: maxWidth(viewport), setWidth, reset }
}
