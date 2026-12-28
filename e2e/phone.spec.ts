import { type Page, expect, test } from '@playwright/test'

const main = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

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
