import { type Page, expect, test } from '@playwright/test'

const main = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

/** Saving takes a moment. Waits until the picked answer is in the phone's database, so a reload cannot beat it. */
const answerSaved = (page: Page) => expect.poll(() => page.evaluate(() => new Promise<boolean>((done) => {
  const open = indexedDB.open('journeyman-prep')
  open.onsuccess = () => {
    const get = open.result.transaction('saves').objectStore('saves').get('current')
    get.onsuccess = () => { open.result.close(); done(typeof get.result?.state.round?.picked === 'number') }
  }
}))).toBe(true)

test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(main(page, 'Start round')).toBeVisible() })

test('plays a round to the results and updates progress', async ({ page }) => {
  await main(page, 'Start round').click()
  for (let i = 0; i < 7; i++) {
    await expect(page.locator('.round .meta').first()).toContainText(`Question ${i + 1} of 7`)
    await expect(main(page, 'Pick an answer')).toBeDisabled()
    if (i === 0) { await page.getByRole('button', { name: /Show hint/ }).click(); await page.screenshot({ path: 'test-results/q.png' }) }
    await page.locator('.options button').first().click()
    await main(page, 'Check answer').click()
    await expect(page.locator('.options .good')).toHaveCount(1)
    if (i === 1) await page.screenshot({ path: 'test-results/answer.png' })
    await fits(page)
    await main(page, i < 6 ? 'Next question' : 'See results').click()
  }
  await expect(page.getByText('out of 14')).toBeVisible()
  await page.screenshot({ path: 'test-results/result.png' })
  await main(page, 'Progress').click()
  await expect(page.locator('.status:not(.untested)').first()).toBeVisible()
  await page.screenshot({ path: 'test-results/progress.png' })
})

test('comes back paused where it left off after the app closes', async ({ page }) => {
  await main(page, 'Start round').click()
  const question = await page.locator('h1:visible').first().textContent()
  await page.locator('.options button').nth(2).click()
  await answerSaved(page)
  await page.reload()
  await expect(page.getByText('Paused', { exact: true })).toBeVisible()
  await main(page, 'Resume').click()
  await expect(page.locator('.round h1')).toHaveText(question!)
  await expect(page.locator('.options .picked')).toHaveCount(1)
  await main(page, 'Exam').click()
  await expect(page.locator('.mini')).toBeVisible()
  await page.screenshot({ path: 'test-results/exam.png' })
  // The content must end where the bottom bar starts, also when the mini bar makes it taller.
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('.pane[data-on=true]')!.getBoundingClientRect().bottom - document.querySelector('.bar')!.getBoundingClientRect().top))).toBeLessThan(1)
})

test('search ignores accents and survives switching tabs', async ({ page }) => {
  await main(page, 'Progress').click()
  await page.getByRole('searchbox').fill('BÓX')
  await expect(page.locator('.pane[data-on=true] .rows .row')).toHaveText([/Box fill/, /junction boxes/])
  await main(page, 'Study').click()
  await main(page, 'Progress').click()
  await expect(page.getByRole('searchbox')).toHaveValue('BÓX')
})

test('works at the largest text size, and tap areas are at least 44px', async ({ page }) => {
  await page.screenshot({ path: 'test-results/home.png' })
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.screenshot({ path: 'test-results/settings.png' })
  await main(page, 'Largest').click()
  await main(page, 'Dark').click()
  await main(page, 'Close').click()
  await page.waitForTimeout(200)
  await page.screenshot({ path: 'test-results/largest.png' })
  for (const tab of ['Study', 'Progress', 'Exam']) {
    await main(page, tab).click()
    await fits(page)
    const small = await page.locator('button:visible').evaluateAll((all) => all.filter((b) => !b.closest('[inert]')).map((b) => b.getBoundingClientRect()).filter((b) => b.height < 44 || b.width < 44).length)
    expect(small).toBe(0)
  }
})

