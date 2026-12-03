import type { EvidenceItem } from '@scout/shared'

/** The Evidence tab's media filter, kept in the URL as `?media=images|videos` (absent: everything). */
export type EvidenceMedia = 'all' | 'images' | 'videos'

export const MEDIA_PARAM = 'media'

export const EVIDENCE_MEDIA: readonly EvidenceMedia[] = ['all', 'images', 'videos']

export const EVIDENCE_MEDIA_LABELS: Record<EvidenceMedia, string> = { all: 'All', images: 'Images', videos: 'Videos' }

export function mediaOf(params: URLSearchParams): EvidenceMedia {
  const value = params.get(MEDIA_PARAM)
  return value === 'images' || value === 'videos' ? value : 'all'
}

/** `params` with the filter set (or dropped for `all`). */
export function mediaParams(params: URLSearchParams, media: EvidenceMedia): URLSearchParams {
  const next = new URLSearchParams(params)
  if (media === 'all') next.delete(MEDIA_PARAM)
  else next.set(MEDIA_PARAM, media)
  return next
}

export function matchesMedia(item: EvidenceItem, media: EvidenceMedia): boolean {
  return media === 'all' || (media === 'images') === (item.type === 'image')
}
