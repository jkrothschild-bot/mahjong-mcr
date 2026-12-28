import { describe, expect, it } from 'vitest'
import { analyzePreTenpai } from './pre-tenpai.js'
import { activePhysicalTiles, targetedCoachPositions, permuteHiddenCoachTiles, rotateCoachPhysicalCopies } from './testing/coach-audit-corpus.js'
import { checkSelectedCoachEvidence } from './testing/coach-evidence-checks.js'
import { typeIdOfInstance } from './tiles.js'

describe('reusable scored-plan audit', () => {
  it('constructs diverse positions with144 unique physical copies', () => {
    for (const position of targetedCoachPositions()) {
      expect(activePhysicalTiles(position.state)).toHaveLength(144)
      expect(new Set(activePhysicalTiles(position.state)).size).toBe(144)
    }
  })
  it.each(['mixed-chows-replay','seven-pairs','thirteen-orphans','honors-knitted','knitted-straight'])('reconstructs legal scored evidence for %s', key => {
    const state = targetedCoachPositions().find(position => position.key === key)!.state
    const analysis = analyzePreTenpai(state,0)
    expect(checkSelectedCoachEvidence(state,analysis).errors).toEqual([])
    expect(analysis.plans!.length).toBeGreaterThan(0)
    const logical = (value: typeof analysis) => ({ type: typeIdOfInstance(value.recommendedDiscard!), plans: value.plans!.map(plan=>plan.key) })
    expect(logical(analyzePreTenpai(permuteHiddenCoachTiles(state),0))).toEqual(logical(analysis))
    expect(logical(analyzePreTenpai(rotateCoachPhysicalCopies(state),0))).toEqual(logical(analysis))
  },30000)
  it('fully evaluates affordable families and identifies unscored evidence honestly',()=>{
    const state=targetedCoachPositions().find(position=>position.key==='honors-knitted')!.state
    const full=analyzePreTenpai(state,0,{scoreBudget:'all'})
    const normal=analyzePreTenpai(state,0)
    expect(normal.diagnostics?.scoringComplete).toBe(true)
    expect(normal.recommendedDiscard).toBe(full.recommendedDiscard)
    const partial=analyzePreTenpai(state,0,{scoreBudget:2})
    expect(partial.scoreBudgetReached).toBe(true)
    expect(partial.diagnostics?.perDiscard.some(item=>item.unscoredTargets>0)).toBe(true)
    expect(partial.plans?.every(plan=>plan.coverage==='partial')).toBe(true)
  },30000)
})
