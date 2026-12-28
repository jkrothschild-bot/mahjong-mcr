import { chromium, webkit, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const prefix=process.env.COACH_EVIDENCE_PREFIX ?? 'engine-wide'
if(!/^[a-z0-9-]+$/.test(prefix))throw new Error('Use a simple evidence prefix')
const browser=await (process.env.COACH_BROWSER==='webkit'?webkit:chromium).launch()
const rows=[]
const requestedCases=process.env.COACH_CASES?.split(',')
try {
for(const key of ['mixed-chows-replay','seven-pairs','thirteen-orphans','honors-knitted','knitted-straight','narrow-mixed','ipad-mixed']) {
 if(requestedCases && !requestedCases.includes(key))continue
 const page=await browser.newPage({viewport:key==='narrow-mixed'?{width:390,height:844}:key==='ipad-mixed'?{width:1024,height:768}:{width:1440,height:900}})
 const row={key}; rows.push(row)
 try {
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort())
 await page.goto('http://localhost:5174/mahjong-mcr/coach-trial.html?case=audit:'+(['narrow-mixed','ipad-mixed'].includes(key)?'mixed-chows-replay':key))
 const started=Date.now()
 await page.getByRole('button',{name:'Hint',exact:true}).click()
 await page.evaluate(()=>{window.coachGaps=[];let last=performance.now();setInterval(()=>{const now=performance.now();window.coachGaps.push(now-last);last=now},20)})
 if(process.env.COACH_CHECK_PENDING && await page.getByTestId('hint-panel').getByRole('status').isVisible()) {
  const actionStart=Date.now()
  await page.getByRole('tab',{name:'Safety',exact:true}).click()
  await expect(page.getByRole('tab',{name:'Safety',exact:true})).toHaveAttribute('aria-selected','true')
  row.pendingSafetyMs=Date.now()-actionStart
  await page.getByRole('tab',{name:'Advice',exact:true}).click()
 }
 await page.locator('[data-testid="strategic-best-move"],[data-testid="ready-hand-advice"],[data-testid="current-legal-win"]').waitFor({timeout:60000})
 const panel=page.getByTestId('hint-panel');row.responseMs=Date.now()-started
 row.timerMaxGapMs=await page.evaluate(()=>Math.max(0,...window.coachGaps))
 row.advice=await panel.innerText()
 row.scroll=await page.getByRole('tabpanel').evaluate(e=>({height:e.clientHeight,total:e.scrollHeight,overflow:e.scrollWidth-e.clientWidth}))
 expect(row.scroll.overflow).toBeLessThanOrEqual(1)
 for(const label of ['Advice','Hand plan','Scoring','Safety']) {
  await page.getByRole('tab',{name:label,exact:true}).click()
  const size=await page.getByRole('tabpanel').evaluate(e=>({height:e.clientHeight,total:e.scrollHeight,overflow:e.scrollWidth-e.clientWidth}))
  expect(size.overflow).toBeLessThanOrEqual(1)
  row[label]={...size,text:await page.getByRole('tabpanel').innerText()}
  await panel.screenshot({path:`../../docs/verification/${prefix}-${key}-${label.replace(' ','-')}.png`})
  if(label==='Scoring') {
   const other=page.getByText(/^Other checked scoring plans \(/)
   if(await other.count()) {
    const disclosure=other.locator('..')
    const hiddenPlans=disclosure.getByTestId('scoring-plan')
    row.additionalScoringPlans=await hiddenPlans.count()
    expect(row.additionalScoringPlans).toBeGreaterThan(0)
    await other.click()
    await expect(hiddenPlans.first()).toBeVisible()
    await hiddenPlans.first().locator('summary').click()
    await expect(hiddenPlans.first()).toContainText(/Discard win|Self-draw/)
    row.additionalPlanExpanded=true
    await panel.screenshot({path:`../../docs/verification/${prefix}-${key}-Scoring-expanded.png`})
    await other.click()
   }
  }
 }
 if(process.env.COACH_CHECK_HAND_CHANGE && key==='mixed-chows-replay') {
  await panel.getByRole('button',{name:'Close',exact:true}).click()
  const hand=page.getByRole('list',{name:'Your hand',exact:true})
  const before=await hand.getByRole('listitem').count()
  await hand.getByRole('listitem').first().dblclick()
  await expect(hand.getByRole('listitem')).toHaveCount(before-1)
  await page.getByRole('button',{name:'Hint',exact:true}).click()
  await expect(page.getByTestId('strategic-best-move')).toHaveCount(0)
  await expect(page.getByRole('tabpanel')).toContainText('Wait for your next draw')
  row.handChange={heldBefore:before,heldAfter:await hand.getByRole('listitem').count(),oldStrategicResultRemoved:true,
   updatedText:await page.getByRole('tabpanel').innerText()}
 }
 row.status='passed'
 } catch(error){row.status='failed';row.error=String(error)}
 await page.close()
}
} finally {await browser.close();await writeFile(`../../docs/verification/${prefix}-browser.json`,JSON.stringify(rows,null,2))}
console.log(rows.map(({key,status,responseMs,timerMaxGapMs,scroll,error})=>({key,status,responseMs,timerMaxGapMs,scroll,error})))
if(rows.some(row=>row.status!=='passed'))process.exitCode=1
