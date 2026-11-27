import fs from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { E2E_STORE } from './store.ts'

/**
 * Smoke test of the whole review loop against a throwaway copy of the fixture store (built into
 * `E2E_STORE` by `global-setup.ts`; a live git working tree in `<store>/repos/trial-app`), on the
 * test's own servers (see `playwright.config.ts`):
 * list → approve → reject with a comment → autosave survives a reload → a file edited on disk shows
 * up live → submit → the feedback is saved and the page shows the `/scout-apply-review` command (Scout starts
 * no agent). It resets the f1a0 session's review state first and restores `src/app.ts` afterwards.
 * `fixtures/store` is never touched.
 */

const SESSION_ID = '20260926-1200-qi-15472-trial-bar-f1a0'
const FIRST_FILE = 'README.md'
const SECOND_FILE = 'package-lock.json'
const THIRD_FILE = 'src/app.ts'
const TOTAL_FILES = 12
const REJECT_COMMENT = 'Smoke test: the lockfile change needs an explanation.'
const LIVE_EDIT_LINE = '\n// smoke test: edited on disk\n'
const FINGERPRINT_RE = /^[0-9a-f]{16}$/
/** Watcher debounce (300 ms) plus some slack. */
const WATCHER_SETTLE_MS = 800
const LIVE_UPDATE_TIMEOUT_MS = 20_000

const reviewDir = path.join(E2E_STORE, 'sessions', SESSION_ID, 'review')
const fixtureRepo = path.join(E2E_STORE, 'repos', 'trial-app')
const appTsPath = path.join(fixtureRepo, THIRD_FILE)

interface ReviewFile {
  files: Record<string, { verdict: string; fingerprint: string | null }>
  comments: { id: string; target: { kind: string; ref?: string }; body: string; sentAt: string | null }[]
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, 'utf8')) as T
}

