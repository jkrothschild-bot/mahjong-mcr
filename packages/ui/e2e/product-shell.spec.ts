import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.reload()
})

test('a fresh hand opens directly on the completed post-deal board and restores unchanged', async ({ page }) => {
  test.slow()
  await expect(page.getByRole('button', { name: 'Account' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Learn MCR Mahjong' }).click()
  const beginnerGuide = page.getByRole('dialog', { name: 'Beginner Mahjong Guide' })
  await expect(beginnerGuide.getByRole('heading', { name: 'The Goal of Mahjong' })).toBeVisible()
  await beginnerGuide.getByRole('button', { name: 'Next' }).click()
  await expect(beginnerGuide.getByRole('heading', { name: 'Meet the Tiles' })).toBeVisible()
  await expect(beginnerGuide.getByText('Step 2 of 9')).toBeVisible()
  await expect(beginnerGuide.getByRole('heading', { name: 'Honour Tiles', exact: true })).toBeVisible()
  await expect(beginnerGuide.getByLabel('Chow: 3 4 5 Bamboo')).toHaveCount(0)
  await beginnerGuide.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(beginnerGuide.getByRole('heading', { name: 'Build Sets and a Pair' })).toBeVisible()
  await expect(beginnerGuide.getByText('Step 3 of 9')).toBeVisible()
  await expect(beginnerGuide.getByLabel('Kong of 8 Characters')).toBeVisible()
  await beginnerGuide.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(beginnerGuide.getByRole('heading', { name: 'Meet the Tiles' })).toBeVisible()
  const guideBox = (await beginnerGuide.boundingBox())!
  const guideViewport = page.viewportSize()!
  expect(guideBox.x).toBeGreaterThanOrEqual(0)
  expect(guideBox.y).toBeGreaterThanOrEqual(0)
  expect(guideBox.x + guideBox.width).toBeLessThanOrEqual(guideViewport.width)
  expect(guideBox.y + guideBox.height).toBeLessThanOrEqual(guideViewport.height)
  expect(await page.evaluate('document.documentElement.scrollWidth')).toBeLessThanOrEqual(guideViewport.width)
  await beginnerGuide.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()

  const board = page.getByTestId('game-board')
  await expect(board).not.toHaveAttribute('data-initial-deal', /.+/)
  await expect(board).not.toHaveAttribute('aria-busy', 'true')
  // Flowers remain visible bonus tiles but are not part of the dealer's
  // 14-tile playable hand. Fresh games now use random seeds, so count only
  // concealed hand tiles instead of every list item in the hand region.
  await expect(page.locator('[data-testid^="hand-tile-"]')).toHaveCount(14)
  for (const seat of [1, 2, 3]) await expect(page.locator(`[data-testid^="seat-${seat}-back-"]`)).toHaveCount(13)

  const remaining = Number(await page.getByTestId('wall-count').textContent())
  await expect(page.locator('[data-wall-layer]')).toHaveCount(remaining)
  expect(remaining).toBeLessThan(144)

  const toolbar = page.locator('header')
  const toolbarBefore = await toolbar.boundingBox()
  await expect(page.getByRole('button', { name: 'Hand info' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Account' })).toHaveCount(0)
  expect(toolbarBefore!.x + toolbarBefore!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.getByRole('button', { name: 'Hint' }).hover()
  const tooltip = page.getByRole('tooltip')
  await expect(tooltip).toContainText('how to build towards 8 points')
  const tooltipBox = await tooltip.boundingBox()
  const viewport = page.viewportSize()!
  expect(tooltipBox!.x).toBeGreaterThanOrEqual(0)
  expect(tooltipBox!.x + tooltipBox!.width).toBeLessThanOrEqual(viewport.width)
  expect((await toolbar.boundingBox())!.height).toBe(toolbarBefore!.height)

  await page.getByRole('button', { name: 'How to play' }).click()
  await page.getByRole('button', { name: 'Controls & Navigation' }).click()
  const boardHelp = page.getByRole('dialog', { name: 'How to play' })
  await expect(boardHelp).toContainText('Playing your hand')
  const stageBox = (await page.getByTestId('game-stage').boundingBox())!
  for (const callout of await boardHelp.locator('section, aside').all()) {
    const box = (await callout.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(stageBox.x)
    expect(box.y).toBeGreaterThanOrEqual(stageBox.y)
    expect(box.x + box.width).toBeLessThanOrEqual(stageBox.x + stageBox.width)
    expect(box.y + box.height).toBeLessThanOrEqual(stageBox.y + stageBox.height)
  }
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(boardHelp).toHaveCount(0)

  await page.reload()
  await expect(board).not.toHaveAttribute('data-initial-deal', /.+/)
  await expect(page.locator('[data-wall-layer]')).toHaveCount(remaining)
})

test('guest can start Learning Mode, reload and resume the same game', async ({ page }) => {
  test.slow()
  await expect(page.getByRole('heading', { name: 'Learn Mahjong by actually playing it' })).toBeVisible()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await expect(page.getByRole('heading', { name: 'How much guidance would you like?' })).toBeVisible()
  await expect(page.getByText(/both options use the full MCR rules and 8-point minimum/i)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Guide Me As I Play' })).toBeChecked()
  await expect(page.getByText('Recommended')).toBeVisible()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  const learningCards = page.locator('main section')
  await expect(learningCards).toHaveCount(4)
  expect(await learningCards.locator('h2').allTextContents()).toEqual([
    'Learn Mahjong',
    'Practice Mahjong',
    'Learn MCR Scoring',
    'Play MCR',
  ])
  for (const action of ['Learn MCR Mahjong', 'Start Practice', 'Learn Scoring', 'Start Learning Game']) {
    await expect(page.getByRole('button', { name: action })).toBeEnabled()
  }
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
  await expect(page.getByTestId('game-board')).not.toHaveAttribute('aria-busy', 'true', { timeout: 60_000 })

  const wallBeforeTurn = Number(await page.getByTestId('wall-count').textContent())
  const firstTile = page.locator('[data-testid^="hand-tile-"]').first()
  await firstTile.dblclick()
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(1)

  // Sample through the following bot flow: authoritative occupancy can only
  // decrease, and a completed/cancelled draw must leave no proxy behind.
  // A bot can offer a tile the human may claim. Passing that prompt lets the
  // turn continue before we assert that the next wall draw has happened.
  const passClaimIfOffered = async () => {
    const claim = page.getByRole('dialog', { name: 'Claim this discard' })
    if (await claim.isVisible()) await claim.getByRole('button', { name: 'Pass' }).click()
  }
  let previousWallCount = wallBeforeTurn
  for (let sample = 0; sample < 20; sample++) {
    await passClaimIfOffered()
    const currentWallCount = Number(await page.getByTestId('wall-count').textContent())
    expect(currentWallCount).toBeLessThanOrEqual(previousWallCount)
    previousWallCount = currentWallCount
    await page.waitForTimeout(100)
  }
  await expect.poll(async () => {
    await passClaimIfOffered()
    return Number(await page.getByTestId('wall-count').textContent())
  }, { timeout: 15_000 })
    .toBeLessThan(wallBeforeTurn)
  await expect(page.locator('[data-wall-draw-overlay]')).toHaveCount(0, { timeout: 5_000 })
  await expect.poll(async () => {
    const authoritativeCount = Number(await page.getByTestId('wall-count').textContent())
    const permanentTiles = await page.locator('[data-wall-layer]').count()
    return permanentTiles - authoritativeCount
  }).toBe(0)
  expect(await page.locator('[data-wall-position]').evaluateAll((tiles) =>
    new Set(tiles.map((tile) => tile.getAttribute('data-wall-position'))).size === tiles.length,
  )).toBe(true)

  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByRole('heading', { name: 'Learn Mahjong by actually playing it' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('link', { name: 'Resume Game' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start Playing Free' })).toHaveCount(0)
  // A bot may have claimed the first discard. Compare the resumed river with
  // the actual autosave, rather than assuming that tile is still in the river.
  const savedDiscardCount = await page.evaluate(() => JSON.parse(localStorage.getItem('mcr-mahjong:active-game:v1')!).game.gameState.players[0].discards.length as number)

  await page.getByRole('button', { name: 'Start New Game' }).click()
  const newGameDialog = page.getByRole('dialog', { name: 'Start a new game?' })
  await expect(newGameDialog.getByText('Your current game will be replaced.')).toBeVisible()
  await newGameDialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('link', { name: 'Resume Game' }).first()).toBeVisible()

  await page.getByRole('link', { name: 'Resume Game' }).first().click()
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(savedDiscardCount)
  await page.reload()
  await expect(page.getByTestId('game-stage')).toBeVisible()
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(savedDiscardCount)
})

test('guest can select Practice Mahjong on the existing board', async ({ page }) => {
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Start Practice' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
  await expect(page.getByText('Practice · No 8-point minimum')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sort hand' })).toBeVisible()
  await expect(page.getByTestId('discard-hint')).toContainText(/Discard: drag to table, or double-(click|tap)/)
  await expect(page.getByTestId('discard-hint')).toContainText('Arrange: drag along hand, or use Sort')
  await page.getByRole('button', { name: 'How to play' }).click()
  const practiceHelp = page.getByRole('dialog', { name: 'Help' })
  await expect(practiceHelp.getByRole('button', { name: 'Controls & Navigation' })).toBeVisible()
  await expect(practiceHelp.getByRole('button', { name: 'How to Play' })).toBeVisible()
  await expect(practiceHelp.getByRole('button', { name: 'MCR Scoring Basics' })).toHaveCount(0)
  await practiceHelp.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Hint' }).click()
  await expect(page.getByRole('tab', { name: 'Scoring' })).toHaveCount(0)
})

test('Full MCR Help teaches scoring in a compact five-page guide', async ({ page }) => {
  test.slow()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await page.getByRole('button', { name: 'Start Learning Game' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
  const wallBefore = await page.getByTestId('wall-count').textContent()

  await page.getByRole('button', { name: 'How to play' }).click()
  const help = page.getByRole('dialog', { name: 'Help' })
  await expect(help.getByRole('button', { name: 'MCR Scoring Basics' })).toBeVisible()
  await help.getByRole('button', { name: 'MCR Scoring Basics' }).click()

  const guide = page.getByRole('dialog', { name: 'MCR Scoring Basics' })
  const expectedPages = [
    'Getting to 8 Points',
    'Examples of Patterns That Can Get You to 8',
    'Get Close With 6 Points',
    'Add Smaller Points',
    'What Should I Aim For?',
  ]
  for (let index = 0; index < expectedPages.length; index++) {
    await expect(guide.getByRole('heading', { name: expectedPages[index] })).toBeVisible()
    await expect(guide.getByText(`${index + 1} of 5`, { exact: true }).last()).toBeVisible()
    const box = (await guide.boundingBox())!
    const viewport = page.viewportSize()!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
    if (index < expectedPages.length - 1) await guide.getByRole('button', { name: 'Next' }).click()
  }
  await expect(guide.getByRole('button', { name: 'Show me my Hint' })).toBeVisible()
  await expect(guide.getByRole('heading', { name: 'Don’t worry about memorising all 81 fans' })).toBeVisible()
  await guide.getByRole('button', { name: 'View the 81-Fan Cheat Sheet' }).click()
  const cheatSheet = page.getByRole('dialog', { name: 'MCR 81-Fan Cheat Sheet' })
  await expect(cheatSheet).toBeVisible()
  await expect(cheatSheet.getByTestId('cheat-sheet-page')).toHaveCount(2)
  await expect(cheatSheet.locator('[data-testid="cheat-sheet-page"]:visible')).toHaveCount(1)
  await expect(cheatSheet.getByRole('tabpanel', { name: 'Page 1' })).toBeVisible()
  const screenPages = cheatSheet.locator('.cheat-sheet-screen-pages')
  const longPageOneName = screenPages.getByText('Lesser Honors and Knitted Tiles')
  await expect(longPageOneName).toBeVisible()
  expect(await longPageOneName.evaluate((label) => ({
    fitsHorizontally: label.scrollWidth <= label.clientWidth,
    fitsVertically: label.scrollHeight <= label.clientHeight,
    textOverflow: label.ownerDocument.defaultView!.getComputedStyle(label).textOverflow,
    whiteSpace: label.ownerDocument.defaultView!.getComputedStyle(label).whiteSpace,
  }))).toEqual({ fitsHorizontally: true, fitsVertically: true, textOverflow: 'clip', whiteSpace: 'normal' })
  expect(await cheatSheet.getByTestId('cheat-sheet-fan-34').locator('.cheat-sheet-fan-description').evaluate((description) => ({
    fitsHorizontally: description.scrollWidth <= description.clientWidth,
    fitsVertically: description.scrollHeight <= description.clientHeight,
    whiteSpace: description.ownerDocument.defaultView!.getComputedStyle(description).whiteSpace,
  }))).toEqual({ fitsHorizontally: true, fitsVertically: true, whiteSpace: 'normal' })
  await cheatSheet.getByRole('tab', { name: 'Page 2' }).click()
  await expect(cheatSheet.getByRole('tabpanel', { name: 'Page 2' })).toBeVisible()
  await expect(screenPages.getByText('Pung of Terminals or Honors')).toBeVisible()
  const cheatSheetBox = (await cheatSheet.boundingBox())!
  const cheatSheetViewport = page.viewportSize()!
  expect(cheatSheetBox.x).toBeGreaterThanOrEqual(0)
  expect(cheatSheetBox.y).toBeGreaterThanOrEqual(0)
  expect(cheatSheetBox.x + cheatSheetBox.width).toBeLessThanOrEqual(cheatSheetViewport.width)
  expect(cheatSheetBox.y + cheatSheetBox.height).toBeLessThanOrEqual(cheatSheetViewport.height)

  // Use a width slightly narrower than the 285mm printable A4 area. This is
  // a conservative wrapping/overflow check before the real PDF render.
  await page.setViewportSize({ width: 1047, height: 718 })
  await page.emulateMedia({ media: 'print' })
  await expect(cheatSheet).toBeHidden()
  await expect(cheatSheet.getByRole('button', { name: 'Print / Save as PDF' })).toBeHidden()
  await expect(cheatSheet.getByRole('button', { name: 'Close 81-Fan Cheat Sheet' })).toBeHidden()
  await expect(cheatSheet.getByRole('tablist', { name: 'Cheat sheet pages' })).toBeHidden()
  const printPages = page.getByTestId('cheat-sheet-print-page')
  await expect(printPages).toHaveCount(3)
  expect(await printPages.evaluateAll((pages) => pages.map((sheetPage) => sheetPage.ownerDocument.defaultView!.getComputedStyle(sheetPage).breakAfter))).toEqual(['page', 'page', 'auto'])
  expect(await printPages.evaluateAll((pages) => pages.map((sheetPage) => sheetPage.ownerDocument.defaultView!.getComputedStyle(sheetPage).display))).toEqual(['flex', 'flex', 'flex'])
  expect(await printPages.locator('[data-print-fan-id]').evaluateAll((rows) => new Set(rows.map((row) => row.getAttribute('data-print-fan-id'))).size)).toBe(81)
  const printStructure = await printPages.evaluateAll((pages) => pages.map((sheetPage) => ({
    pointGroups: [...sheetPage.querySelectorAll('[data-print-points]')].map((group) => Number(group.getAttribute('data-print-points'))),
    groupsAreStacked: [...sheetPage.querySelectorAll('[data-print-points]')].every((group, index, groups) => index === 0 || group.getBoundingClientRect().top >= groups[index - 1]!.getBoundingClientRect().bottom - 0.5),
    groupsAreFullWidth: [...sheetPage.querySelectorAll('[data-print-points]')].every((group) => Math.abs(group.getBoundingClientRect().width - sheetPage.querySelector('.cheat-sheet-print-groups')!.getBoundingClientRect().width) <= 0.5),
    fanGridsUseRowFlow: [...sheetPage.querySelectorAll('.cheat-sheet-fan-grid')].every((grid) => sheetPage.ownerDocument.defaultView!.getComputedStyle(grid).gridAutoFlow === 'row'),
    fanIdsAreRowMajor: [...sheetPage.querySelectorAll('.cheat-sheet-fan-grid')].every((grid) => {
      const cards = [...grid.querySelectorAll('[data-print-fan-id]')]
      return cards.every((card, index) => {
        if (index === 0) return true
        const previous = cards[index - 1]!.getBoundingClientRect()
        const current = card.getBoundingClientRect()
        return Math.abs(current.top - previous.top) <= 0.5 ? current.left > previous.left : current.top > previous.top
      })
    }),
  })))
  expect(printStructure.map(({ pointGroups }) => pointGroups)).toEqual([[88, 64, 48, 32], [24, 16, 12, 8], [6, 4, 2, 1]])
  expect(printStructure.every(({ groupsAreStacked, groupsAreFullWidth, fanGridsUseRowFlow, fanIdsAreRowMajor }) => groupsAreStacked && groupsAreFullWidth && fanGridsUseRowFlow && fanIdsAreRowMajor)).toBe(true)
  const printPageDimensions = await printPages.evaluateAll((pages) => pages.map((sheetPage) => ({ clientHeight: sheetPage.clientHeight, clientWidth: sheetPage.clientWidth, scrollHeight: sheetPage.scrollHeight, scrollWidth: sheetPage.scrollWidth })))
  for (const dimensions of printPageDimensions) {
    expect(dimensions.scrollHeight).toBeLessThanOrEqual(dimensions.clientHeight)
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth)
  }
  const printContainment = await printPages.evaluateAll((pages) => pages.flatMap((sheetPage) => {
    const pageRect = sheetPage.getBoundingClientRect()
    const footerTop = sheetPage.querySelector('footer')!.getBoundingClientRect().top
    return [...sheetPage.querySelectorAll('.cheat-sheet-print-header, .cheat-sheet-print-intro, .cheat-sheet-point-group, .cheat-sheet-fan-row')].flatMap((element) => {
      const rect = element.getBoundingClientRect()
      const fits = rect.left >= pageRect.left - 0.5 && rect.right <= pageRect.right + 0.5 && rect.top >= pageRect.top - 0.5 && rect.bottom <= footerTop + 0.5
      return fits ? [] : [{ page: sheetPage.getAttribute('data-page'), fan: element.getAttribute('data-print-fan-id'), text: element.textContent?.slice(0, 60), rect: rect.toJSON(), pageRect: pageRect.toJSON(), footerTop }]
    })
  }))
  expect(printContainment, 'Every printed group/card must fit above its footer').toEqual([])
  const printType = await printPages.first().evaluate((sheetPage) => {
    const view = sheetPage.ownerDocument.defaultView!
    return {
      title: Number.parseFloat(view.getComputedStyle(sheetPage.querySelector('h2')!).fontSize),
      fanName: Number.parseFloat(view.getComputedStyle(sheetPage.querySelector('.cheat-sheet-fan-name')!).fontSize),
      description: Number.parseFloat(view.getComputedStyle(sheetPage.querySelector('.cheat-sheet-fan-description')!).fontSize),
      tileWidth: Number.parseFloat(view.getComputedStyle(sheetPage.querySelector('.cheat-sheet-mini-tile')!).width),
    }
  })
  expect(printType.title).toBeGreaterThanOrEqual(29)
  expect(printType.fanName).toBeGreaterThanOrEqual(11)
  expect(printType.description).toBeGreaterThanOrEqual(10)
  expect(printType.tileWidth).toBeGreaterThanOrEqual(12)
  // Also exercise systems without Arial/Aptos Narrow. Keep the default-font
  // checks above, then require the wider fallback to fit without clipping.
  // A constructed sheet, because the security policy blocks injected style tags.
  await page.evaluate(`{
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('@media print { .cheat-sheet-fan-name, .cheat-sheet-fan-description { font-family: Arial, sans-serif !important; } }')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  }`)
  expect(await printPages.evaluateAll((pages) => pages.every((sheetPage) => {
    const pageRect = sheetPage.getBoundingClientRect()
    const footerTop = sheetPage.querySelector('footer')!.getBoundingClientRect().top
    return sheetPage.scrollHeight <= sheetPage.clientHeight && sheetPage.scrollWidth <= sheetPage.clientWidth
      && [...sheetPage.querySelectorAll('.cheat-sheet-fan-row')].every((element) => {
        const rect = element.getBoundingClientRect()
        return rect.left >= pageRect.left - 0.5 && rect.right <= pageRect.right + 0.5 && rect.bottom <= footerTop + 0.5
      })
  }))).toBe(true)
  await page.emulateMedia({ media: 'screen' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await cheatSheet.getByRole('button', { name: 'Close 81-Fan Cheat Sheet' }).click()
  await expect(cheatSheet).toHaveCount(0)
  await expect(guide.getByRole('heading', { name: 'What Should I Aim For?' })).toBeVisible()
  await guide.getByRole('button', { name: '‹ Back' }).click()
  await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Help' }).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByTestId('wall-count')).toHaveText(wallBefore!)
})

test('independent play removes strategic assistance but keeps the scoring reference and game playable', async ({ page }) => {
  test.slow()
  await page.getByRole('link', { name: 'Start Playing Free' }).first().click()
  await page.getByRole('radio', { name: "I'll Play Independently" }).check()
  await page.getByRole('button', { name: 'Start Game' }).click()
  await expect(page.getByTestId('game-stage')).toBeVisible()
  await expect(page.getByTestId('game-board')).not.toHaveAttribute('aria-busy', 'true', { timeout: 60_000 })
  await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hand info' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tile counts' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '81-Fan Cheat Sheet' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Fan encyclopedia' }).click()
  const encyclopedia = page.getByRole('dialog', { name: 'Fan encyclopedia' })
  await expect(encyclopedia).toBeVisible()
  await encyclopedia.getByRole('textbox', { name: 'Search fans' }).fill('Dragon Pung')
  await encyclopedia.getByRole('button', { name: '81-Fan Cheat Sheet' }).click()
  await page.getByRole('dialog', { name: 'MCR 81-Fan Cheat Sheet' }).getByRole('button', { name: 'Close 81-Fan Cheat Sheet' }).click()
  await expect(encyclopedia.getByRole('textbox', { name: 'Search fans' })).toHaveValue('Dragon Pung')
  await encyclopedia.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('list', { name: 'Your hand' }).getByRole('listitem').first().dblclick()
  await expect(page.getByRole('list', { name: 'You discards' }).getByRole('listitem')).toHaveCount(1)
})

test('landing and account forms remain usable at configured iPad viewport', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Start Playing Free' }).first()).toBeVisible()
  const benefits = page.locator('section[aria-labelledby="benefits-heading"]')
  await expect(benefits.getByRole('heading', { name: 'Learn by playing' })).toBeVisible()
  await expect(benefits.getByRole('heading', { name: 'Understand why' })).toBeVisible()
  await expect(benefits.getByRole('heading', { name: 'Get help when you want it' })).toBeVisible()
  const how = page.locator('section[aria-labelledby="how-heading"]')
  expect(await how.getByRole('listitem').locator('h3').allTextContents()).toEqual([
    'Learn the basics',
    'Practice without scoring',
    'Learn MCR scoring',
    'Play full MCR',
  ])
  await page.getByRole('link', { name: 'Create Account' }).first().click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel('Password')).toBeVisible()
})
