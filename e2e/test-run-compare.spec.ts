import { expect, test } from '@playwright/test'

/**
 * A fix-mode run on the throwaway fixture store: a step's before / after pair opens side by side, `2` and `3` switch to Wipe and
 * Blink, `B` flips Blink, and a step captured on the branch only shows alone with its chip.
 */
const SESSION_ID = '20261120-1000-qi-501-draft-fix-run-3b01'

test('a before / after step: side by side by default, Wipe and Blink by key, a lone after capture', async ({ page }) => {
  await page.goto(`/t/${SESSION_ID}/review/s1-save-draft`)
  const card = page.getByRole('article', { name: 'Draft survives save' })
  await expect(card).toBeVisible()
  await expect(page.locator('[data-slot="run-mode"]')).toHaveText(/Fix/)

  // Side by side is the default: both labels, two images, and the media still owns most of the height.
  await expect(card.locator('[data-compare="side"]')).toBeVisible()
  await expect(card.locator('[data-slot="compare-label"]')).toHaveText(['Before: reproducesmaster', 'After: fixedQI-501-keep-draft'])
  await expect(card.locator('[data-compare="side"] img')).toHaveCount(2)
  const area = await card.locator('[data-slot="evidence-area"]').boundingBox()
  expect(area?.height ?? 0).toBeGreaterThanOrEqual((page.viewportSize()?.height ?? 900) * 0.6 - 1)

  // Wipe: one stack with a divider.
  await page.keyboard.press('2')
  await expect(card.locator('[data-compare="wipe"]')).toBeVisible()
  const slider = card.getByRole('slider', { name: 'Wipe position' })
  await expect(slider).toHaveAttribute('aria-valuenow', '50')
  const frame = card.locator('[data-compare="wipe"] [class*="cursor-ew-resize"]')
  const box = await frame.boundingBox()
  if (!box) throw new Error('no wipe frame')
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5, { steps: 4 })
  await page.mouse.up()
  expect(Number(await slider.getAttribute('aria-valuenow'))).toBeLessThan(30)

  // Blink: one image, B flips it (and does not hide the sidebar).
  await page.keyboard.press('3')
  const blink = card.locator('[data-compare="blink"]')
  await expect(blink).toHaveAttribute('data-showing', 'before')
  await page.keyboard.press('b')
  await expect(blink).toHaveAttribute('data-showing', 'after')
  await expect(blink.locator('img')).toHaveAttribute('src', /open-editor-after\.png/)

  // The chosen layout survives a reload; the step with only an after capture shows alone.
  await page.reload()
  await expect(page.locator('[data-compare="blink"]')).toBeVisible()
  await page.keyboard.press('1')
  await expect(card.locator('[data-compare="side"]')).toBeVisible()
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowRight')
  await expect(card.locator('[data-compare="single"]')).toHaveAttribute('data-side', 'after')
  await expect(card.getByText('New on branch')).toBeVisible()
  await expect(card.locator('[data-slot="compare-label"]')).toHaveCount(1)
})