async function listDir(dir: string): Promise<string[]> {
  try {
    return await fs.readdir(dir)
  } catch {
    return []
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** The bar's progress region, which reads `2 of 12 reviewed` (`2/12` on a narrow bar). */
function headerProgress(page: Page) {
  return page.getByRole('region', { name: 'Review progress' })
}

/** The Send sheet over the current page (`?send=1`, which `/submit` redirects to). */
function sendSheet(page: Page) {
  return page.getByRole('dialog', { name: 'Send review' })
}

/** The diff totals named beside the timeline in the bottom bar (`Full diff 12 files +2,154 −2,010`). */
function headerAdditions(page: Page) {
  return page.getByTestId('scope-name')
}

test.describe.configure({ mode: 'serial' })

/**
 * Leaves "Request changes" chosen. A rejected file makes the Send sheet suggest it by itself, and clicking the chosen
 * card would undo it, so the click only happens when the suggestion did not arrive.
 */
async function chooseRequestChanges(page: Page): Promise<void> {
  const radio = page.getByRole('radio', { name: 'Request changes' })
  await expect(radio).toBeVisible()
  const suggested = await expect(radio)
    .toHaveAttribute('aria-checked', 'true', { timeout: 2000 })
    .then(() => true, () => false)
  if (!suggested) await radio.click()
  await expect(radio).toHaveAttribute('aria-checked', 'true')
}

test.describe('review loop smoke', () => {
  let page: Page
  let originalAppTs: string | null = null

  test.beforeAll(async ({ browser }) => {
    await fs.rm(reviewDir, { recursive: true, force: true })
    // Give the store and repo watchers a moment to notice before the first request.
    await sleep(WATCHER_SETTLE_MS)
    page = await browser.newPage()
  })

  test.afterAll(async () => {
    if (originalAppTs !== null) await fs.writeFile(appTsPath, originalAppTs)
    await page.close()
  })

  test('opens the session from the list', async () => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Work' })).toBeVisible()

    await expect(page.getByText('Loading work…')).toHaveCount(0, { timeout: 20_000 })
    // The session hangs off its branch row as a chip; with many sessions on one branch it sits in the row's "+N" menu.
    const chip = page.locator(`a[href$="/s/${SESSION_ID}"]`)
    await expect(async () => {
      if (await chip.isVisible()) return
      for (const more of await page.getByRole('button', { name: /more sessions$/ }).all()) {
        await more.click()
        if (await chip.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)) return
        await page.keyboard.press('Escape')
      }
      throw new Error('the session chip is not on the Work page')
    }).toPass({ timeout: 20_000 })
    await chip.click()
    // An untouched session opens on Changes, the first thing to review.
    await expect(page).toHaveURL(new RegExp(`/s/${SESSION_ID}/files`))
    await page.goto(`/s/${SESSION_ID}/files?mode=swipe`)
    await expect(page.getByRole('article', { name: FIRST_FILE })).toBeVisible()
    await expect(page.getByText(`file 1 of ${TOTAL_FILES}`)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Review progress' })).toContainText(`of ${TOTAL_FILES} reviewed`)
  })

  test('approves the first card', async () => {
    const card = page.getByRole('article', { name: FIRST_FILE })
    await card.getByRole('button', { name: 'Approve' }).click()

    await expect(headerProgress(page)).toContainText(`1 of ${TOTAL_FILES} reviewed`)
    // Approving advances the deck to the next unreviewed file.
    await expect(page.getByRole('article', { name: SECOND_FILE })).toBeVisible()
  })

  test('rejects the second card with a comment', async () => {
    const card = page.getByRole('article', { name: SECOND_FILE })
    await card.getByRole('button', { name: 'Reject' }).click()
    await expect(card.getByText('Rejecting · add a comment')).toBeVisible()

    const box = card.getByLabel(`Why reject ${SECOND_FILE}?`)
    await box.fill(REJECT_COMMENT)
    await card.getByRole('button', { name: 'Comment & Reject' }).click()

    await expect(headerProgress(page)).toContainText(`2 of ${TOTAL_FILES} reviewed`)
  })

  test('keeps the verdicts across a reload (autosave)', async () => {
    const reviewPath = path.join(reviewDir, 'review.json')
    await expect
      .poll(async () => {
        try {
          const review = await readJson<ReviewFile>(reviewPath)
          return review.files[SECOND_FILE]?.verdict ?? null
        } catch {
          return null
        }
      })
      .toBe('rejected')

    await page.reload()
    await expect(headerProgress(page)).toContainText(`2 of ${TOTAL_FILES} reviewed`)

    const review = await readJson<ReviewFile>(reviewPath)
    const judged = Object.values(review.files).filter((file) => file.verdict !== 'none')
    expect(judged.filter((file) => file.verdict === 'approved')).toHaveLength(1)
    expect(judged.filter((file) => file.verdict === 'rejected')).toHaveLength(1)
    for (const file of judged) expect(file.fingerprint).toMatch(FINGERPRINT_RE)
    expect(review.files[FIRST_FILE]?.verdict).toBe('approved')
    expect(review.files[SECOND_FILE]?.verdict).toBe('rejected')
    expect(review.comments).toHaveLength(1)
    expect(review.comments[0]).toMatchObject({ target: { kind: 'file', ref: SECOND_FILE }, body: REJECT_COMMENT, sentAt: null })
  })

  test('shows a file edited on disk without a reload', async () => {
    // After the reject the deck sits on the third file.
    const card = page.getByRole('article', { name: THIRD_FILE })
    await expect(card).toBeVisible()
    const additionsBefore = await headerAdditions(page).innerText()

    originalAppTs = await fs.readFile(appTsPath, 'utf8')
    await fs.writeFile(appTsPath, originalAppTs + LIVE_EDIT_LINE)

    const toast = page.getByText(/changed on disk/)
    const changedChip = card.getByRole('status').filter({ hasText: 'changed just now' })
    await expect(toast.or(changedChip).first()).toBeVisible({ timeout: LIVE_UPDATE_TIMEOUT_MS })
    await expect(headerAdditions(page)).not.toHaveText(additionsBefore, { timeout: LIVE_UPDATE_TIMEOUT_MS })
    // The edit touched an unreviewed file; the progress is unchanged.
    await expect(headerProgress(page)).toContainText(`2 of ${TOTAL_FILES} reviewed`)
  })

  test('submits with "Request changes" and shows the pending command', async () => {
    // The old Submit route opens Changes with the Send sheet over it.
    await page.goto(`/s/${SESSION_ID}/submit`)
    await expect(page).toHaveURL(new RegExp(`/s/${SESSION_ID}/files(/.*)?\\?.*send=1`))
    await expect(sendSheet(page)).toBeVisible()

    await chooseRequestChanges(page)

    // No confirmation step: the split button's main action sends at once.
    await page.getByRole('button', { name: 'Send to current session' }).click()

    const pending = page.getByRole('region', { name: 'Feedback pending' })
    await expect(pending).toBeVisible()
    await expect(pending.getByText('/scout-apply-review').first()).toBeVisible()
  })

  test('wrote the sent snapshot and stamped the comment as sent', async () => {
    const sent = await listDir(path.join(reviewDir, 'sent'))
    expect(sent.some((name) => name.endsWith('.json'))).toBe(true)
    expect(sent.some((name) => name.endsWith('.md'))).toBe(true)
    expect(sent.some((name) => name.endsWith('.patch'))).toBe(true)

    const review = await readJson<ReviewFile>(path.join(reviewDir, 'review.json'))
    const comment = review.comments.find((entry) => entry.body === REJECT_COMMENT)
    expect(comment).toBeDefined()
    expect(comment?.sentAt).not.toBeNull()
  })

  test('sends overall feedback typed a moment before clicking Send in the sheet', async () => {
    const OVERALL = 'Smoke test: overall note typed right before Send.'
    await page.goto(`/s/${SESSION_ID}/files?send=1`)
    await expect(sendSheet(page)).toBeVisible()
    await chooseRequestChanges(page)
    await page.getByRole('textbox', { name: 'Overall feedback' }).fill(OVERALL)
    // The click blurs the field and sends well inside the 250 ms autosave delay.
    await page.getByRole('button', { name: 'Send to current session' }).click()
    await expect(page.getByRole('region', { name: 'Feedback pending' })).toBeVisible()

    const sentDir = path.join(reviewDir, 'sent')
    const newest = (await listDir(sentDir)).filter((name) => name.endsWith('.json')).sort().at(-1)
    expect(newest).toBeDefined()
    const snapshot = await readJson<{ comments: { body: string }[] }>(path.join(sentDir, newest ?? ''))
    expect(snapshot.comments.map((comment) => comment.body)).toContain(OVERALL)
    const markdown = (await listDir(sentDir)).filter((name) => name.endsWith('.md')).sort().at(-1)
    expect(await fs.readFile(path.join(sentDir, markdown ?? ''), 'utf8')).toContain(OVERALL)
  })
})

/** The session shell: rail toggle and hotkey, the bar's identity and progress, the Files fold, one block per page, the Send sheet and the drawer under 1024px. */
test.describe('session shell', () => {
  const rail = (page: Page) => page.getByRole('complementary', { name: 'Session panel' })
  const base = `/s/${SESSION_ID}`

  test.describe.configure({ mode: 'serial' })

  test('hides and shows the rail with the edge handle and the B hotkey, and remembers it', async ({ page }) => {
    await page.goto(`${base}/spec`)
    await expect(rail(page)).toBeVisible()
    await page.getByRole('button', { name: 'Hide sidebar' }).click()
    await expect(rail(page)).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'App' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeVisible()
    // The progress lives in the bar, so it stays in sight with the rail closed.
    await expect(page.getByRole('region', { name: 'Review progress' })).toContainText(`of ${TOTAL_FILES} reviewed`)
    await page.reload()
    // The rail is also absent before the page has loaded: wait for the bar, or the key lands before the hotkeys listen.
    await expect(page.getByRole('region', { name: 'Review progress' })).toContainText(`of ${TOTAL_FILES} reviewed`)
    await expect(rail(page)).toHaveCount(0)
    await page.keyboard.press('b')
    await expect(rail(page)).toBeVisible()
    await page.keyboard.press('b')
    await expect(rail(page)).toHaveCount(0)
    await page.keyboard.press('b')
    await expect(rail(page)).toBeVisible()
  })

  test('shows the title and progress in the bar, and the status and details from the title button', async ({ page }) => {
    await page.goto(`${base}/spec`)
    const bar = page.getByRole('banner')
    await expect(bar.getByRole('region', { name: 'Review progress' })).toBeVisible()
    await expect(bar.getByRole('status')).toHaveCount(1)
    // The rail holds only the page's own block.
    await expect(rail(page).getByRole('group', { name: 'Tickets' })).toHaveCount(0)
    await bar.getByRole('button', { name: /, session details$/ }).click()
    await expect(page.getByRole('group', { name: 'Tickets' })).toBeVisible()
    await expect(page.locator('[data-slot="session-details"] [data-slot="bar-status"]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('group', { name: 'Tickets' })).toHaveCount(0)
  })

  test('fills the rail with each page\'s own block', async ({ page }) => {
    for (const [route, heading] of [
      ['spec', 'Documents'],
      ['evidence', 'Evidence'],
    ] as const) {
      await page.goto(`${base}/${route}`)
      await expect(rail(page).getByRole('heading', { name: heading, exact: true })).toBeVisible()
    }
    // The old Extras route lands on Spec, whose one list holds the extras too.
    await page.goto(`${base}/extras`)
    await expect(page).toHaveURL(new RegExp(`${base}/spec`))
    await expect(rail(page).getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
    // The old Blueprint route lands on Changes in its Diagram view, whose rail block is the package outline.
    await page.goto(`${base}/blueprint`)
    await expect(page).toHaveURL(/\/files\?mode=diagram/)
    await expect(rail(page).getByRole('navigation', { name: 'Packages' })).toBeVisible()
    await page.goto(`${base}/files?mode=swipe`)
    await expect(rail(page).getByRole('tree')).toBeVisible()
  })

  test('Spec shows one document in Full, the whole list in Grid, and steps with the arrow keys', async ({ page }) => {
    await page.goto(`${base}/spec`)
    await expect(page.getByRole('article')).toHaveCount(1)
    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/doc=/)
    await expect(page.getByRole('article')).toHaveCount(1)
    await page.getByRole('button', { name: /Grid/ }).click()
    await expect(page.getByRole('list', { name: 'All documents' })).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(0)
    await page.getByRole('list', { name: 'All documents' }).getByRole('button').first().click()
    await expect(page.getByRole('article')).toHaveCount(1)
  })

  test('opens Send as a sheet over the page: the page stays, Esc and the cross close it', async ({ page }) => {
    await page.goto(`${base}/spec`)
    await page.getByRole('button', { name: /^Send/ }).click()
    await expect(sendSheet(page)).toBeVisible()
    await expect(page).toHaveURL(/\/spec\?.*send=1/)
    await expect(rail(page).getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sendSheet(page)).toHaveCount(0)
    await page.keyboard.press('4')
    await expect(sendSheet(page)).toBeVisible()
    await sendSheet(page).getByRole('button', { name: 'Close' }).click()
    await expect(sendSheet(page)).toHaveCount(0)
  })

  test('is a left drawer under 1024px: the bar toggle opens it (no edge handle), Esc and the scrim close it', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 })
    await page.goto(`${base}/spec`)
    await expect(rail(page)).toHaveCount(0)
    await expect(page.locator('[data-slot="edge-handle"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show sidebar' }).click()
    await expect(rail(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(rail(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Show sidebar' }).click()
    await page.getByRole('button', { name: 'Close sidebar' }).click({ position: { x: 780, y: 300 } })
    await expect(rail(page)).toHaveCount(0)
  })
})
