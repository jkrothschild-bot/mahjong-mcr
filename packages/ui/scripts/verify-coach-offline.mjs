import { chromium, webkit, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

const rows = []
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
 const browser = await engine.launch()
 try {
  const context = await browser.newContext()
  const page = await context.newPage()
  const requests = []
  page.on('request', request => requests.push(request.url()))
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort())
  await page.addInitScript(() => {
   const NativeWorker = window.Worker
   window.Worker = class extends NativeWorker {
    constructor(url, options) { super(url, options); this.coachUrl = String(url); this.coachOptions = options }
    postMessage(payload) { window.coachProbeSource = { url: this.coachUrl, options: this.coachOptions, payload }; super.postMessage(payload) }
   }
  })
  await page.goto('http://localhost:5174/mahjong-mcr/coach-trial.html?case=audit:mixed-chows-replay')
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await page.getByTestId('strategic-best-move').waitFor({ timeout: 60000 })
  // Warm a separate real worker while assets are available. The test then
  // disconnects ALL network and sends it a different, copy-conserving hand.
  await page.evaluate(async () => {
   const source = window.coachProbeSource
   window.offlineCoach = new Worker(source.url, source.options)
   window.requestOfflineCoach = payload => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Offline worker timeout')), 60000)
    window.offlineCoach.addEventListener('message', ({ data }) => { clearTimeout(timer); data.error ? reject(new Error(data.error)) : resolve(data.result) }, { once: true })
    window.offlineCoach.postMessage(payload)
   })
   await window.requestOfflineCoach(source.payload)
  })
  const requestCount = requests.length
  await context.setOffline(true)
  const result = await page.evaluate(async () => {
   const payload = structuredClone(window.coachProbeSource.payload)
   const state = payload.state
   const wallIndex = state.wall.tiles.findIndex((tile, index) => index >= state.wall.frontIndex && index <= state.wall.backIndex && tile < 136)
   const held = state.players[0].hand.concealedTiles
   ;[held[0], state.wall.tiles[wallIndex]] = [state.wall.tiles[wallIndex], held[0]]
   const start = performance.now()
   const analysis = await window.requestOfflineCoach(payload)
   return { responseMs: performance.now() - start, scoredTargets: analysis.scoredTargets,
    recommendation: analysis.recommendedDiscard, held: held.includes(analysis.recommendedDiscard),
    qualifyingPlans: analysis.plans?.length ?? 0 }
  })
  expect(result.held).toBe(true)
  expect(result.scoredTargets).toBeGreaterThan(0)
  expect(result.qualifyingPlans).toBeGreaterThan(0)
  expect(requests.length - requestCount).toBe(0)
  rows.push({ browser: name, status: 'passed', allNetworkOffline: true, requestsDuringCalculation: 0, ...result })
  await context.close()
 } finally { await browser.close() }
}
await writeFile('../../docs/verification/beta-offline-worker.json', JSON.stringify(rows, null, 2))
console.log(rows)
