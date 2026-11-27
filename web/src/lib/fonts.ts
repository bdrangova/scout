/**
 * Resolves once the two web fonts' Latin files are in (or after `maxMs`, so a slow or failed file never keeps the page blank). main.tsx waits for it before the first
 * render: the files are preloaded by index.html and normally arrive while the script is still loading, so this costs nothing, and the page's first frame is already set in
 * the final fonts instead of being swapped a few frames later.
 */
export function fontsReady(maxMs = 250): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return Promise.resolve()
  const loads = ['16px "Space Grotesk Variable"', 'bold 16px "Space Grotesk Variable"', '16px "Geist Mono Variable"'].map((font) => document.fonts.load(font, 'A'))
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, maxMs))
  return Promise.race([Promise.all(loads).then(() => undefined), timeout]).catch(() => undefined)
}
