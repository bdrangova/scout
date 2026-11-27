import { imgTagsToMarkdown } from '@/components/common/untrusted-markdown'

/**
 * A bug's markdown without its images: the markdown view blocks them (an "Image blocked" placeholder per picture) and the bug's screenshots
 * are shown once, as a gallery, so the pictures are not drawn twice.
 */
export function withoutImages(markdown: string): string {
  return imgTagsToMarkdown(markdown)
    .replace(/!\[[^\]]*\]\((?:<[^>]*>|[^)\s]*)(?:\s+"[^"]*")?\)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
