import { describe, expect, it } from 'vitest'
import { withoutImages } from './bug-markdown'

describe('withoutImages', () => {
  it('removes markdown images and img tags, keeping the text and links', () => {
    const source = 'Steps\n\n![shot](screenshots/1.png)\n\n<img src="https://x.test/a.png" alt="b">\n\nSee [docs](https://example.com).'
    expect(withoutImages(source)).toBe('Steps\n\nSee [docs](https://example.com).')
  })
})
