// Real App + worker regression for wording and layout. The constructed hand
// is available only through Vite's development fixture entry.
import { chromium, webkit, expect } from '@playwright/test'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const output = new URL('../../../.hand-coach-wording.local/browser/', import.meta.url)
await mkdir(output, { recursive: true })
const server = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), server: { host: '127.0.0.1', port: 5182, strictPort: true } })
await server.listen()
const rows = []
try {
  for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await engine.launch()
    try {
      for (const [view, width, height] of [['desktop', 1440, 900], ['ipad', 1024, 768], ['narrow', 390, 844]]) {
        const context = await browser.newContext({ viewport: { width, height }, hasTouch: view !== 'desktop' })
        const page = await context.newPage()
        const row = { browser: name, viewport: view, errors: [], blockedExternalRequests: 0 }
        rows.push(row)
        page.on('pageerror', error => row.errors.push(error.message))
        await page.route('**/*', async route => {
          const url = route.request().url()
          if (/^https?:/.test(url) && new URL(url).hostname !== '127.0.0.1') {
            row.blockedExternalRequests++
            await route.abort('internetdisconnected')
          } else await route.continue()
        })
        try {
          await page.goto('http://127.0.0.1:5182/mahjong-mcr/coach-trial.html?case=advice-honours')
          await page.getByRole('button', { name: 'Hint', exact: true }).click()
          await page.mouse.move(10, height - 10)
          const panel = page.getByTestId('hint-panel')
          const advice = panel.getByTestId('strategic-best-move')
          await expect(advice).toContainText('Discard East Wind', { timeout: 60000 })
          await expect(page.getByRole('tooltip')).toHaveCount(0)
          const counts = await advice.getByTestId('advice-scoring-plan').evaluateAll(cards => cards.map(card => card.querySelectorAll('[data-tile]').length))
          await expect(advice.getByTestId('equally-effective-discards')).toContainText('Green Dragon, Red Dragon, North Wind')
          await expect(advice).toContainText('All Chows uses no honours')
          await expect(advice.getByTestId('honour-pung-potential')).toContainText('2 points each')
          await expect(advice).toContainText('below 8')
          await expect(advice).toContainText('Self-draw')
          await expect(advice).toContainText('Useful for both plans')
          row.layout = await panel.evaluate(element => {
            const rect = element.getBoundingClientRect()
            const content = element.querySelector('[role="tabpanel"]')
            return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom,
              overflow: element.scrollWidth - element.clientWidth, contentOverflow: content.scrollWidth - content.clientWidth,
              contentHeight: content.clientHeight, contentScrollHeight: content.scrollHeight,
              tabHeights: [...element.querySelectorAll('[role="tab"]')].map(tab => tab.getBoundingClientRect().height) }
          })
          expect(row.layout.x).toBeGreaterThanOrEqual(0)
          expect(row.layout.y).toBeGreaterThanOrEqual(0)
          expect(row.layout.right).toBeLessThanOrEqual(width + 1)
          expect(row.layout.bottom).toBeLessThanOrEqual(height + 1)
          expect(row.layout.overflow).toBeLessThanOrEqual(1)
          expect(row.layout.contentOverflow).toBeLessThanOrEqual(1)
          for (const tabHeight of row.layout.tabHeights) expect(tabHeight).toBeGreaterThanOrEqual(44)
          if (view !== 'narrow') expect(row.layout.contentScrollHeight).toBeLessThanOrEqual(row.layout.contentHeight + 1)
          row.advice = await advice.innerText()
          await panel.screenshot({ path: fileURLToPath(new URL(`${name}-${view}.png`, output)) })
          await advice.getByText('Honour points').click()
          await expect(advice.getByTestId('honour-pung-potential')).toBeVisible()
          await panel.getByRole('tab', { name: 'Hand plan', exact: true }).click()
          await expect(panel).toContainText('After discarding East Wind')
          const target = panel.getByRole('region', { name: 'One scored arrangement' })
          await expect(target.locator('[data-missing="true"]')).toHaveCount(counts[0])
          const plan = panel.getByTestId('strategic-hand-plan')
          await expect(plan.locator('details')).toHaveCount(1)
          await expect(plan.locator('details')).not.toHaveAttribute('open')
          await expect(plan.getByLabel('Surplus tiles').locator('img')).toHaveCount(3)
          const planHeight = await panel.getByRole('tabpanel').evaluate(element => ({
            scroll: element.scrollHeight, visible: element.clientHeight, overflow: element.scrollWidth - element.clientWidth,
          }))
          expect(planHeight.overflow).toBeLessThanOrEqual(1)
          if (view !== 'narrow') expect(planHeight.scroll).toBeLessThanOrEqual(planHeight.visible + 1)
          await panel.screenshot({ path: fileURLToPath(new URL(`${name}-${view}-plan.png`, output)) })
          await plan.getByText('When to consider another strategy').click()
          const guidance = plan.getByTestId('strategic-fallback')
          await expect(guidance.getByRole('img', { name: '1 Bamboo' })).toBeVisible()
          await expect(guidance.getByLabel('Tiles to collect after the draw').locator('img')).toHaveCount(4)
          await expect(plan).not.toContainText('useful copies')
          await panel.screenshot({ path: fileURLToPath(new URL(`${name}-${view}-other.png`, output)) })
          await guidance.getByRole('button', { name: 'View alternative arrangement' }).click()
          await expect(target.locator('[data-missing="true"]')).toHaveCount(counts[1])
          await expect(target.locator('img')).toHaveCount(14)
          await panel.getByRole('tab', { name: 'Scoring', exact: true }).click()
          await expect(panel.getByRole('table').first()).toBeVisible()
          await expect(panel.getByRole('list', { name: 'Self-draw fan contributions' }).first()).toBeVisible()
          await panel.screenshot({ path: fileURLToPath(new URL(`${name}-${view}-score.png`, output)) })
          await panel.getByRole('tab', { name: 'Safety', exact: true }).click()
          await expect(panel).toContainText('East Wind')
          expect(row.errors).toEqual([])
          row.status = 'passed'
        } catch (error) { row.status = 'failed'; row.error = String(error) }
        finally { await context.close() }
      }
    } finally { await browser.close() }
  }
} finally { await server.close() }
await writeFile(new URL('results.json', output), `${JSON.stringify(rows, null, 2)}\n`)
for (const { browser, viewport, layout, status, error } of rows) {
  console.log(browser, viewport, status, layout?.contentScrollHeight, error ?? '')
}
if (rows.some(row => row.status !== 'passed')) process.exitCode = 1
