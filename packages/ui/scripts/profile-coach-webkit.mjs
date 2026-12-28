// Diagnostic CSS controls only. They do not change production board styling.
import { webkit } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

const browser = await webkit.launch()
const rows = []
try {
 for (const mode of ['normal', 'containment-control', 'hidden-board-control']) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort())
  await page.goto('http://localhost:5174/mahjong-mcr/coach-trial.html?case=audit:mixed-chows-replay&profile=1')
  if (mode !== 'normal') await page.getByTestId('game-board').evaluate((element, mode) => {
   if (mode === 'containment-control') element.style.contain = 'layout paint'
   else element.style.visibility = 'hidden'
  }, mode)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.evaluate(() => {
   window.profileStart = performance.now(); window.profileGaps = []; let last = performance.now()
   window.profileTimer = setInterval(() => { const now = performance.now(); window.profileGaps.push(now-last); last=now }, 20)
  })
  await page.getByRole('button', { name: 'Hint', exact: true }).click()
  await page.getByTestId('strategic-best-move').waitFor({ timeout: 60000 })
  await page.waitForTimeout(100)
  rows.push(await page.evaluate(mode => {
   clearInterval(window.profileTimer)
   const updates = window.coachRenderSamples.filter(sample => sample.startTime >= window.profileStart)
   return { mode, responseMs: performance.now()-window.profileStart, timerMaxGapMs: Math.max(0,...window.profileGaps),
    reactMaxUpdateMs: Math.max(0,...updates.map(sample => sample.actualDuration)), updateCount: updates.length }
  }, mode))
  await page.close()
 }
} finally { await browser.close() }
await writeFile('../../docs/verification/beta-webkit-profile.json', JSON.stringify({
 note: 'Desktop WebKit controls, one sample each, not physical iPad. CSS changes are diagnostic only; visibility/containment are not shipped fixes.', rows,
}, null, 2))
console.log(rows)
