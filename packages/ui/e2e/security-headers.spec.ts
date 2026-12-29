import { expect, test } from '@playwright/test'

// The preview server sends public/_headers, as Cloudflare Pages does. Anything
// the policy blocks fails here instead of on the live site.
test('the security policy blocks nothing in play, hints or sound', async ({ page }) => {
  test.slow()
  const blocked: string[] = []
  await page.exposeFunction('reportBlocked', (text: string) => { blocked.push(text) })
  await page.addInitScript(`
    document.addEventListener('securitypolicyviolation', (event) => window.reportBlocked(event.violatedDirective + ' ' + event.blockedURI))
    // Counts sounds the app starts.
    window.soundsStarted = 0
    // Playwright's WebKit for Windows has no Web Audio, so there is nothing to count.
    if (typeof AudioScheduledSourceNode === 'undefined') return
    const start = AudioScheduledSourceNode.prototype.start
    AudioScheduledSourceNode.prototype.start = function (...args) { window.soundsStarted += 1; return start.apply(this, args) }
  `)
  const response = await page.goto('/mahjong-mcr/')
  expect(response!.headers()['x-frame-options']).toBe('DENY')
  expect(response!.headers()['content-security-policy']).toContain("frame-ancestors 'none'")

  for (const path of ['login', 'register', 'reset', 'privacy']) {
    await page.goto(`/mahjong-mcr/${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  await page.goto('/mahjong-mcr/play')
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await expect(page.getByTestId('game-board')).toBeVisible()
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await expect(page.getByTestId('strategic-best-move').or(page.getByTestId('ready-hand-advice')).or(page.getByTestId('current-legal-win')).first()).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await page.locator('[data-testid^="hand-tile-"]').first().dblclick()
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(1)
  if (await page.evaluate("typeof AudioContext !== 'undefined'")) await expect.poll(() => page.evaluate('window.soundsStarted')).toBeGreaterThan(0)
  expect(blocked).toEqual([])
})
