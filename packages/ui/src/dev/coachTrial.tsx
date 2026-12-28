// Local Vite-only fixture entry; the production build has index.html as its
// sole input. This mounts the real App and uses the permanent engine fixtures.
// No scoring, advice or example result is implemented here.
import { createRoot } from 'react-dom/client'
import { Profiler } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { applyMove, typeIdOfInstance as tileType, type GameState, type TileTypeId } from '@mahjong-mcr/engine'
import { buildScoringCoachState } from '../../../engine/src/testing/scoring-coach-fixtures.js'
import { phase21CoachState } from '../../../engine/src/testing/phase21-coach-state.js'
import { targetedCoachPositions } from '../../../engine/src/testing/coach-audit-corpus.js'
import { suppliedHonourAdviceState } from '../../../engine/src/testing/discard-advice-fixtures.js'
import App from '../App.js'
import { initLoopState } from '../game/useGameLoop.js'
import '../index.css'

function trialState(): GameState {
  const query = new URLSearchParams(location.search)
  const caseKey = query.get('case') ?? 'A'
  const auditPosition = caseKey.startsWith('audit:') ? targetedCoachPositions().find(position => position.key === caseKey.slice(6)) : undefined
  if (caseKey.startsWith('audit:') && !auditPosition) throw new Error(`Unknown audit position ${caseKey}`)
  let state = auditPosition?.state ?? (caseKey === 'advice-honours' ? suppliedHonourAdviceState() : caseKey === 'P2' ? phase21CoachState() : buildScoringCoachState(caseKey))
  if (query.get('rules') === 'practice') state.rulesMode = 'practice'
  const offeredType = query.get('claim') as TileTypeId | null
  if (offeredType) {
    // A real legal sequence from the fixture: if it is the human's turn,
    // they discard first; the next player then draws and offers a copy.
    if (state.phase === 'awaitingDiscard') {
      const discard = state.players[0].hand.concealedTiles.at(-1)!
      state = applyMove(state, 0, { kind: 'discard', tile: discard })
      if (state.pendingClaim) throw new Error('Use a fixture discard with no intervening claim')
    } else {
      state = { ...state, currentSeat: 1 }
    }
    const nextSeat = state.currentSeat
    const index = state.wall.tiles.findIndex(tile => tile < 136 && tileType(tile) === offeredType)
    if (index < 0) throw new Error(`No ${offeredType} available in the fixture wall`)
    const tiles = [...state.wall.tiles]
    ;[tiles[state.wall.frontIndex], tiles[index]] = [tiles[index]!, tiles[state.wall.frontIndex]!]
    state = { ...state, wall: { ...state.wall, tiles } }
    state = applyMove(state, nextSeat, { kind: 'draw' })
    state = applyMove(state, nextSeat, { kind: 'discard', tile: state.lastDrawnTile! })
  }
  return state
}

if (!import.meta.env.DEV) throw new Error('Local trial is available in the development server only')
const state = trialState()
const snapshot = { ...initLoopState(20261226, state.rulesMode), gameState: state }
snapshot.matchState = { ...snapshot.matchState, prevailingWind: state.prevailingWind, dealerSeat: state.dealerSeat }
localStorage.setItem('mcr-mahjong:settings:v1', JSON.stringify({ botSpeedMs: 60000, tileScale: 'large', soundEffects: false }))
const app = <MemoryRouter><App initialSnapshot={snapshot} config={{ variant: 'mcr', mode: 'solo', assistance: 'learning', rules: state.rulesMode ?? 'mcr' }} /></MemoryRouter>
declare global { interface Window { coachRenderSamples?: { phase: string; actualDuration: number; startTime: number; commitTime: number }[] } }
createRoot(document.getElementById('root')!).render(new URLSearchParams(location.search).has('profile')
  ? <Profiler id="coach-trial" onRender={(_id, phase, actualDuration, _base, startTime, commitTime) => {
    (window.coachRenderSamples ??= []).push({ phase, actualDuration, startTime, commitTime })
  }}>{app}</Profiler> : app)
