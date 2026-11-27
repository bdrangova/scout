import type { CommentTarget, ExtraItem, Journal, JournalEntry, SpecItem } from '@scout/shared'
import { NotebookText } from 'lucide-react'
import { EXTRA_KIND, SPEC_KIND, type ItemKind } from '@/components/spec/item-kinds'
import { splitPath } from './paths'

/** The Spec tab's `?doc=` value naming the open document in the Full view (absent: the first). */
export const DOC_PARAM = 'doc'

/** The key of the one session-level document, the agent's notes. */
export const NOTES_KEY = 'notes'

/** One document of the Spec tab: a spec source, a file of `extras/`, or the agent's session-level notes. */
export type SpecDocument =
  | { key: string; source: 'spec'; item: SpecItem }
  | { key: string; source: 'extra'; item: ExtraItem }
  | { key: typeof NOTES_KEY; source: 'notes' }

const NOTES_KIND: ItemKind = { icon: NotebookText, label: 'Agent notes' }

/** The notes written for the session as a whole (no file), oldest first, superseded ones included. */
export function sessionNotes(journal: Journal | null): JournalEntry[] {
  return (journal?.entries ?? []).filter((entry) => entry.file === null)
}

/** Tickets first, then the other spec sources, then the files of `extras/`, then the agent's notes when there are any. */
export function specDocuments(spec: readonly SpecItem[], extras: readonly ExtraItem[], journal: Journal | null): SpecDocument[] {
  const sources = [...spec.filter((item) => item.type === 'jira'), ...spec.filter((item) => item.type !== 'jira')]
  return [
    ...sources.map((item): SpecDocument => ({ key: `spec:${item.path}`, source: 'spec', item })),
    ...extras.map((item): SpecDocument => ({ key: `extra:${item.path}`, source: 'extra', item })),
    ...(sessionNotes(journal).length > 0 ? [{ key: NOTES_KEY, source: 'notes' } as const] : []),
  ]
}

export function documentTitle(doc: SpecDocument): string {
  return doc.source === 'notes' ? 'Agent notes' : doc.item.title
}

export function documentKind(doc: SpecDocument): ItemKind {
  if (doc.source === 'spec') return SPEC_KIND[doc.item.type]
  return doc.source === 'extra' ? EXTRA_KIND[doc.item.type] : NOTES_KIND
}

/** The file name under the title; the kind for the notes and for a ticket, which is no file of its own. */
export function documentSubtitle(doc: SpecDocument): string {
  if (doc.source === 'notes') return 'Agent notes'
  return doc.source === 'spec' && doc.item.type !== 'markdown' ? documentKind(doc).label : splitPath(doc.item.path).name
}

/** Where comments on the document are filed; the notes take replies on their entries instead. */
export function documentTarget(doc: SpecDocument): CommentTarget | null {
  if (doc.source === 'notes') return null
  return { kind: doc.source === 'spec' ? 'spec' : 'extra', ref: doc.item.path }
}

/** `?doc=…` to link to one document of the Spec tab. */
export function documentSearch(key: string): string {
  return `?${new URLSearchParams({ [DOC_PARAM]: key }).toString()}`
}
