import { afterEach, describe, expect, it, vi } from 'vitest'
import { fontsReady } from './fonts'

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'fonts')
})

describe('fontsReady', () => {
  it('resolves at once where there is no font loading API', async () => {
    await expect(fontsReady()).resolves.toBeUndefined()
  })

  it('waits for the families to load', async () => {
    const load = vi.fn(() => Promise.resolve([]))
    Object.defineProperty(document, 'fonts', { value: { load }, configurable: true })
    await fontsReady()
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('gives up after the cap when a file never arrives', async () => {
    vi.useFakeTimers()
    Object.defineProperty(document, 'fonts', { value: { load: () => new Promise(() => undefined) }, configurable: true })
    const done = vi.fn()
    void fontsReady(250).then(done)
    await vi.advanceTimersByTimeAsync(249)
    expect(done).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2)
    expect(done).toHaveBeenCalled()
  })

  it('resolves when a load fails', async () => {
    Object.defineProperty(document, 'fonts', { value: { load: () => Promise.reject(new Error('no file')) }, configurable: true })
    await expect(fontsReady()).resolves.toBeUndefined()
  })
})
