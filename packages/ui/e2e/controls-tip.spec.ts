import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Positions are compared exactly. With motion off, a move caused by the
  // toggle shows at once, and a slow runner cannot be sampled mid-animation.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Start Practice' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
})

// Every hand tile plus Sort, in screen pixels.
const boxes = (page: Page) => page.locator('[data-testid^="hand-tile-"], button[aria-label="Sort hand"]').evaluateAll((elements) =>
  elements.map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return [element.getAttribute('data-testid') ?? 'sort', x, y, width, height]
  }))

// The stage measures itself after a load, so wait until two samples agree.
async function settledBoxes(page: Page) {
  let previous = ''
  await expect.poll(async () => {
    const current = JSON.stringify(await boxes(page))
    const settled = current === previous
    previous = current
    return settled
  }, { intervals: [250] }).toBe(true)
  return boxes(page)
}

test('the controls tip fits, toggles without moving anything, and survives reload', async ({ page }, testInfo) => {
  test.slow()
  const tip = page.getByTestId('discard-hint')
  const hide = page.getByRole('button', { name: 'Hide tip' })
  const show = page.getByRole('button', { name: 'Show tip' })
  const touch = testInfo.project.name !== 'desktop'
  await expect(tip).toContainText(touch ? 'double-tap' : 'double-click')

  const fit = await tip.evaluate((element) => {
    const paragraphs = [...element.querySelectorAll('p')]
    const view = element.ownerDocument.defaultView!
    const lines = paragraphs.reduce((sum, p) => sum + Math.round(p.offsetHeight / Number.parseFloat(view.getComputedStyle(p).lineHeight)), 0)
    return {
      lines,
      clipped: element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
    }
  })
  expect(fit.lines).toBeLessThanOrEqual(4)
  expect(fit.clipped).toBe(false)

  const before = await settledBoxes(page)
  expect(before.length).toBeGreaterThan(13)
  const toggleBefore = await hide.boundingBox()
  if (touch) await hide.tap()
  else await hide.click()
  await expect(tip).toHaveCount(0)
  expect(await boxes(page)).toEqual(before)
  expect(await show.boundingBox()).toEqual(toggleBefore)
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(0)
  await expect(page.getByTestId('tile-inspector')).toHaveCount(0)

  await page.reload()
  await expect(show).toBeVisible()
  await expect(tip).toHaveCount(0)

  await expect.poll(() => boxes(page), { timeout: 20_000 }).toEqual(before)
  await show.focus()
  await page.keyboard.press('Enter')
  await expect(tip).toBeVisible()
  expect(await boxes(page)).toEqual(before)
  await expect(hide).toBeFocused()
  await page.keyboard.press('Space')
  await expect(tip).toHaveCount(0)
  await page.keyboard.press('Space')

  await page.locator('[data-testid^="hand-tile-"]').first().dblclick()
  await expect(page.locator('[data-testid^="hand-tile-"]')).toHaveCount(before.length - 2)
  await expect(tip).toBeVisible()
  await page.reload()
  await expect(tip).toBeVisible()
})
