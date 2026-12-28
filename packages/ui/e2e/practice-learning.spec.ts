import { expect, test } from '@playwright/test'
import { applyMove, legalMoves, type GameState, type RecordedMove } from '@mahjong-mcr/engine'
import { pendingSeatsNeedingDecision } from '../src/game/pendingSeats.js'

const SAVE_KEY = 'mcr-mahjong:active-game:v1'
const PROGRESS_KEY = 'mcr-mahjong:learning-progress:guest:v1'

test('Practice returns to the persistent learning hub, supports another hand, and never gates MCR', async ({ page }) => {
  test.slow()
  await page.goto('play?learning=path')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
  const guide = page.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
  await guide.getByRole('button', { name: 'Start Practice', exact: true }).click()
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), SAVE_KEY)).not.toBeNull()

  // Leaving a live hand saves it but must not complete the Practice milestone.
  await page.getByRole('button', { name: 'Back to Learning Path', exact: true }).click()
  await expect(guide.getByRole('button', { name: 'Start Practice', exact: true })).toBeVisible()
  await expect(guide.getByText('✓ Completed', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(guide.getByRole('button', { name: 'Start Practice', exact: true })).toBeVisible()

  // Restore a finished draw fixture through the real save/progress/results flow.
  const endedSave = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY) as { game: { gameState: GameState; matchMoveLogs: { moves: RecordedMove[] }[] } }
  for (let moves = 0; endedSave.game.gameState.phase !== 'handEnded' && moves < 1000; moves++) {
    const state = endedSave.game.gameState
    const seat = pendingSeatsNeedingDecision(state)[0]!
    const move = legalMoves(state, seat).find(candidate => ['draw', 'discard', 'pass'].includes(candidate.kind))!
    endedSave.game.gameState = applyMove(state, seat, move)
    endedSave.game.matchMoveLogs.at(-1)!.moves.push({ seat, move })
  }
  expect(endedSave.game.gameState.result?.outcome).toBe('exhaustiveDraw')
  await page.evaluate(({ key, saved }) => localStorage.setItem(key, JSON.stringify(saved)), { key: SAVE_KEY, saved: endedSave })
  await page.goto('game')
  const result = page.getByRole('dialog', { name: 'Hand result' })
  await expect(result.getByRole('heading', { name: 'Practice hand complete' })).toBeVisible()
  await expect(result.getByRole('heading', { name: 'No winner' })).toBeVisible()
  await result.getByRole('button', { name: 'Practice Another Hand' }).click()
  await expect(result).toHaveCount(0)
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).game.gameState.phase, SAVE_KEY)).not.toBe('handEnded')
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).config.rules, SAVE_KEY)).toBe('practice')

  await page.getByRole('button', { name: 'Back to Learning Path', exact: true }).click()
  await page.evaluate(({ key, saved }) => localStorage.setItem(key, JSON.stringify(saved)), { key: SAVE_KEY, saved: endedSave })
  await page.goto('game')
  await result.getByRole('button', { name: 'Continue Learning' }).click()
  await expect(page).toHaveURL(/play\?learning=path$/)
  await expect(guide.getByRole('button', { name: 'Practice Again' })).toBeVisible()
  await expect(guide.getByText('Recommended next step')).toBeVisible()
  const progress = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), PROGRESS_KEY)
  expect(progress.practiceCompletedAt).toBeTruthy()
  expect(progress.tutorialCompletedAt).toBeNull()
  await page.reload()
  await expect(guide.getByRole('button', { name: 'Practice Again' })).toBeVisible()
  await page.goBack()
  await expect(guide.getByRole('button', { name: 'Practice Again' })).toBeVisible()
  await expect(result).toHaveCount(0)

  await guide.getByRole('button', { name: 'Learn Scoring', exact: true }).click()
  const scoring = page.getByRole('dialog', { name: 'MCR Scoring Basics' })
  await expect(scoring).toBeVisible()
  await page.goBack()
  await expect(guide.getByRole('button', { name: 'Practice Again' })).toBeVisible()
  await guide.getByRole('button', { name: 'Start Full MCR' }).click()
  const replacement = page.getByRole('dialog', { name: 'Start a new game?' })
  await replacement.getByRole('button', { name: 'Start New Game' }).click()
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Home', exact: true })).toBeVisible()
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).config.rules, SAVE_KEY)).toBe('mcr')
})
