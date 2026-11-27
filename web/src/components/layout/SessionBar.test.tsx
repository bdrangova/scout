import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { commentFixture, reviewFixture, SESSION_ID, sessionDetailFixture } from '@/test/fixtures'
import { makePrReport } from '@scout/shared/testing/pr-review'
import { makeManifest } from '@scout/shared/testing/fixtures'
import { renderShell } from '@/test/render-shell'

const FILES = sessionDetailFixture.tree.files

describe('SessionBar', () => {
  beforeEach(() => window.localStorage.clear())

  it('has the Scout menu first, then the title and the tabs, then progress, Send and its More actions caret (no theme switch, no shortcuts button)', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/spec`, { send: true })
    const scout = within(bar).getByRole('button', { name: 'Scout menu' })
    const title = within(bar).getByRole('button', { name: `${sessionDetailFixture.manifest.title}, session details` })
    const tabs = within(bar).getByRole('navigation', { name: 'Sections' })
    const progress = within(bar).getByRole('region', { name: 'Review progress' })
    const send = within(bar).getByRole('button', { name: /^Send/ })
    const more = within(bar).getByRole('button', { name: 'More actions' })
    // From 1024px the rail's edge handle hides and shows the rail: no toggle in the bar, no back button (Work is in the Scout menu).
    expect(within(bar).queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()
    // The Scout mark is the one way back to Work.
    expect(within(bar).getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/')
    expect(within(bar).queryByRole('group', { name: 'Colour theme' })).not.toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: /^Theme:/ })).not.toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument()
    const order = [scout, title, tabs, progress, send, more]
    for (let index = 1; index < order.length; index += 1) {
      expect(order[index - 1]!.compareDocumentPosition(order[index]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('shows the rail toggle in the bar below 1024px, where the rail is a drawer', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ matches: false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }),
    )
    const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
    const toggle = within(bar).getByRole('button', { name: 'Show sidebar' })
    expect(toggle).not.toHaveAttribute('title')
    await userEvent.setup().hover(toggle)
    expect(await screen.findByText('Show sidebar', { selector: '[data-slot="tooltip-content"]' }, { timeout: 2000 })).toHaveTextContent('Show sidebarB')
    expect(bar.querySelector('[data-slot="edge-handle"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()
    vi.restoreAllMocks()
  })

  it('carries the title with its first ticket, the progress and the status', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`)
    const title = within(bar).getByRole('button', { name: `${sessionDetailFixture.manifest.title}, session details` })
    expect(title).toHaveTextContent(sessionDetailFixture.manifest.title)
    expect(title).toHaveTextContent(sessionDetailFixture.manifest.tickets[0]!.key)
    expect(within(bar).getByRole('region', { name: 'Review progress' })).toHaveTextContent('0 of 6 reviewed')
    // The status is not a chip on the bar any more: a hidden live region keeps it announced, and the details popover shows it.
    expect(within(bar).getByRole('status')).toHaveTextContent(/\S/)
    expect(bar.querySelector('[data-slot="bar-status"]')).toBeNull()
  })

  it('makes the title the first segment of the one control that holds the tabs', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`)
    const control = bar.querySelector('[data-slot="title-tabs"]')
    expect(control).not.toBeNull()
    expect(within(control as HTMLElement).getByRole('button', { name: `${sessionDetailFixture.manifest.title}, session details` })).toBeInTheDocument()
    expect(within(control as HTMLElement).getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it('shows the status first in the details, with the reviewed, approved, rejected and commented counts', async () => {
    const approved = FILES.slice(0, 2).map((file) => [file.path, { verdict: 'approved' as const, fingerprint: file.fingerprint, viewed: true }] as const)
    const { bar } = renderShell(`/s/${SESSION_ID}/files`, { review: reviewFixture({ files: Object.fromEntries(approved) }) })
    fireEvent.click(within(bar).getByRole('button', { name: `${sessionDetailFixture.manifest.title}, session details` }))
    const details = await screen.findByRole('group', { name: 'Tickets' })
    const popover = details.closest('[data-slot="session-details"]') as HTMLElement
    expect(popover.firstElementChild).toContainElement(popover.querySelector('[data-slot="bar-status"]'))
    expect(popover.querySelector('[data-slot="bar-status"]')).toHaveTextContent('In progress')
    expect(popover.querySelector('[data-slot="status-counts"]')).toHaveTextContent('2/622 approved00 rejected00 commented')
  })

  it('opens every ticket, the repository and the branches from the title', async () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`)
    expect(screen.queryByRole('group', { name: 'Tickets' })).not.toBeInTheDocument()
    fireEvent.click(within(bar).getByRole('button', { name: `${sessionDetailFixture.manifest.title}, session details` }))
    const details = await screen.findByRole('group', { name: 'Tickets' })
    expect(details).toBeInTheDocument()
    expect(screen.getByText(sessionDetailFixture.manifest.title, { selector: 'h2' })).toBeInTheDocument()
  })

  it('has Spec, Changes and Evidence tabs with their counts, and no Extras, Journal, Blueprint or Submit tab', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`)
    const tabs = within(bar).getByRole('navigation', { name: 'Sections' })
    const links = within(tabs).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(['Spec 2', 'Changes 6', 'Evidence 2'])
    expect(within(tabs).getByRole('link', { name: 'Changes 6' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Spec 2' })).toHaveTextContent('Spec2')
  })

  it('counts every document in the Spec tab: sources, extras and the agent notes document', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/spec`, { detail: { ...sessionDetailFixture, journalCount: 3 } })
    expect(within(bar).getByRole('link', { name: /^Spec \d+$/ })).toBeInTheDocument()
    expect(within(bar).queryByRole('link', { name: /Journal|Extras/ })).not.toBeInTheDocument()
  })

  it('offers no Swipe / Grid in the bar on Spec: the page has its own Grid | Full switch', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
    expect(within(bar).queryByRole('group', { name: 'Review mode' })).not.toBeInTheDocument()
  })

  it('shows section counts only when there is something, Changes always', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`, { detail: { ...sessionDetailFixture, spec: [], extras: [], tree: { ...sessionDetailFixture.tree, files: [] } } })
    expect(within(bar).getByRole('link', { name: 'Changes 0' })).toHaveTextContent('Changes0')
    expect(within(bar).getByRole('link', { name: 'Spec' })).toHaveTextContent(/^Spec$/)
  })

  describe('the Send button', () => {
    const approvedAll = Object.fromEntries(FILES.map((file) => [file.path, { verdict: 'approved' as const, fingerprint: file.fingerprint, viewed: true }]))
    const open = commentFixture('c1', { kind: 'file', ref: FILES[0]?.path ?? null }, 'Fix this')

    it('counts the open comments', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { send: true, review: reviewFixture({ comments: [open] }) })
      const send = within(bar).getByRole('button', { name: 'Send, 1 item' })
      expect(send).toHaveTextContent('Send1')
      expect(send).toHaveAttribute('aria-expanded', 'false')
    })

    it('turns green with a check when the review is ready, and tells assistive technology', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { send: true, review: reviewFixture({ files: approvedAll }) })
      const send = within(bar).getByRole('button', { name: 'Send, ready to send' })
      expect(send).toHaveAttribute('data-signal', 'ready')
      expect(send).toHaveClass('bg-st-ready')
      expect(send.querySelector('svg')).toHaveClass('lucide-check')
    })

    it('opens and closes the sheet, which lives in the URL', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { send: true })
      expect(screen.queryByRole('dialog', { name: 'Send review' })).not.toBeInTheDocument()
      fireEvent.click(within(bar).getByRole('button', { name: /^Send/ }))
      expect(screen.getByRole('dialog', { name: 'Send review' })).toBeInTheDocument()
      expect(within(bar).getByRole('button', { name: /^Send/ })).toHaveAttribute('aria-expanded', 'true')
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog', { name: 'Send review' })).not.toBeInTheDocument()
    })

    it('is on a test run too, which has no Submit tab and no section tabs', () => {
      const { bar } = renderShell(`/t/${SESSION_ID}/review`, { kind: 'test-run', send: true })
      expect(within(bar).getByRole('button', { name: /^Send/ })).toBeInTheDocument()
      expect(within(bar).queryByRole('link', { name: /^Submit/ })).not.toBeInTheDocument()
      expect(within(bar).queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
    })

    it('shows a test run its result line in plain text', () => {
      const { bar } = renderShell(`/t/${SESSION_ID}/review`, { kind: 'test-run', send: true })
      const line = bar.querySelector('[data-slot="run-result"]')
      expect(line?.textContent).toMatch(/\d+ (pass|fail|gap|blocked)/)
    })
  })

  describe('the title popover', () => {
    const openTitle = async (bar: HTMLElement, title: string) => {
      fireEvent.click(within(bar).getByRole('button', { name: `${title}, session details` }))
      return screen.findByRole('group', { name: 'Tickets' })
    }

    it('lists every ticket, the repository, the diff stats and both branches', async () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
      const tickets = await openTitle(bar, sessionDetailFixture.manifest.title)
      expect(within(tickets).getAllByText(/^[A-Z]+-\d+$/)).toHaveLength(sessionDetailFixture.manifest.tickets.length)
      expect(screen.getByLabelText('Repository qbdvision')).toBeInTheDocument()
      expect(screen.getByText('+2,556')).toBeInTheDocument()
      expect(screen.getByText('into')).toBeInTheDocument()
      expect(screen.getByText('from')).toBeInTheDocument()
      expect(screen.getByTitle(/^Base branch/)).toHaveTextContent('origin/main')
    })

    it('closes with Escape, also from a ticket link inside it', async () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
      const tickets = await openTitle(bar, sessionDetailFixture.manifest.title)
      const link = within(tickets).getAllByRole('link')[0]
      if (!link) throw new Error('the fixture has a ticket with a link')
      link.focus()
      fireEvent.keyDown(link, { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('group', { name: 'Tickets' })).not.toBeInTheDocument())
    })

    it('warns, with a dot on the title, when the repository is on another branch than the session was published on', async () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`, { detail: { ...sessionDetailFixture, tree: { ...sessionDetailFixture.tree, branch: 'other-branch' } } })
      expect(within(bar).getByTitle('Branch changed')).toBeInTheDocument()
      await openTitle(bar, sessionDetailFixture.manifest.title)
      expect(screen.getByText('Branch changed')).toBeInTheDocument()
    })

    it('shows a test run its feature and area and its checkout', async () => {
      const { bar } = renderShell(`/t/${SESSION_ID}/review`, { kind: 'test-run' })
      await openTitle(bar, 'Demo feature test run')
      expect(screen.getByText('f · a')).toBeInTheDocument()
      expect(screen.getByLabelText('Checkout qbdvision')).toHaveTextContent('qbdvision')
      expect(screen.queryByText('into')).not.toBeInTheDocument()
    })
  })

  describe('the progress', () => {
    const verdict = (index: number, value: 'approved' | 'rejected') => {
      const file = FILES[index]
      if (!file) throw new Error('fixture too small')
      return [file.path, { verdict: value, fingerprint: file.fingerprint, viewed: true }] as const
    }

    it('starts empty with nothing reviewed: one short count, a thin line and the breakdown for assistive technology', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`)
      const progress = within(bar).getByRole('region', { name: 'Review progress' })
      expect(progress).toHaveTextContent('0 of 6 reviewed')
      expect(progress).toHaveTextContent('0 approved · 0 rejected · 0 commented')
      // Nothing else is boxed: no bar, no three-count pill in the region.
      expect(within(progress).queryByRole('img')).not.toBeInTheDocument()
      expect(bar.querySelector('[data-slot="verdict-bar"]')).toHaveClass('h-1')
    })

    it('splits the line by verdict and counts open comments as commented', () => {
      const comment = commentFixture('c1', { kind: 'file', ref: FILES[2]?.path ?? null }, 'Hmm')
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`, { review: reviewFixture({ files: Object.fromEntries([verdict(0, 'approved'), verdict(1, 'rejected')]), comments: [comment] }) })
      const progress = within(bar).getByRole('region', { name: 'Review progress' })
      expect(progress).toHaveTextContent('3 of 6 reviewed')
      expect(progress).toHaveTextContent('1 approved · 1 rejected · 1 commented')
      expect(bar.querySelectorAll('[data-slot="verdict-bar"] > i')).toHaveLength(3)
    })

    it('gives the breakdown in its tooltip', async () => {
      const comment = commentFixture('c1', { kind: 'file', ref: FILES[2]?.path ?? null }, 'Hmm')
      const { bar } = renderShell(`/s/${SESSION_ID}/spec`, { review: reviewFixture({ files: Object.fromEntries([verdict(0, 'approved'), verdict(1, 'rejected')]), comments: [comment] }) })
      await userEvent.setup().hover(within(bar).getByRole('region', { name: 'Review progress' }))
      expect(await screen.findByText('1 approved · 1 rejected · 1 commented', { selector: '[data-slot="tooltip-content"]' }, { timeout: 2000 })).toBeInTheDocument()
    })

    it('is the same on every page', () => {
      for (const path of [`/s/${SESSION_ID}/files`, `/s/${SESSION_ID}/evidence`]) {
        const { bar } = renderShell(path)
        expect(within(bar).getByRole('region', { name: 'Review progress' })).toHaveTextContent('0 of 6 reviewed')
        cleanup()
      }
    })
  })

  it('has no Swipe / Grid in the bar on Changes: the page has its own Diagram | Grid | File switch', () => {
    const files = renderShell(`/s/${SESSION_ID}/files/a.ts?mode=grid`)
    expect(within(files.bar).queryByRole('group', { name: 'Review mode' })).not.toBeInTheDocument()
  })

  it('has no Swipe / Grid in the bar on a test run: the Review page has its own Grid | Full switch', () => {
    for (const section of ['review/s2-fail?mode=grid', 'review']) {
      const { bar } = renderShell(`/t/${SESSION_ID}/${section}`, { kind: 'test-run' })
      expect(within(bar).queryByRole('group', { name: 'Review mode' })).not.toBeInTheDocument()
      cleanup()
    }
  })

  it('has no Swipe / Grid on the other pages', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/evidence`)
    expect(within(bar).queryByRole('group', { name: 'Review mode' })).not.toBeInTheDocument()
  })

  it('announces the save state without a visible gap while idle', () => {
    const idle = renderShell(`/s/${SESSION_ID}/files`)
    expect(idle.bar.querySelector('[aria-live]')).toHaveTextContent('')
  })

  it('says Not saved when the autosave failed', () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`, { saveStatus: 'error' })
    expect(bar.querySelector('[aria-live]')).toHaveTextContent('Not saved')
  })

  it('holds Mark as done, a separator, Archive then Delete in the More actions menu, the caret of the Send button (no Skills, Shortcuts or Theme)', async () => {
    const { bar } = renderShell(`/s/${SESSION_ID}/files`, { send: true })
    expect(screen.queryByRole('menuitem', { name: 'Archive session' })).not.toBeInTheDocument()
    // One split control: Send and the caret sit together, and there is no separate "…" button.
    const split = bar.querySelector('[data-slot="send-split"]') as HTMLElement
    expect(within(split).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Send', 'More actions'])
    fireEvent.click(within(bar).getByRole('button', { name: 'More actions' }))
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    expect(items).toEqual(['Mark as done', 'Archive session', 'Delete session…'])
    expect(within(screen.getByRole('menu')).getAllByRole('separator')).toHaveLength(1)
    expect(items).not.toContain('Skills')
    expect(items.some((text) => text?.startsWith('Keyboard shortcuts'))).toBe(false)
    expect(items).not.toEqual(expect.arrayContaining(['Light', 'Dark', 'System']))
  })

  it('says Ready to send in the bar of a development session that is fully reviewed (a PR review says Ready to copy, see status-tone.test)', () => {
    const approvedAll = Object.fromEntries(FILES.map((file) => [file.path, { verdict: 'approved' as const, fingerprint: file.fingerprint, viewed: true }]))
    const { bar } = renderShell(`/s/${SESSION_ID}/files`, { review: reviewFixture({ files: approvedAll }) })
    expect(within(bar).getByRole('status')).toHaveTextContent('Ready to send')
  })

  describe('a PR review', () => {
    const report = makePrReport(sessionDetailFixture.tree)
    const overview: NonNullable<typeof report.overview> = {
      summary: ['It adds a reason.'],
      tags: ['feature'],
      title: 'Reject with a reason',
      description: '',
      author: 'mira',
      headRef: 'feature/reject',
      baseRef: 'main',
      labels: [],
      draft: false,
      openedAt: '2026-10-25T14:20:00.000Z',
      commits: 1,
      tickets: [],
    }
    const detailWith = (prReview: typeof report) => ({ ...sessionDetailFixture, manifest: makeManifest({ kind: 'pr-review' }), prReview })
    const tabNames = (bar: HTMLElement) => within(within(bar).getByRole('navigation', { name: 'Sections' })).getAllByRole('link').map((link) => link.getAttribute('aria-label'))

    it('has Summary, Changes and Findings and the same Send button', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { kind: 'pr-review', send: true, detail: detailWith({ ...report, overview }) })
      expect(tabNames(bar)).toEqual(['Summary', 'Changes 6', `Findings ${report.findings.length}`])
      // Nothing is sent from a PR review: its button and sheet say they copy.
      const copy = within(bar).getByRole('button', { name: /^Copy review comments/ })
      expect(copy).toHaveTextContent('Copy')
      expect(within(bar).queryByRole('button', { name: /^Send/ })).not.toBeInTheDocument()
      fireEvent.click(copy)
      expect(screen.getByRole('dialog', { name: 'Copy review comments' })).toBeInTheDocument()
      expect(within(bar).getByRole('region', { name: 'Review progress' })).toBeInTheDocument()
    })

    it('has status items, a separator, Archive PR review, then Delete PR review… in the More actions menu', async () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { kind: 'pr-review', detail: detailWith(report) })
      fireEvent.click(within(bar).getByRole('button', { name: 'More actions' }))
      const items = (await screen.findAllByRole('menuitem', undefined)).map((item) => item.textContent)
      expect(items.slice(-2)).toEqual(['Archive PR review', 'Delete PR review…'])
      expect(items.length).toBeGreaterThan(2)
      expect(within(screen.getByRole('menu')).getAllByRole('separator')).toHaveLength(1)
    })

    it('hides the Summary tab when there is no summary', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { kind: 'pr-review', send: true, detail: detailWith(report) })
      expect(tabNames(bar)).toEqual(['Changes 6', `Findings ${report.findings.length}`])
    })
  })

  describe('PR tab', () => {
    const pr = { number: 482, url: 'https://github.com/acme/app/pull/482', title: 'Add trial bar', state: 'open', baseRef: 'main', headRef: 'trial', updatedAt: '2026-10-01T10:00:00.000Z' } as const

    it('is absent without a PR', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`)
      expect(within(bar).queryByRole('link', { name: /Pull request/ })).not.toBeInTheDocument()
    })

    it('is an external link after the section tabs, not part of the section links or the active tab', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { detail: { ...sessionDetailFixture, pr } })
      const tabs = within(bar).getByRole('navigation', { name: 'Sections' })
      const links = within(tabs).getAllByRole('link')
      expect(links.at(-1)).toBe(within(tabs).getByRole('link', { name: 'Pull request #482, open, opens on GitHub' }))
      const link = links.at(-1)!
      expect(link).toHaveAttribute('href', pr.url)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      expect(link).toHaveAttribute('title', 'Add trial bar (#482, open)')
      expect(link).not.toHaveAttribute('aria-current')
      expect(link).toHaveTextContent(/^PR #482$/)
    })

    it.each(['draft', 'merged', 'closed'] as const)('names the %s state without colour', (state) => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { detail: { ...sessionDetailFixture, pr: { ...pr, state } } })
      expect(within(bar).getByRole('link', { name: `Pull request #482, ${state}, opens on GitHub` })).toHaveAttribute('title', `Add trial bar (#482, ${state})`)
    })

    it('renders nothing for a URL that is not a GitHub pull URL', () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { detail: { ...sessionDetailFixture, pr: { ...pr, url: 'https://evil.example/acme/app/pull/482' } } })
      expect(within(bar).queryByRole('link', { name: /Pull request/ })).not.toBeInTheDocument()
    })

    it('is also in the overflow menu for narrow bars', async () => {
      const { bar } = renderShell(`/s/${SESSION_ID}/files`, { detail: { ...sessionDetailFixture, pr } })
      fireEvent.click(within(bar).getByRole('button', { name: 'More actions' }))
      const item = await screen.findByRole('menuitem', { name: /PR #482 on GitHub/ })
      expect(item).toHaveAttribute('href', pr.url)
      expect(item).toHaveClass('min-[521px]:hidden')
    })
  })
})
