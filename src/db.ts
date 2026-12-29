import Dexie, { type EntityTable } from 'dexie'
import { type State, repair } from './store'

/** The sync code is kept apart from progress, so it never ends up in a backup file. */
export interface Saved { code: string | null; at: number | null }

const db = new Dexie('journeyman-prep') as Dexie & { saves: EntityTable<{ id: string; state: State }, 'id'>; sync: EntityTable<Saved & { id: string }, 'id'> }
db.version(1).stores({ saves: 'id' })
db.version(2).stores({ sync: 'id' })

const OLD_KEY = 'journeyman-prep/v1'

/** Reads saved progress. If the phone blocks the database, it falls back to simple storage. */
export async function load(knownIds: ReadonlySet<string>): Promise<State> {
  try {
    const row = await db.saves.get('current')
    if (row) return repair(row.state, knownIds)
  } catch { /* try the fallback */ }
  try { return repair(JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null'), knownIds) } catch { return repair(null, knownIds) }
}

export async function save(state: State) {
  try { await db.saves.put({ id: 'current', state }) } catch {
    try { localStorage.setItem(OLD_KEY, JSON.stringify(state)) } catch { /* keep going without saving */ }
  }
}

export async function loadSync(): Promise<Saved> {
  try {
    const row = await db.sync.get('current')
    return { code: row?.code ?? null, at: row?.at ?? null }
  } catch { return { code: null, at: null } }
}
export async function saveSync(saved: Saved) {
  try { await db.sync.put({ id: 'current', ...saved }) } catch { /* the code is still on screen to copy */ }
}

/** Asks the phone not to clear the app's storage when it runs low. */
export const keepStorage = () => void navigator.storage?.persist?.().catch(() => false)

const APP = 'journeyman-prep'
export const backupText = (state: State) => JSON.stringify({ app: APP, version: 1, savedAt: new Date().toISOString(), state })

export function readBackup(text: string, knownIds: ReadonlySet<string>): State | null {
  try {
    const file = JSON.parse(text) as { app?: string; state?: unknown }
    return file.app === APP && file.state ? repair(file.state, knownIds) : null
  } catch { return null }
}

export function download(name: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** Today on this phone, as YYYY-MM-DD. */
export function today() {
  const d = new Date()
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
