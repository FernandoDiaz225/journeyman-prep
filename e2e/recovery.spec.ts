import { expect, test } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

test('recovers by itself when a file is missing during an update', async ({ page }) => {
  let failed = 0
  await page.route('**/assets/index-*.js', (route) => (failed++ < 2 ? route.fulfill({ status: 404, body: '' }) : route.continue()))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Start round' })).toBeVisible({ timeout: 15_000 })
  expect(failed).toBeGreaterThanOrEqual(3)
})

test('says so instead of staying blank when it cannot load at all', async ({ page }) => {
  await page.route('**/assets/Round-*.js', (route) => route.fulfill({ status: 404, body: '' }))
  await page.goto('/')
  await expect(page.getByText('The app could not load')).toBeVisible({ timeout: 20_000 })
})

test('a missing file is a 404, not the home page', async ({ request }) => {
  expect((await request.get('/assets/gone.js')).status()).toBe(404)
  expect((await request.get('/')).status()).toBe(200)
})
