import fs from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { E2E_STORE } from './store.ts'

/**
 * The test-run module end to end on the throwaway fixture store (see `playwright.config.ts`): toggle the list to Test runs → open the demo run →
 * it lands on Review, Full, on the first scenario → Grid and Full → Run details (a sheet, its section in the URL) → the old routes redirect →
 * the Send sheet with "Request changes" and an overall note → the feedback is saved and the sheet shows the `/scout-apply-review` command.
 */

const SESSION_ID = '20261021-1800-diffing-run-7e2a'
const OVERALL = 'Test-run smoke: the empty state needs a better message.'

const sessionDir = path.join(E2E_STORE, 'sessions', SESSION_ID)
const reviewDir = path.join(sessionDir, 'review')

interface SentSnapshot {
  kind: string
  decision: string
  comments: { body: string }[]
}

async function listDir(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(dir)
  } catch {
    return []
  }
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, 'utf8')) as T
}

test.describe.configure({ mode: 'serial' })

test.describe('test-run session', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    // Repeatable within one store: drop an earlier run's review state.
    await fs.rm(reviewDir, { recursive: true, force: true })
    page = await browser.newPage()
  })

  test.afterAll(async () => {
    await page.close()
  })

  test('opens the run on Review from Work filtered to tests', async () => {
    // The old Test runs list redirects to Work filtered to work that has tests.
    await page.goto('/t')
    await expect(page).toHaveURL(/\/\?filter=tests$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Work' })).toBeVisible()
    await expect(page.getByText('Loading work…')).toHaveCount(0, { timeout: 20_000 })
    await page.locator(`a[href$="/t/${SESSION_ID}"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`/t/${SESSION_ID}/review`))

  })

  test('Review is the whole page: one scenario in Full, a Grid of tiles, the result line and no tab strip', async () => {
    await page.goto(`/t/${SESSION_ID}/review`)
    await expect(page).toHaveURL(new RegExp(`/t/${SESSION_ID}/review/[\\w-]+`))
    const card = page.getByRole('article', { name: 'Happy path' })
    await expect(card).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
    await expect(page.locator('[data-slot="run-result"]')).toContainText(/pass/)

    // The media takes most of the height: at least 60% of the viewport.
    const area = await card.locator('[data-slot="evidence-area"]').boundingBox()
    const viewport = page.viewportSize()
    expect(area?.height ?? 0).toBeGreaterThanOrEqual((viewport?.height ?? 900) * 0.6 - 1)

    const toolbar = page.getByRole('toolbar', { name: 'Scenarios' })
    await toolbar.getByRole('button', { name: 'Grid' }).click()
    await expect(page).toHaveURL(/mode=grid/)
    await expect(page.getByRole('list', { name: 'All scenarios' })).toBeVisible()
    await page.getByRole('list', { name: 'All scenarios' }).getByRole('button', { name: 'Empty result', exact: true }).click()
    await expect(page.getByRole('article', { name: 'Empty result' })).toBeVisible()
    await expect(page).not.toHaveURL(/mode=grid/)
  })

  test('Run details is a sheet whose section is in the URL, and the old routes open it', async () => {
    await page.goto(`/t/${SESSION_ID}/review`)
    await page.getByRole('button', { name: /Run details/ }).click()
    const sheet = page.getByRole('dialog', { name: 'Run details' })
    await expect(sheet).toBeVisible()
    await expect(page).toHaveURL(/details=/)
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(sheet).toHaveCount(0)
    await expect(page).not.toHaveURL(/details=/)

    await page.goto(`/t/${SESSION_ID}/overview`)
    await expect(page).toHaveURL(new RegExp(`/t/${SESSION_ID}/review.*details=summary`))
    await expect(page.getByRole('dialog', { name: 'Run details' })).toBeVisible()
    await page.goto(`/t/${SESSION_ID}/logs`)
    await expect(page).toHaveURL(/details=logs/)
    await page.goto(`/t/${SESSION_ID}/submit`)
    await expect(page).toHaveURL(/send=1/)
    await expect(page.getByRole('dialog', { name: 'Send review' })).toBeVisible()
  })

  test('sends "Request changes" with an overall note from the Send sheet and shows the pending command', async () => {
    await page.goto(`/t/${SESSION_ID}/review`)
    await page.getByRole('button', { name: /^Send/ }).click()
    const sheet = page.getByRole('dialog', { name: 'Send review' })
    await expect(sheet).toBeVisible()

    // The decision, worded for a test run: no PR description, no Reject, and no summary repeat (it is in Run details).
    await expect(sheet.getByRole('radio', { name: /^Approve/ })).toBeVisible()
    await expect(sheet.getByRole('radio', { name: /^Reject/ })).toHaveCount(0)
    await expect(sheet.getByRole('region', { name: 'Run summary' })).toHaveCount(0)
    await expect(sheet.getByRole('region', { name: 'PR description' })).toHaveCount(0)

    await sheet.getByRole('radio', { name: /^Request changes/ }).click()
    await expect(sheet.getByRole('radio', { name: /^Request changes/ })).toHaveAttribute('aria-checked', 'true')
    await sheet.getByRole('textbox', { name: 'Overall feedback' }).fill(OVERALL)

    await sheet.getByRole('button', { name: 'Send to current session' }).click()

    const pending = sheet.getByRole('region', { name: 'Feedback pending' })
    await expect(pending).toBeVisible()
    await expect(pending.getByText('/scout-apply-review').first()).toBeVisible()
  })

  test('wrote the test-run snapshot and its markdown to disk', async () => {
    const sentDir = path.join(reviewDir, 'sent')
    const sent = await listDir(sentDir)
    expect(sent.some((name) => name.endsWith('.json'))).toBe(true)
    expect(sent.some((name) => name.endsWith('.md'))).toBe(true)
    // A test run has no diff to attach.
    expect(sent.some((name) => name.endsWith('.patch'))).toBe(false)

    const json = sent.filter((name) => name.endsWith('.json')).sort().at(-1) ?? ''
    const snapshot = await readJson<SentSnapshot>(path.join(sentDir, json))
    expect(snapshot).toMatchObject({ kind: 'test-run', decision: 'request-changes' })
    expect(snapshot.comments.map((comment) => comment.body)).toContain(OVERALL)
    const markdown = await fs.readFile(path.join(sentDir, json.replace(/\.json$/, '.md')), 'utf8')
    expect(markdown).toContain(OVERALL)
    expect(markdown).toContain(`/t/${SESSION_ID}/review`)
  })
})
