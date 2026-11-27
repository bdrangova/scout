import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'scout:send-width'
export const SEND_WIDTH_DEFAULT = 480
export const SEND_WIDTH_MIN = 400

/** The widest the Send sheet goes: half of the window (never below its natural width). */
function maxWidth(): number {
  return Math.max(SEND_WIDTH_DEFAULT, Math.round(window.innerWidth / 2))
}

function stored(): number {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY))
    return Number.isFinite(value) && value > 0 ? value : SEND_WIDTH_DEFAULT
  } catch {
    return SEND_WIDTH_DEFAULT
  }
}

export interface SendWidth {
  width: number
  min: number
  max: number
  setWidth: (width: number) => void
  reset: () => void
}

/** The Send sheet's width: dragged between 400px and half of the window, remembered in this browser. */
export function useSendWidth(): SendWidth {
  const [max, setMax] = useState(maxWidth)
  const [raw, setRaw] = useState(stored)
  useEffect(() => {
    const onResize = () => setMax(maxWidth())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const setWidth = useCallback((next: number) => {
    const clamped = Math.min(maxWidth(), Math.max(SEND_WIDTH_MIN, Math.round(next)))
    setRaw(clamped)
    try {
      window.localStorage.setItem(STORAGE_KEY, String(clamped))
    } catch {
      // Not remembered; the width still applies.
    }
  }, [])
  const reset = useCallback(() => setWidth(SEND_WIDTH_DEFAULT), [setWidth])
  return { width: Math.min(max, Math.max(SEND_WIDTH_MIN, raw)), min: SEND_WIDTH_MIN, max, setWidth, reset }
}
