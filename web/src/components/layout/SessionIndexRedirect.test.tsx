import type { SessionDetail } from '@scout/shared'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionLayout } from '@/pages/SessionLayout'
import { commentFixture, reviewFixture, reviewResponseFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { mockReviewApi, urlOf } from '@/test/mock-api'
import { stubEventSource } from '@/test/mock-event-source'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { SessionIndexRedirect } from './SessionIndexRedirect'

function Page({ name }: { name: string }) {
  const { pathname, search } = useLocation()
  return <p>{`${name} page at ${pathname}${search}`}</p>
}

function renderIndex(review = reviewFixture(), detail: SessionDetail = sessionDetailFixture) {
  stubEventSource()
  const api = mockReviewApi(reviewResponseFixture(review))
  const base = api.fetchMock.getMockImplementation()
  api.fetchMock.mockImplementation(async (input, init) => {
    if ((init?.method ?? 'GET') === 'GET' && urlOf(input).endsWith(`/sessions/${SESSION_ID}`)) {
      return new Response(JSON.stringify(detail), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return base ? base(input, init) : new Response('{}', { status: 404 })
  })
  render(
    <ThemeProvider defaultTheme="light">
      <MemoryRouter initialEntries={[`/s/${SESSION_ID}`]}>
        <Routes>
          <Route path="/s/:id" element={<SessionLayout />}>
            <Route index element={<SessionIndexRedirect />} />
            {['spec', 'evidence', 'files'].map((name) => (
              <Route key={name} path={name} element={<Page name={name} />} />
            ))}
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('SessionIndexRedirect', () => {
  beforeEach(() => window.localStorage.clear())
  afterAll(() => vi.unstubAllGlobals())

  it('opens an untouched session on its files, replacing the index entry', async () => {
    renderIndex()
    expect(await screen.findByText(`files page at /s/${SESSION_ID}/files`)).toBeInTheDocument()
  })

  it('waits for the review before choosing (no other page shows first)', async () => {
    renderIndex(reviewFixture({ comments: [commentFixture('c1', { kind: 'extra', ref: 'architecture.md' }, 'x')], nextCommentId: 2 }))
    expect(screen.queryByText(/ page at /)).not.toBeInTheDocument()
    expect(await screen.findByText(`files page at /s/${SESSION_ID}/files`)).toBeInTheDocument()
    expect(screen.queryByText(/^spec page/)).not.toBeInTheDocument()
  })

  it('opens the Changes tab with the Send sheet open once every file is approved', async () => {
    const files = Object.fromEntries(sessionDetailFixture.tree.files.map((file) => [file.path, { verdict: 'approved' as const, fingerprint: file.fingerprint, viewed: true }]))
    renderIndex(reviewFixture({ files }))
    expect(await screen.findByText(`files page at /s/${SESSION_ID}/files?send=1`)).toBeInTheDocument()
  })
})
