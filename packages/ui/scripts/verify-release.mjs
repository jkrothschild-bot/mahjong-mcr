// Exercise a built or published game through its public UI. Each browser uses
// isolated guest storage; no account is created and no login is submitted.
import { chromium, webkit, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

const base = process.argv[2] ?? 'http://localhost:4174/mahjong-mcr/'
const output = new URL('../../../.beta-prep.local/', import.meta.url)
const prefix = new URL(base).hostname === 'localhost' ? 'local-release' : 'published-release'
await mkdir(output, { recursive: true })
const rows = []
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
 const browser = await engine.launch()
 const row = { browser: name, base, pageErrors: [], optionalAnalyticsErrors: [] }; rows.push(row)
 try {
  const context = await browser.newContext({ viewport: name === 'webkit' ? { width: 1024, height: 768 } : { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', error => {
   // WebKit surfaces a failed best-effort telemetry request as a pageerror
   // even though AnalyticsService catches it. Preserve/report it separately;
   // genuine game/auth exceptions still fail this probe.
   if (/\/rest\/v1\/analytics_events.*access control checks/.test(error.message)) row.optionalAnalyticsErrors.push(error.message)
   else row.pageErrors.push(error.message)
  })
  await page.addInitScript(() => {
   localStorage.setItem('mcr-mahjong:settings:v1', JSON.stringify({ botSpeedMs: 60000, soundEffects: false }))
   const NativeWorker = window.Worker
   window.Worker = class extends NativeWorker {
    constructor(url, options) { super(url, options); this.coachUrl = String(url); this.coachOptions = options }
    postMessage(payload) { window.releaseCoachSource = { url: this.coachUrl, options: this.coachOptions, payload }; super.postMessage(payload) }
   }
  })
  const response = await page.goto(base)
  expect(response.status()).toBe(200)
  await page.getByRole('link', { name: 'Log In', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible()
  await expect(page.getByLabel('Email', { exact: true })).toBeEditable()
  await expect(page.getByLabel('Password', { exact: true })).toBeEditable()
  row.loginForm = 'passed; no authenticated test account supplied'
  await page.getByRole('link', { name: 'Home', exact: true }).click()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game', exact: true }).click()
  await page.getByRole('button', { name: 'Start Learning Game', exact: true }).click()
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(page.locator('[data-testid^="hand-tile-"]')).toHaveCount(14)
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await page.locator('[data-testid="strategic-best-move"],[data-testid="ready-hand-advice"],[data-testid="current-legal-win"]').waitFor({ timeout: 60000 })
  const panel = page.getByTestId('hint-panel')
  row.tabs = await panel.getByRole('tab').allTextContents()
  expect(row.tabs).toEqual(['Advice', 'Hand plan', 'Scoring', 'Safety'])
  for (const tab of row.tabs) {
   await panel.getByRole('tab', { name: tab, exact: true }).click()
   expect(await page.getByRole('tabpanel').evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
   await panel.screenshot({ path: new URL(`${prefix}-${name}-${tab.replace(' ', '-')}.png`, output).pathname.replace(/^\/(.:\/)/, '$1') })
  }
  row.handCoach = 'passed'
  if (await page.evaluate(() => !!window.releaseCoachSource)) {
   await page.evaluate(async () => {
    const source = window.releaseCoachSource
    window.releaseProbe = new Worker(source.url, source.options)
    window.releaseRequest = payload => new Promise((resolve, reject) => {
     const timer = setTimeout(() => reject(new Error('Offline probe timeout')), 60000)
     window.releaseProbe.addEventListener('message', ({ data }) => { clearTimeout(timer); data.error ? reject(new Error(data.error)) : resolve(data.result) }, { once: true })
     window.releaseProbe.postMessage(payload)
    })
    await window.releaseRequest(source.payload)
   })
   await context.setOffline(true)
   const requests = []; const onRequest = request => requests.push(request.url())
   page.on('request', onRequest)
   row.offline = await page.evaluate(async () => {
    const payload = structuredClone(window.releaseCoachSource.payload)
    const state = payload.state
    const hand = state.players[0].hand.concealedTiles
    const index = state.wall.tiles.findIndex((tile, i) => i >= state.wall.frontIndex && i <= state.wall.backIndex && tile < 136)
    ;[hand[0], state.wall.tiles[index]] = [state.wall.tiles[index], hand[0]]
    const result = await window.releaseRequest(payload)
    window.releaseProbe.terminate()
    return { recommendationHeld: hand.includes(result.recommendedDiscard), scoredTargets: result.scoredTargets,
      comparisonStatus: result.comparison?.status,
      comparisonGroupsPresent: Array.isArray(result.comparison?.equallyEffective) && Array.isArray(result.comparison?.closeAlternatives) }
   })
   expect(row.offline.recommendationHeld).toBe(true)
   expect(row.offline.scoredTargets).toBeGreaterThan(0)
   expect(['clearPreference', 'equalAlternatives', 'closeAlternatives', 'uncertain']).toContain(row.offline.comparisonStatus)
   expect(row.offline.comparisonGroupsPresent).toBe(true)
   expect(requests).toHaveLength(0)
   page.off('request', onRequest)
   await context.setOffline(false)
  }
  await panel.getByRole('button', { name: 'Close', exact: true }).click()
  await page.locator('[data-testid^="hand-tile-"]').first().dblclick()
  await expect(page.locator('[data-testid^="hand-tile-"]')).toHaveCount(13)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mcr-mahjong:active-game:v1'))?.game.gameState.players[0].hand.concealedTiles.length)).toBe(13)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mcr-mahjong:active-game:v1')).game.gameState.players[0].hand.concealedTiles)
  await page.reload()
  await expect(page.locator('[data-testid^="hand-tile-"]')).toHaveCount(13)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mcr-mahjong:active-game:v1')).game.gameState.players[0].hand.concealedTiles)).toEqual(saved)
  row.localSaveResume = 'passed'
  await context.close()

  const practiceContext = await browser.newContext({ viewport: { width: 1024, height: 768 } })
  const practice = await practiceContext.newPage()
  await practice.goto(base)
  await practice.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await practice.getByRole('button', { name: 'Start Learning Game', exact: true }).click()
  await practice.getByRole('button', { name: 'Start Practice', exact: true }).click()
  await expect(practice.getByText('Practice · No 8-point minimum', { exact: true })).toBeVisible()
  await practice.getByRole('button', { name: 'Hint', exact: true }).click()
  await expect(practice.getByRole('tab', { name: 'Scoring', exact: true })).toHaveCount(0)
  row.practice = 'passed'
  await practiceContext.close()
  expect(row.pageErrors).toHaveLength(0)
  row.status = 'passed'
 } catch (error) { row.status = 'failed'; row.error = String(error) }
 finally { await browser.close() }
}
await writeFile(new URL(`${prefix}.json`, output), JSON.stringify(rows, null, 2))
console.log(rows)
if (rows.some(row => row.status !== 'passed')) process.exitCode = 1
