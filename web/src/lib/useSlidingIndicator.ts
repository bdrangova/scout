import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

/**
 * A fill that slides between the segments of a control (the open tab, the chosen view) instead of each segment switching its own background.
 * Put `container` on the control (it must be `position: relative`) and `indicator` on an absolutely positioned, `aria-hidden` span inside it, behind the
 * segments; the segment that matches `activeSelector` is where the fill goes. It is placed by hand (no React state, so no extra render) after every render and
 * whenever the control resizes, and only starts animating once it has been placed (a control that has just mounted never slides in from the corner).
 */
export function useSlidingIndicator<C extends HTMLElement>(activeSelector: string) {
  const container = useRef<C>(null)
  const indicator = useRef<HTMLSpanElement>(null)

  const place = useCallback(() => {
    const box = container.current
    const fill = indicator.current
    if (!box || !fill) return
    const active = box.querySelector<HTMLElement>(activeSelector)
    if (!active) {
      fill.style.opacity = '0'
      return
    }
    fill.style.opacity = '1'
    fill.style.width = `${active.offsetWidth}px`
    fill.style.height = `${active.offsetHeight}px`
    fill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`
  }, [activeSelector])

  useLayoutEffect(() => {
    place()
  })

  useEffect(() => {
    const box = container.current
    const fill = indicator.current
    if (!box || !fill || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    observer.observe(box)
    const frame = requestAnimationFrame(() => {
      fill.dataset.ready = ''
    })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [place])

  return { container, indicator }
}
