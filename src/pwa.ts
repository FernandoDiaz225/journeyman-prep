import { registerSW } from 'virtual:pwa-register'

let registration: ServiceWorkerRegistration | undefined
let waiting = false

/** Starts offline support. Calls back when a new version is ready to load. */
export function startOffline(onReady: (update: () => void) => void) {
  const update = registerSW({
    onNeedRefresh() { waiting = true; onReady(() => void update(true)) },
    onRegisteredSW(_url, r) { registration = r },
  })
}

/** Looks for a new version. Resolves to true if one is on its way. */
export async function checkForUpdate(): Promise<boolean> {
  if (!registration) { location.reload(); return true }
  await registration.update()
  return waiting || !!registration.installing || !!registration.waiting
}
