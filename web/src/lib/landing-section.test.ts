import type { CodeReviewDetail, Review } from '@scout/shared'
import { describe, expect, it } from 'vitest'
import { commentFixture, resolutionsFixture, reviewFixture, sessionDetailFixture, withChangedFile } from '@/test/fixtures'
import { landingSection } from './landing-section'

const files = sessionDetailFixture.tree.files
const detail = sessionDetailFixture
const without = (patch: Partial<CodeReviewDetail>): CodeReviewDetail => ({ ...detail, ...patch })

function judged(verdict: 'approved' | 'rejected', count = files.length): Review['files'] {
  return Object.fromEntries(files.slice(0, count).map((file) => [file.path, { verdict, fingerprint: file.fingerprint, viewed: true }]))
}
const comment = (id: string, kind: 'spec' | 'extra' | 'evidence' | 'file' | 'overall', ref: string | null, patch = {}) =>
  commentFixture(id, { kind, ref }, 'note', patch)

describe('landingSection', () => {
  describe('not submitted yet', () => {
    it('opens files even when spec, extras and evidence have content', () => {
      expect(landingSection(detail, reviewFixture())).toBe('files')
      expect(landingSection(without({ spec: [], extras: [], evidence: [] }), reviewFixture())).toBe('files')
    })

    it('handles a session without files', () => {
      expect(landingSection(without({ tree: { ...detail.tree, files: [] } }), reviewFixture())).toBe('files')
    })

    it('opens files for a partial review, a comment on a file or on spec/extras/evidence, or a decision alone', () => {
      expect(landingSection(detail, reviewFixture({ files: judged('approved', 2) }))).toBe('files')
      expect(landingSection(detail, reviewFixture({ comments: [comment('c1', 'file', files[0]?.path ?? '')], nextCommentId: 2 }))).toBe('files')
      expect(landingSection(detail, reviewFixture({ comments: [comment('c1', 'spec', 'jira.md')], nextCommentId: 2 }))).toBe('files')
      expect(landingSection(detail, reviewFixture({ comments: [comment('c1', 'evidence', 'trial-bar.png')], nextCommentId: 2 }))).toBe('files')
      expect(landingSection(detail, reviewFixture({ overall: { decision: 'approve' } }))).toBe('files')
    })

    it('opens files when a verdict went stale (the file changed)', () => {
      const review = reviewFixture({ files: judged('approved') })
      expect(landingSection(withChangedFile(detail, files[0]?.path ?? ''), review)).toBe('files')
    })
  })

  describe('every file reviewed', () => {
    it('opens submit', () => {
      expect(landingSection(detail, reviewFixture({ files: judged('approved') }))).toBe('submit')
      expect(landingSection(detail, reviewFixture({ files: judged('rejected') }))).toBe('submit')
    })

    it('counts a commented file as reviewed', () => {
      const rest = Object.fromEntries(Object.entries(judged('approved')).slice(1))
      const review = reviewFixture({ files: rest, comments: [comment('c1', 'file', files[0]?.path ?? '')], nextCommentId: 2 })
      expect(landingSection(detail, review)).toBe('submit')
    })
  })

  describe('already sent', () => {
    const sent = { at: '2026-09-27T00:00:00.000Z', decision: 'request-changes' as const }

    it('opens submit when nothing is open and nothing changed', () => {
      expect(landingSection(detail, reviewFixture({ files: judged('rejected', 2), sent }))).toBe('submit')
    })

    it('opens files again when a sent file changed since', () => {
      const review = reviewFixture({ files: judged('approved'), sent })
      expect(landingSection(withChangedFile(detail, files[0]?.path ?? ''), review)).toBe('files')
    })

    it('opens files when open comments remain after the send', () => {
      const review = reviewFixture({ files: judged('approved', 2), sent, comments: [comment('c1', 'file', files[0]?.path ?? '')], nextCommentId: 2 })
      expect(landingSection(detail, review)).toBe('files')
    })

    it('opens submit when the agent resolved the comments before the send', () => {
      const review = reviewFixture({ files: judged('approved', 2), sent, comments: [comment('c1', 'file', files[0]?.path ?? '')], nextCommentId: 2 })
      const resolutions = resolutionsFixture({ c1: { status: 'resolved', note: 'done', at: '2026-09-26T00:00:00.000Z', files: [] } })
      expect(landingSection(detail, review, resolutions)).toBe('submit')
    })
  })
})
