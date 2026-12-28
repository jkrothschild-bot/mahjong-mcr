import { mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildScoringCoachState } from '../../packages/engine/src/testing/scoring-coach-fixtures.js'
import { scoreHand } from '../../packages/engine/src/scoring/score-hand.js'
import { FAN_REGISTRY } from '../../packages/engine/src/scoring/registry.js'
import { FAN_PLANNING_METADATA } from '../../packages/engine/src/scoring/planning-roles.js'
import { buildPmgbInput } from './build-pmgb-input.js'
import type { GeneratedCase } from './case-types.js'
const out = resolve(process.argv[2] ?? 'validation/set-usage-cases.local')
mkdirSync(out, {recursive:true})
const cases = []
let serial = 0
for (const suits of ['CDB','CBD','DCB','DBC','BCD','BDC']) for (const text of [
  'C1 C2 C3 C5 C5 B4 B5 B6 D1 D2 D3 D7 D8 D9',
  'C2 C3 C4 B3 B4 B5 D1 D2 D3 D6 D7 D8 DW DW',
  'C1 C2 C3 C4 C5 C6 B2 B3 B4 B5 B6 B7 WW WW',
]) for (const open of [false,true]) for (const winMethod of ['discard','selfDraw'] as const) {
  const tokens = text.split(' ').map(type=>/^[CDB]\d$/.test(type) ? suits['CDB'.indexOf(type[0]!)]!+type[1]! : type)
  const exposed = open ? [tokens.slice(0,3).join(' ')] : []
  const state = buildScoringCoachState({key:'set-usage',hand:(open?tokens.slice(3):tokens).join(' '),exposed,publicExtra:'',seat:'west',round:'east',checks:[]})
  const hand = state.players[0].hand
  const generated: GeneratedCase = {seed:2026122700+serial++,label:`set-usage-${serial}-${open}-${winMethod}`,concealedTiles:hand.concealedTiles,melds:hand.melds,winningTile:hand.concealedTiles[open?0:2]!,winMethod,isLastTileOfWall:false,isLastDiscardOfGame:false,wonOnKongReplacement:false,isLastCopyOfItsKind:false,prevailingWind:'east',seatWind:'west',flowerCount:0}
  cases.push({seed:generated.seed,label:generated.label,ours:scoreHand(generated),pmgb:buildPmgbInput(generated)})
}
writeFileSync(resolve(out,'cases.json'),JSON.stringify({cases},null,2))
const sourceRoot = resolve('packages/engine/src/scoring')
const tests = readdirSync(sourceRoot).filter(name=>name.endsWith('.test.ts'))
const rows = Object.values(FAN_REGISTRY).map(fan=>{
  const path = fan.id===81?'settlement.ts':fan.id===43?'score-hand.ts':`fans-${fan.points}.ts`
  const candidates = tests.filter(name=>{
    const text=readFileSync(resolve(sourceRoot,name),'utf8')
    return text.toLowerCase().includes(fan.name.toLowerCase()) || new RegExp(`fanId:\\s*${fan.id}\\b`).test(text)
  })
  const exclusion = readFileSync(resolve(sourceRoot,'exclusions.ts'),'utf8').split('\n').filter(line=>new RegExp(`\\b${fan.id}\\b`).test(line)).length
  return `| ${fan.id} | ${fan.name} | ${path} | ${candidates.join(', ') || 'No direct text match — review gap'} | ${exclusion ? 'exclusions.test.ts + citation guard' : 'No static exclusion pair; set-usage/method tests still apply'} | ${FAN_PLANNING_METADATA[fan.id]!.roles.join('/')} |`
})
writeFileSync('docs/verification/engine-wide-scoring-coverage.md',`# 81-fan scoring and planning coverage\n\nImplementation paths were checked against the scorer detector maps. Test references below are source evidence, not a claim that every fan interaction is exhaustively verified. The independent 1200-case sample awards fans1–80; flowers are separately covered by settlement tests and never qualify an eight-point hand. Existing17 unclassified differences remain unchanged and must not be called an all-rules certification.\n\nPhysical set interactions now use set-usage.ts; rulebook mcr_EN.pdf §3.9.1(5), p.19, Appendix1 Mixed Straight p.36 and Concealed Hand p.40. Test all direct examples, exclusions, methods, and ambiguity rulings before changing rules.\n\n| ID | Fan | Implementation | Positive/source-test references | Exclusion coverage | Planning role |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`)
console.log(`Wrote ${cases.length} targeted independent comparison cases and81-fan coverage table`)
