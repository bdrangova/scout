import fs from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { E2E_STORE } from './store.ts'

/**
 * A branch's test runs inside its development session: the Evidence tab lists the session's captures and the runs of the same work, a run opens in the tab
 * with its own Review, a verdict given there is the run's own, and the run's page shows the same verdict and links back to the workspace.
 */
const DEV_ID = '20261026-0900-qi-15531-trial-bar-polish-7a31'
const RUN_ID = '20261026-0930-qi-15531-polish-run-7b32'
const RUN_TITLE = 'QI-15531: Trial bar polish, test run'

// The bar shows the "In workspace" link from 1360px up.
test.use({ viewport: { width: 1440, height: 900 } })

test('picks a linked run in Evidence, approves a scenario there and sees the verdict on the run\'s own page', async ({ page }) => {
  // Repeatable within one store: drop an earlier run's review state.
  await fs.rm(path.join(E2E_STORE, 'sessions', RUN_ID, 'review'), { recursive: true, force: true })

  await page.goto(`/s/${DEV_ID}/evidence`)
  const rail = page.getByRole('complementary', { name: 'Session panel' })
  await expect(rail.getByRole('heading', { name: 'Captures' })).toBeVisible({ timeout: 20_000 })
  await expect(rail.getByRole('heading', { name: 'Test runs' })).toBeVisible()
  // The tab counts the two captures and the two runs.
  await expect(page.getByRole('link', { name: 'Evidence 4' })).toBeVisible()

  await rail.getByRole('list', { name: 'Linked test runs' }).getByRole('button', { name: new RegExp(`^${RUN_TITLE}`) }).click()
  await expect(page).toHaveURL(new RegExp(`/s/${DEV_ID}/evidence\\?run=${RUN_ID}&scenario=s1-pass`))
  const card = page.getByRole('article', { name: 'Happy path' })
  await expect(card).toBeVisible()
  // The session's own bar and tabs stay; the media still owns most of the height.
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
  const area = await card.locator('[data-slot="evidence-area"]').boundingBox()
  expect(area?.height ?? 0).toBeGreaterThanOrEqual((page.viewportSize()?.height ?? 900) * 0.6 - 1)
  await expect(page.getByRole('link', { name: 'Open run' })).toHaveAttribute('href', `/t/${RUN_ID}`)

  await card.getByRole('button', { name: 'Approve' }).click()
  await expect
    .poll(async () => {
      try {
        const review = JSON.parse(await fs.readFile(path.join(E2E_STORE, 'sessions', RUN_ID, 'review', 'review.json'), 'utf8')) as { files: Record<string, { verdict: string }> }
        return review.files['s1-pass']?.verdict
      } catch {
        return undefined
      }
    })
    .toBe('approved')

  // The run's own page has the same verdict and a way back into the workspace.
  await page.goto(`/t/${RUN_ID}/review/s1-pass`)
  const scenarios = page.getByRole('complementary', { name: 'Session panel' }).getByRole('navigation', { name: 'Scenarios' })
  await expect(scenarios.getByRole('img', { name: 'Approved' })).toHaveCount(1, { timeout: 20_000 })
  const workspace = page.locator('[data-slot="workspace-link"]')
  await expect(workspace).toHaveAttribute('href', `/s/${DEV_ID}/evidence?run=${RUN_ID}`)
  await expect(workspace).toContainText('In workspace')
  await workspace.click()
  await expect(page).toHaveURL(new RegExp(`/s/${DEV_ID}/evidence\\?run=${RUN_ID}`))
  await expect(page.getByRole('article')).toBeVisible()
})
