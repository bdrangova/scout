/**
 * Motion is quiet until the reader acts: the first key press or click puts `data-motion` on <html>, and only then do the keyframe animations
 * in index.css (`view-fade`, `sheet-in-*`, `scrim-in`) run. A page that has just loaded therefore never fades or slides itself in. CSS transitions
 * (hover colours, popovers, folding panels) are not gated: they only ever follow something the reader did.
 */
export function enableMotionOnFirstInput(): void {
  const root = document.documentElement
  if (root.dataset.motion !== undefined) return
  const on = () => {
    root.dataset.motion = 'on'
    window.removeEventListener('pointerdown', on, true)
    window.removeEventListener('keydown', on, true)
  }
  window.addEventListener('pointerdown', on, true)
  window.addEventListener('keydown', on, true)
}

/** Whether a JS-timed exit (a panel kept mounted while it folds away) may play: false for reduced motion and where nothing can animate (jsdom has no `getAnimations`), so tests unmount at once. */
export function motionAllowed(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function' || typeof document.getAnimations !== 'function') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** How long a sheet or drawer stays mounted while it slides away: `--motion-sheet` (index.css). */
export const SHEET_EXIT_MS = 240
