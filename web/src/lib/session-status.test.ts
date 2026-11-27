import { describe, expect, it } from 'vitest'
import { statusPill } from './session-status'

const progress = { reviewed: 3, total: 3 }

describe('statusPill', () => {
  it('says "Ready to send" and "Approved" in their tones', () => {
    expect(statusPill({ status: 'ready', progress, openComments: 0 })).toEqual({ label: 'Ready to send', dot: 'ok' })
    expect(statusPill({ status: 'approved', progress, openComments: 0 }).label).toBe('Approved')
  })

  it('says "Ready to copy" in a PR review and "Ready to send" in a development session or a test run', () => {
    expect(statusPill({ status: 'ready', progress, openComments: 0, kind: 'pr-review' }).label).toBe('Ready to copy')
    expect(statusPill({ status: 'ready', progress, openComments: 0, kind: 'code-review' }).label).toBe('Ready to send')
    expect(statusPill({ status: 'ready', progress, openComments: 0, kind: 'test-run' }).label).toBe('Ready to send')
  })

  it('says "Nothing to review" for a session without files', () => {
    expect(statusPill({ status: 'unreviewed', progress: { reviewed: 0, total: 0 }, openComments: 0 }).label).toBe('Nothing to review')
  })

  it('names "Updated since sent" with its open comments', () => {
    expect(statusPill({ status: 'updated', progress, openComments: 2 }).label).toBe('Updated since sent · 2 open comments')
  })
})

describe('"Changes sent" wording', () => {
  it('names the decision that was sent, never plain "Sent"', () => {
    const lastSend = { at: '2026-10-01T10:00:00.000Z', decision: 'request-changes' as const }
    expect(statusPill({ status: 'sent', progress, openComments: 0, lastSend }).label).toBe('Changes sent · Request changes')
    expect(statusPill({ status: 'sent', progress, openComments: 0, lastSend: { ...lastSend, decision: 'reject' } }).label).toBe('Changes sent · Reject')
    expect(statusPill({ status: 'sent', progress, openComments: 0 }).label).toBe('Changes sent')
  })

  it('does not call a sent Approve "Changes sent · Approve" when files are no longer all approved', () => {
    const lastSend = { at: '2026-10-01T10:00:00.000Z', decision: 'approve' as const }
    expect(statusPill({ status: 'sent', progress, openComments: 0, lastSend }).label).toBe('Changes sent · Approve, not all files approved')
  })
})
