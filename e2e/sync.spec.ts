import { type Page, expect, test } from '@playwright/test'

const main = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function playRound(page: Page) {
  await main(page, 'Start round').click()
  for (let i = 0; i < 14; i++) {
    await expect(page.locator('.round .meta').first()).toContainText(`Question ${i + 1} of 14`)
    await page.locator('.options button').first().click()
    await main(page, 'Check answer').click()
    await main(page, i < 13 ? 'Next question' : 'See results').click()
  }
  await main(page, 'Back to levels').last().click()
}
async function openSync(page: Page) {
  await main(page, 'Settings').click()
  await page.getByRole('button', { name: /^Sync between phones/ }).click()
}
async function closeAll(page: Page) {
  await main(page, 'Close').last().click()
  await main(page, 'Close').last().click()
}
const tested = async (page: Page) => {
  await main(page, 'Progress').click()
  const n = await page.locator('.pane[data-on=true] .status:not(.untested)').count()
  await main(page, 'Study').click()
  return n
}

test('a second phone picks up the first one, and both stay in step', async ({ browser }, info) => {
  const a = await (await browser.newContext(info.project.use)).newPage()
  const b = await (await browser.newContext(info.project.use)).newPage()
  await a.goto('/'); await b.goto('/')

  await playRound(a)
  await openSync(a)
  await a.screenshot({ path: 'test-results/syncoff.png' })
  await main(a, 'Turn on sync').click()
  await expect(a.getByText(/^Saved online/).last()).toBeVisible()
  const code = (await a.locator('.code').textContent())!
  expect(code).toMatch(/^(\w{4}-){4}\w{4}$/)
  await a.screenshot({ path: 'test-results/sync.png' })
  await closeAll(a)

  await openSync(b)
  await b.getByLabel('Sync code').fill('ABCD')
  await main(b, 'Use this code').click()
  await expect(b.getByRole('alert')).toContainText('20 letters')
  await b.getByLabel('Sync code').fill('0000-0000-0000-0000-0000')
  await main(b, 'Use this code').click()
  await expect(b.getByRole('alert')).toContainText('Nothing is saved with that code')
  await b.getByLabel('Sync code').fill(code.toLowerCase())
  await main(b, 'Use this code').click()
  await expect(b.getByText('Synced with your other phone')).toBeVisible()
  await main(b, 'Close').last().click()
  expect(await tested(b)).toBe(10)

  // The second phone plays offline, then comes back.
  await b.context().setOffline(true)
  await playRound(b)
  await b.context().setOffline(false)
  await openSync(b)
  await main(b, 'Sync now').click()
  await expect(b.getByText(/^Saved online/).last()).toBeVisible()
  await openSync(a)
  await main(a, 'Sync now').click()
  await expect(a.getByText(/^Saved online/).last()).toBeVisible()
  await closeAll(a)
  // The first phone now has the same questions to go over as the second one, which played last.
  const toGoOver = async (page: Page) => {
    await page.getByRole('button', { name: 'Progress', exact: true }).click()
    return page.getByRole('button', { name: /Practice your misses/ }).textContent()
  }
  await closeAll(b)
  const second = await toGoOver(b)
  await expect.poll(() => toGoOver(a)).toBe(second)
})

test('the API protects and checks what it saves', async ({ request }) => {
  const url = '/api/progress'
  const code = Array.from({ length: 20 }, () => 'ABCDEFGH23456789'[Math.floor(Math.random() * 16)]).join('')
  const headers = { Authorization: `Bearer ${code}` }
  expect((await request.get(url)).status()).toBe(401)
  expect((await request.get(url, { headers: { Authorization: 'Bearer short' } })).status()).toBe(401)
  expect((await request.get(url, { headers })).status()).toBe(404)
  expect((await request.put(url, { headers, data: { version: 0, data: [] } })).status()).toBe(400)
  expect((await request.put(url, { headers, data: { version: 0, data: { n: 1 } } })).status()).toBe(200)
  expect((await request.put(url, { headers, data: { version: 0, data: { n: 2 } } })).status()).toBe(409)
  expect((await request.put(url, { headers, data: { version: 1, data: { n: 3 } } })).status()).toBe(200)
  expect((await request.put(url, { headers, data: { version: 1, data: { n: 4 } } })).status()).toBe(409)
  expect(await (await request.get(url, { headers })).json()).toEqual({ version: 2, data: { n: 3 } })
  expect((await request.put(url, { headers, data: { version: 2, data: { big: 'x'.repeat(1_000_001) } } })).status()).toBe(413)
  expect((await request.delete(url, { headers })).status()).toBe(204)
  expect((await request.get(url, { headers })).status()).toBe(404)
  expect((await request.get('/api/other', { headers })).status()).toBe(404)
})
