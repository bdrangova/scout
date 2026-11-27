import { useEffect, useState } from 'react'
import { motionAllowed } from '@/lib/motion'

/**
 * Keeps a panel mounted for `ms` after it closes so its fold-away can play: returns whether to render it. Opening shows it at once. Where motion is off
 * (reduced motion, jsdom) it unmounts together with `open`, so nothing ever waits on an animation.
 */
export function useExitDelay(open: boolean, ms: number): boolean {
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)
  useEffect(() => {
    if (open || !present) return
    const timer = window.setTimeout(() => setPresent(false), ms)
    return () => window.clearTimeout(timer)
  }, [open, present, ms])
  return open || (present && motionAllowed())
}
