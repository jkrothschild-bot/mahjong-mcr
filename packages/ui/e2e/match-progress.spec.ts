import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Positions are compared exactly, so nothing may be sampled mid-animation.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
})

const boxes = (page: Page) => page.locator('[data-testid="game-stage"] img, [data-testid^="hand-tile-"]').evaluateAll((elements) =>
  elements.map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return [x, y, width, height]
  }))

test('match progress explains itself, and totals appear on the table only on request', async ({ page }, testInfo) => {
  test.slow()
  const touch = testInfo.project.name !== 'desktop'
  const press = (locator: ReturnType<Page['locator']>) => touch ? locator.tap() : locator.click()
  const progress = page.getByRole('button', { name: 'East round · Hand 1 of 16' })
  const popover = page.getByRole('dialog', { name: 'Match progress' })
  const discards = page.getByRole('list', { name: 'You discards' }).getByRole('listitem')

  // Both presses of a double tap outside the popover are aimed at a tile.
  const tile = (await page.locator('[data-testid^="hand-tile-"]').first().boundingBox())!
  await press(progress)
  await expect(popover).toContainText('East is the Prevalent Wind.')
  const box = (await popover.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  const [x, y] = [tile.x + tile.width / 2, tile.y + tile.height / 2]
  if (touch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(popover).toHaveCount(0)
  await expect(page.getByTestId('tile-inspector')).toHaveCount(0)
  await expect(discards).toHaveCount(0)

  await progress.focus()
  await page.keyboard.press('Enter')
  await expect(popover).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popover).toHaveCount(0)
  await expect(progress).toBeFocused()

  const totals = page.getByText('Match total:')
  await expect(totals).toHaveCount(0)
  await expect(page.getByText('Overall Score')).toHaveCount(0)
  const before = await boxes(page)
  await press(page.getByRole('button', { name: 'Stats' }))
  await press(page.getByLabel('Show match totals on the table'))
  await press(page.getByRole('button', { name: 'Close' }))
  await expect(totals).toHaveCount(4)
  expect(await boxes(page)).toEqual(before)

  await page.reload()
  await expect(totals).toHaveCount(4)
})
