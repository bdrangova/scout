import { expect, test } from '@playwright/test'

/**
 * A comment typed in a file card's composer counts only once it is added. The Send sheet warns about text
 * left in a composer (a warning, not a block, and nothing is added for the reviewer) and links back
 * to the file; adding the comment clears the warning.
 */

const SESSION_ID = '20261001-0930-qi-15490-hotfix-no-notes-e5e0'
const DRAFT = 'Typed but not added yet.'

test('the Send sheet warns about a comment typed in a file card and not added', async ({ page }) => {
  await page.goto(`/s/${SESSION_ID}/files?mode=swipe`)
  const card = page.getByRole('article').first()
  const name = (await card.getAttribute('aria-label')) ?? ''
  await expect(card).toBeVisible()

  await card.getByRole('button', { name: 'Comment', exact: true }).click()
  await card.getByRole('textbox', { name: /^Comment on / }).fill(DRAFT)

  // Open the Send sheet from the bar: the draft lives in the review provider, not in the card.
  await page.getByRole('button', { name: /^Send/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Send review' })
  await expect(sheet).toBeVisible()

  const warnings = sheet.getByTestId('unsaved-drafts')
  await expect(warnings).toHaveCount(1)
  await expect(warnings).toContainText('1 comment typed but not added')

  // The link goes back to the file, and the text is still in its composer.
  await warnings.getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/s/${SESSION_ID}/files/`))
  const same = page.getByRole('article', { name })
  await expect(same.getByRole('textbox', { name: /^Comment on / })).toHaveValue(DRAFT)

  await same.getByRole('textbox', { name: /^Comment on / }).press('ControlOrMeta+Enter')
  await page.getByRole('button', { name: /^Send/ }).click()
  await expect(page.getByRole('dialog', { name: 'Send review' })).toBeVisible()
  await expect(page.getByTestId('unsaved-drafts')).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Send review' }).getByText(DRAFT)).toBeVisible()
})
