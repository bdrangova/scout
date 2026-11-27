import { expect, test } from '@playwright/test'

/**
 * The Changes tab is one page with three views of the same files: Diagram (the Blueprint canvas), Grid and File. Read-only against
 * the fixture store: it only looks and navigates, so it shares a session with the unsaved-drafts spec.
 */

const SESSION_ID = '20261001-0930-qi-15490-hotfix-no-notes-e5e0'
const base = `/s/${SESSION_ID}`

const views = (page: import('@playwright/test').Page) => page.getByRole('group', { name: 'Changes view' })

test('a session never opened opens on the Diagram, with the grouping switch and the timeline in the one bottom bar', async ({ page }) => {
  await page.goto(`${base}/files`)
  await expect(views(page).getByRole('button', { name: 'Diagram' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: /^Blueprint/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Blueprint diagram: Whole change' })).toBeVisible()
  const bar = page.locator('[data-slot="changes-bottom-bar"]')
  await expect(bar.getByRole('group', { name: 'Group the change by' })).toBeVisible()
  // The diagram always shows the full change: the timeline is there but off.
  await expect(bar.getByRole('region', { name: 'Commits' })).toHaveAttribute('aria-disabled', 'true')
  // Zoom, fit, tidy up and select float on the canvas; the legend is behind a "?".
  await expect(page.getByRole('toolbar', { name: 'Canvas controls' })).toBeVisible()
  await page.getByRole('button', { name: 'Legend' }).click()
  await expect(page.getByRole('button', { name: /Show the "extends" arrows/ })).toBeVisible()
})

test('a click on a file box opens that file in the File view, and D, G and F switch the views', async ({ page }) => {
  await page.goto(`${base}/files?mode=diagram`)
  await page.getByRole('group', { name: 'File src/app.ts' }).getByRole('button', { name: /app\.ts/ }).first().click()
  await expect(page).toHaveURL(new RegExp(`${base}/files/src/app\\.ts\\?mode=swipe`))
  await expect(page.getByRole('article', { name: 'src/app.ts' })).toBeVisible()
  await expect(views(page).getByRole('button', { name: 'File' })).toHaveAttribute('aria-pressed', 'true')
  // The status filters share the row with the view switch.
  await expect(page.getByRole('toolbar', { name: 'Changes' }).getByRole('group', { name: 'Show files' })).toBeVisible()
  await expect(page.locator('[data-slot="changes-bottom-bar"]').getByRole('region', { name: 'Commits' })).not.toHaveAttribute('aria-disabled', 'true')

  await page.keyboard.press('g')
  await expect(page.getByRole('list', { name: 'All files' })).toBeVisible()
  await page.keyboard.press('d')
  await expect(page).toHaveURL(new RegExp(`${base}/files\\?mode=diagram`))
  await page.keyboard.press('f')
  await expect(page.getByRole('article')).toBeVisible()
})

test('remembers the view per session and lets the URL win', async ({ page }) => {
  await page.goto(`${base}/files?mode=grid`)
  await expect(page.getByRole('list', { name: 'All files' })).toBeVisible()
  await page.goto(`${base}/files`)
  await expect(page.getByRole('list', { name: 'All files' })).toBeVisible()
  await page.goto(`${base}/files?mode=diagram`)
  await expect(views(page).getByRole('button', { name: 'Diagram' })).toHaveAttribute('aria-pressed', 'true')
  // A file deep link is the File view.
  await page.goto(`${base}/files/src/app.ts`)
  await expect(page.getByRole('article', { name: 'src/app.ts' })).toBeVisible()
})

test('the old Blueprint link lands on the Diagram view, and an old card link on that file', async ({ page }) => {
  await page.goto(`${base}/blueprint?view=feature`)
  await expect(page).toHaveURL(new RegExp(`${base}/files\\?view=feature&mode=diagram`))
  await page.goto(`${base}/blueprint?file=src/app.ts`)
  await expect(page.getByRole('article', { name: 'src/app.ts' })).toBeVisible()
})
