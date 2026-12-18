import { useCallback, useSyncExternalStore } from 'react'

/** A small remembered choice shared by every viewer on the page: changing it in one place updates the others at once. */
function createPref<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const listeners = new Set<() => void>()
  let memory: T | null = null
  const read = (): T => {
    if (memory !== null) return memory
    try {
      const stored = window.localStorage.getItem(key)
      memory = stored !== null && (allowed as readonly string[]).includes(stored) ? (stored as T) : fallback
    } catch {
      memory = fallback
    }
    return memory
  }
  const write = (value: T): void => {
    memory = value
    try {
      window.localStorage.setItem(key, value)
    } catch {
      // Storage unavailable: the choice lasts for this page only.
    }
    for (const listener of listeners) listener()
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return {
    use(): [T, (value: T) => void] {
      const value = useSyncExternalStore(subscribe, read, () => fallback)
      return [value, useCallback((next: T) => write(next), [])]
    },
    /** Tests only. */
    reset(): void {
      memory = null
    },
  }
}

const markings = createPref<'shown' | 'hidden'>('scout:markings', 'shown', ['shown', 'hidden'])

/** Whether screenshots show their verdict marks (boxes, PASS/FAIL labels) when a clean copy exists; on by default, remembered. */
export function useMarkingsShown(): [boolean, (shown: boolean) => void] {
  const [value, set] = markings.use()
  return [value === 'shown', useCallback((shown: boolean) => set(shown ? 'shown' : 'hidden'), [set])]
}

export const THUMB_SIZES = ['small', 'medium', 'large'] as const
export type ThumbSize = (typeof THUMB_SIZES)[number]
const thumbs = createPref<ThumbSize>('scout:thumb-size', 'medium', THUMB_SIZES)

/** The tile size of the scenario and evidence grids; medium by default, remembered. */
export function useThumbSize(): [ThumbSize, (size: ThumbSize) => void] {
  return thumbs.use()
}

/** Minimum tile width of a grid at each size, from the grid's usual (medium) width. */
export function thumbMinWidth(size: ThumbSize, medium: number): number {
  return size === 'small' ? Math.round(medium * 0.7) : size === 'large' ? Math.round(medium * 1.5) : medium
}

export function resetViewPrefs(): void {
  markings.reset()
  thumbs.reset()
}