test('erasing progress can be undone', async ({ page }) => {
  await main(page, 'Start round').click()
  await main(page, 'Back to levels').click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await main(page, 'Erase progress').click()
  await expect(main(page, 'Start round')).toBeVisible()
  await main(page, 'Undo').click()
  await expect(main(page, 'Resume')).toBeVisible()
})

test('runs an exam block, a break and an early finish', async ({ page }) => {
  await main(page, 'Exam').click()
  await main(page, 'Start exam').click()
  for (let i = 0; i < 7; i++) {
    await expect(page.locator('.round .meta')).toContainText(`Question ${i + 1} of 80`)
    if (i !== 2) await page.locator('.options button').first().click()
    if (i === 2) await main(page, 'Flag this question').click()
    if (i < 6) await main(page, 'Next').click()
  }
  await page.screenshot({ path: 'test-results/examrun.png' })
  await main(page, 'Review and finish').click()
  await expect(page.getByText('1 question here has no answer yet.')).toBeVisible()
  await page.screenshot({ path: 'test-results/overview.png' })
  // The real clock keeps going after a reload, and answers are kept.
  await page.reload()
  await main(page, 'All questions').click()
  await expect(page.locator('.numbers .done')).toHaveCount(6)
  await main(page, 'End this block').click()
  await expect(page.getByText('Take a break')).toBeVisible()
  await main(page, 'Start block 2').click()
  await expect(page.locator('.round .meta')).toContainText('Question 8 of 80')
  await main(page, 'Study').click()
  await expect(page.locator('.mini')).toContainText('Exam in progress')
  await page.locator('.mini').click()
  await main(page, 'All questions').click()
  await main(page, 'End this block').click()
  await main(page, 'Finish the exam now').click()
  await main(page, 'Finish exam').click()
  await expect(page.getByRole('heading', { name: 'Not passing yet' })).toBeVisible()
  await page.screenshot({ path: 'test-results/examresult.png' })
  await fits(page)
  await main(page, 'Back to Exam').click()
  await expect(page.getByText('Past exams')).toBeVisible()
})

test('approves, edits and exports a question', async ({ page }) => {
  await main(page, 'Settings').click()
  await page.getByRole('button', { name: /^Review questions/ }).click()
  await page.screenshot({ path: 'test-results/reviewlist.png' })
  await page.locator('.over .rows .row').first().click()
  await main(page, 'I checked it, approve').click()
  await expect(page.getByText('Type your name first')).toBeVisible()
  await page.getByLabel('Your name').fill('Test Person')
  await page.screenshot({ path: 'test-results/review.png' })
  await main(page, 'I checked it, approve').click()
  await main(page, 'Edit').click()
  await page.getByLabel('Explanation').fill('')
  await main(page, 'Save changes').click()
  await expect(page.getByRole('alert')).toContainText('explanation')
  await page.getByLabel('Explanation').fill('A clearer explanation.')
  await main(page, 'Save changes').click()
  await expect(page.getByText('A clearer explanation.')).toBeVisible()
  await main(page, 'Back to levels').click()
  await main(page, 'Export').click()
  const saved = page.waitForEvent('download')
  await main(page, 'Save').click()
  expect((await saved).suggestedFilename()).toBe('level-1.json')
})

test('saves a backup and loads it after erasing', async ({ page }, info) => {
  await main(page, 'Start round').click()
  await main(page, 'Back to levels').click()
  await main(page, 'Settings').click()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Save a backup/ }).click()
  const path = info.outputPath('backup.json')
  await (await saved).saveAs(path)
  await main(page, 'Settings').click()
  await main(page, 'Erase progress').click()
  await expect(main(page, 'Start round')).toBeVisible()
  await main(page, 'Settings').click()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(main(page, 'Resume')).toBeVisible()
})

test('works with no internet after the first load', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot take WebKit service workers offline')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(0)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await main(page, 'Start round').click()
  await expect(page.locator('.round .meta').first()).toContainText('Question 1 of 7')
  await main(page, 'Back to levels').click()
  await main(page, 'Settings').click()
  await page.getByRole('button', { name: /^Review questions/ }).click()
  await expect(page.locator('.over .rows .row').first()).toBeVisible()
})
