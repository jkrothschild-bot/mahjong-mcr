// Run against Vite's dev-only fixture entry. Production builds never ship
// coach-trial.html or the constructed position. All advice and scores here
// are rendered by the real App, worker and engine.
// Usage: node packages/ui/scripts/verify-coach-tabs.mjs [fixture URL]
// Optional Safari-engine check: COACH_BROWSER=webkit (requires installed WebKit).
import { chromium, webkit, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const fixtureUrl = process.argv[2] ?? 'http://localhost:5174/mahjong-mcr/coach-trial.html?case=P2'
const browserName = process.env.COACH_BROWSER ?? 'chromium'
if (!['chromium', 'webkit'].includes(browserName)) throw new Error(`Unsupported COACH_BROWSER: ${browserName}`)
const evidencePrefix = browserName === 'webkit' ? 'phase-2.1-webkit' : 'phase-2.1'
const reportFilename = `${evidencePrefix}-browser-validation.json`
const output = new URL('../../../docs/verification/', import.meta.url)
await mkdir(output, { recursive: true })
const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'ipad1194', width: 1194, height: 834, hasTouch: true },
  { name: 'ipad1024', width: 1024, height: 768, hasTouch: true },
  { name: 'narrow', width: 390, height: 844, hasTouch: true },
]
const report = { fixtureUrl, browser: browserName === 'webkit' ? 'WebKit' : 'Chromium', externalNetworkBlocked: true, note: 'iPad checks emulate viewport and touch; a physical Safari check remains separate. External attempts are counted and blocked so no external service can support a recommendation.', viewports: [] }
let browser
try {
  browser = await (browserName === 'webkit' ? webkit : chromium).launch()
} catch (error) {
  report.status = 'unavailable'
  report.error = error.message
  await writeFile(new URL(reportFilename, output), `${JSON.stringify(report, null, 2)}\n`)
  console.error(`${report.browser} unavailable: ${error.message}`)
  process.exit(2)
}
try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, hasTouch: viewport.hasTouch ?? false, deviceScaleFactor: 1 })
    const page = await context.newPage()
    const record = { name: viewport.name, viewport: { width: viewport.width, height: viewport.height }, screenshots: [], externalRequestCount: 0, blockedExternalRequestCount: 0, pageErrors: [] }
    report.viewports.push(record)
    page.on('pageerror', error => record.pageErrors.push(error.message))
    page.on('request', request => {
      const url = request.url()
      if (/^https?:/.test(url) && new URL(url).origin !== new URL(fixtureUrl).origin) record.externalRequestCount++
    })
    await page.route('**/*', async route => {
      const url = route.request().url()
      if (/^https?:/.test(url) && new URL(url).origin !== new URL(fixtureUrl).origin) {
        record.blockedExternalRequestCount++
        await route.abort('internetdisconnected')
      }
      else await route.continue()
    })
    await page.addInitScript(() => {
      window.__coachWorkerCount = 0
      const OriginalWorker = window.Worker
      window.Worker = class extends OriginalWorker {
        constructor(url, options) {
          super(url, options)
          if (String(url).includes('preTenpai.worker')) window.__coachWorkerCount++
        }
      }
    })
    try {
      await page.goto(fixtureUrl)
      await page.getByRole('button', { name: 'Hint', exact: true }).click()
      const panel = page.getByRole('dialog', { name: 'Hand Coach', exact: true })
      await expect(panel.getByTestId('strategic-best-move')).toContainText('Discard 6 Bamboo', { timeout: 30_000 })
      expect(await panel.getByRole('tab').allTextContents()).toEqual(['Advice', 'Hand plan', 'Scoring', 'Safety'])
      const content = panel.getByRole('tabpanel')
      const saveScreenshot = async name => {
        const filename = `${evidencePrefix}-after-${viewport.name}-${name}.png`
        await panel.screenshot({ path: fileURLToPath(new URL(filename, output)) })
        record.screenshots.push(filename)
        if (viewport.name === 'desktop') {
          const boardFilename = filename.replace('.png', '-board.png')
          await page.screenshot({ path: fileURLToPath(new URL(boardFilename, output)), fullPage: false })
          record.screenshots.push(boardFilename)
        }
      }
      const checkLayout = async () => {
        const measurements = await panel.evaluate(element => {
          const rect = element.getBoundingClientRect()
          return {
            x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom,
            panelOverflow: element.scrollWidth - element.clientWidth,
            pageOverflow: document.documentElement.scrollWidth - innerWidth,
            tabs: [...element.querySelectorAll('[role="tab"]')].map(tab => ({
              label: tab.textContent, height: tab.getBoundingClientRect().height,
              overflow: tab.scrollWidth - tab.clientWidth,
            })),
            contentOverflow: element.querySelector('[role="tabpanel"]').scrollWidth - element.querySelector('[role="tabpanel"]').clientWidth,
          }
        })
        expect(measurements.x).toBeGreaterThanOrEqual(0)
        expect(measurements.y).toBeGreaterThanOrEqual(0)
        expect(measurements.right).toBeLessThanOrEqual(viewport.width + 1)
        expect(measurements.bottom).toBeLessThanOrEqual(viewport.height + 1)
        expect(measurements.panelOverflow).toBeLessThanOrEqual(1)
        expect(measurements.pageOverflow).toBeLessThanOrEqual(1)
        expect(measurements.contentOverflow).toBeLessThanOrEqual(1)
        for (const tab of measurements.tabs) {
          expect(tab.height).toBeGreaterThanOrEqual(44)
          expect(tab.overflow).toBeLessThanOrEqual(1)
        }
        return measurements
      }
      record.adviceLayout = await checkLayout()
      record.adviceScroll = await content.evaluate(element => ({ height: element.clientHeight, scrollHeight: element.scrollHeight }))
      expect(record.adviceScroll.scrollHeight).toBeLessThanOrEqual(record.adviceScroll.height + 1)
      await expect(content.getByRole('region', { name: 'Five winning structures' })).toHaveCount(0)
      await saveScreenshot('advice')

      // Test the navigational links as well as all four accessible tabs.
      await content.getByRole('button', { name: 'See what to collect' }).click()
      await expect(panel.getByRole('tab', { name: 'Hand plan' })).toHaveAttribute('aria-selected', 'true')
      await expect(content).toContainText('After discarding 6 Bamboo')
      await expect(content).toContainText('Collect any 5 different types')
      record.planLayout = await checkLayout()
      await saveScreenshot('hand-plan')
      await content.getByText('Other structures and search details', { exact: true }).click()
      await expect(content.getByRole('region', { name: 'Five winning structures' })).toBeVisible()
      await content.evaluate(element => { element.scrollTop = element.scrollHeight })
      expect(await content.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
      await panel.getByRole('tab', { name: 'Scoring', exact: true }).click()
      expect(await content.evaluate(element => element.scrollTop)).toBe(0)
      await expect(content).toContainText('After discarding 6 Bamboo')
      const scoringTable = content.getByRole('table', { name: 'Scored completion examples' })
      record.scoringRows = await scoringTable.getByRole('row').allTextContents()
      const rows = scoringTable.getByRole('row')
      expect(await rows.count()).toBe(4)
      const scores = await rows.evaluateAll(elements => elements.slice(1).map(row => [...row.querySelectorAll('td')].slice(1).map(cell => cell.textContent.trim())))
      expect(scores.toSorted()).toEqual([['12', '16'], ['24', '28'], ['24', '28']].toSorted())
      record.scoringLayout = await checkLayout()
      await saveScreenshot('scoring')
      await scoringTable.getByRole('button', { name: /Greater/ }).click()
      await content.getByText('Show a scored finish', { exact: true }).click()
      await expect(content.getByRole('list', { name: 'Discard win fan contributions' })).toContainText('24')
      await expect(content.getByRole('list', { name: 'Self-draw fan contributions' })).toContainText('28')
      await content.getByRole('button', { name: 'Next example' }).click()
      record.expandedScoringLayout = await checkLayout()
      await saveScreenshot('scoring-detail')

      await panel.getByRole('tab', { name: 'Safety', exact: true }).click()
      // App may already have an inspected tile selected. The coach preserves
      // that subject; the null-selection fallback is tested in Vitest.
      await expect(content.getByTestId('tile-safety-rating')).toBeVisible()
      await expect(content).toContainText('unseen of 4')
      await expect(content).not.toContainText('Knitted')
      record.safetyText = await content.innerText()
      record.safetyLayout = await checkLayout()
      await saveScreenshot('safety')

      await panel.getByRole('tab', { name: 'Safety', exact: true }).press('Home')
      await expect(panel.getByRole('tab', { name: 'Advice', exact: true })).toBeFocused()
      await panel.getByRole('tab', { name: 'Advice', exact: true }).press('ArrowRight')
      await expect(panel.getByRole('tab', { name: 'Hand plan', exact: true })).toBeFocused()
      await content.getByRole('button', { name: 'Check the points' }).click()
      await expect(panel.getByRole('tab', { name: 'Scoring', exact: true })).toHaveAttribute('aria-selected', 'true')
      record.workerCount = await page.evaluate(() => window.__coachWorkerCount)
      expect(record.workerCount).toBe(1)
      record.recommendationWithExternalNetworkBlocked = true
      expect(record.externalRequestCount).toBe(record.blockedExternalRequestCount)
      expect(record.pageErrors).toEqual([])
      await panel.getByRole('button', { name: 'Move Hand Coach window' }).press('ArrowRight')
      await panel.getByRole('button', { name: 'Move Hand Coach window' }).press('Home')
      await panel.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(panel).toHaveCount(0)
      record.status = 'passed'
    } catch (error) {
      record.status = 'failed'
      record.error = error.stack ?? error.message
      const filename = `${evidencePrefix}-after-${viewport.name}-failure.png`
      await page.screenshot({ path: fileURLToPath(new URL(filename, output)), fullPage: false })
      record.screenshots.push(filename)
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(new URL(reportFilename, output), `${JSON.stringify(report, null, 2)}\n`)
}
console.log(JSON.stringify({
  report: fileURLToPath(new URL(reportFilename, output)),
  viewports: report.viewports.map(record => ({
    name: record.name, status: record.status, workerCount: record.workerCount,
    adviceScroll: record.adviceScroll, error: record.error,
  })),
}, null, 2))
if (report.viewports.some(viewport => viewport.status !== 'passed')) process.exitCode = 1
