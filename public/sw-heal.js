// Loaded by the service worker. If the offline copy holds a broken file (the home page saved under a script's name),
// the new version takes over right away, replaces the bad files and reloads the page. Without this, a blank page
// could never ask for the update that would fix it.
{
  let healing = false

  async function badFiles() {
    const bad = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
        if (!/\.(js|css)$/.test(new URL(request.url).pathname)) continue
        const type = (await cache.match(request))?.headers.get('content-type') ?? ''
        if (type.includes('html')) bad.push({ cache, request })
      }
    }
    return bad
  }

  self.addEventListener('install', (event) => event.waitUntil((async () => {
    healing = (await badFiles()).length > 0
    if (healing) await self.skipWaiting()
  })()))

  self.addEventListener('activate', (event) => event.waitUntil((async () => {
    const bad = await badFiles()
    if (!bad.length && !healing) return
    for (const { cache, request } of bad) {
      const fresh = await fetch(request.url, { cache: 'reload' }).catch(() => null)
      if (fresh?.ok && !(fresh.headers.get('content-type') ?? '').includes('html')) await cache.put(request, fresh)
      else await cache.delete(request)
    }
    await self.clients.claim()
    for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(page.url).catch(() => {})
  })()))
}
