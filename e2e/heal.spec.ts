import { existsSync, readFileSync } from 'node:fs'
import { type Server, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { expect, test } from '@playwright/test'

const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }

/** A server that can release a "new version" and, like the first release, answer missing scripts with the home page. */
class Site {
  release = 1
  swapping = false
  private server: Server = createServer((req, res) => {
    const path = req.url === '/' ? '/index.html' : req.url!.split('?')[0]!
    const script = /^\/assets\/(index|Round)-.*\.js$/.test(path)
    const file = `dist${this.swapping && script ? '/index.html' : path}`
    if (!existsSync(file)) { res.writeHead(404).end(); return }
    let body: Buffer | string = readFileSync(file)
    // The first release had no recovery script in the page, and its service worker could not repair anything.
    if (this.release === 1 && file.endsWith('index.html')) body = body.toString().replace(/<script>[\s\S]*?<\/script>/, '')
    if (this.release === 1 && path === '/sw-heal.js') body = ''
    if (path === '/sw.js') body = `${body}\n// release ${this.release}`
    if (this.release === 1 && path === '/sw.js') body = body.toString().replace(/(url:"index\.html",revision:")/, '$1first-')
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body)
  })
  async open() {
    await new Promise<void>((done) => this.server.listen(0, done))
    return `http://localhost:${(this.server.address() as AddressInfo).port}/`
  }
  close() { this.server.closeAllConnections(); this.server.close() }
}

// This happened for real: during an update the browser saved the home page under a script's name. Every later visit
// used that broken offline copy, so the page stayed blank however often it was refreshed.
test('a new version repairs a broken offline copy', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot take WebKit service workers offline')
  const site = new Site()
  const start = page.getByRole('button', { name: 'Start round' })
  try {
    const url = await site.open()
    // Load the page, then swap versions before the service worker saves its copy.
    await context.route('**/sw.js', async (route) => { site.swapping = true; await route.continue() })
    await page.goto(url)
    await expect(start).toBeVisible()
    site.swapping = true
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.unroute('**/sw.js')
    // Make sure the saved scripts are bad, whichever came first.
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) {
          if (/assets\/(index|Round)-.*\.js/.test(request.url)) await cache.put(request, new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }))
        }
      }
    })
    await page.reload()
    await page.waitForTimeout(1500)
    await expect(start).toBeHidden()

    site.swapping = false
    site.release = 2
    await page.reload()
    await expect(start).toBeVisible({ timeout: 20_000 })
    await context.setOffline(true)
    await page.reload()
    await expect(start).toBeVisible()
  } finally { site.close() }
})
