import { useCallback, useEffect, useRef, useState } from 'react'
import { type Saved, saveSync } from './db'
import { type Progress, merge, progressSchema, same } from './progress'

// Letters and digits that are hard to mix up: no I, L, O or U.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const LENGTH = 20

/** 20 characters of 5 random bits each. */
export const makeCode = () => [...crypto.getRandomValues(new Uint8Array(LENGTH))].map((n) => ALPHABET[n & 31]).join('')
export const showCode = (code: string) => code.match(/.{4}/g)!.join('-')

/** Cleans up a typed code: spaces, dashes, small letters, and O, I or L typed for 0 or 1. */
export function readCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s\-–—]/g, '').replaceAll('O', '0').replace(/[IL]/g, '1')
  return code.length === LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null
}

export class SyncError extends Error {
  constructor(readonly why: 'offline' | 'unknownCode' | 'busy' | 'failed') { super(why) }
}

async function call(code: string, method: 'GET' | 'PUT' | 'DELETE', body?: unknown): Promise<Response> {
  let res: Response
  try {
    res = await fetch('/api/progress', { method, headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' }, body: body === undefined ? null : JSON.stringify(body) })
  } catch { throw new SyncError('offline') }
  if (res.ok || res.status === 404 || res.status === 409) return res
  throw new SyncError(res.status === 429 ? 'busy' : 'failed')
}

async function pull(code: string): Promise<{ version: number; data: Progress } | null> {
  const res = await call(code, 'GET')
  if (res.status === 404) return null
  try {
    const { version, data } = await res.json() as { version: number; data: unknown }
    return { version, data: progressSchema.parse(data) }
  } catch { throw new SyncError('failed') }
}

/**
 * Loads the online copy, combines it with this phone and saves the result if it is different.
 * If another phone saves in between, the server says 409 and this starts over with the newer copy.
 */
export async function syncOnce(code: string, local: () => Progress, joining = false): Promise<Progress> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const remote = await pull(code)
    if (!remote && joining) throw new SyncError('unknownCode')
    const merged = remote ? merge(local(), remote.data) : local()
    if (remote && same(merged, remote.data)) return merged
    const res = await call(code, 'PUT', { version: remote?.version ?? 0, data: merged })
    if (res.ok) return merged
  }
  throw new SyncError('busy')
}

export type SyncStatus = 'off' | 'working' | 'done' | SyncError['why']
export interface Sync {
  code: string | null
  status: SyncStatus
  /** Time of the last good sync */
  at: number | null
  turnOn: () => Promise<void>
  /** Returns null when it worked, or why it did not. */
  useCode: (code: string) => Promise<SyncError['why'] | null>
  now: () => Promise<void>
  turnOff: () => void
  deleteOnline: () => Promise<boolean>
}

/** Longer than the Undo message stays up, so an undone erase is never sent. */
const WAIT = 8000

export function useSync(initial: Saved, progress: Progress, onMerge: (p: Progress) => void): Sync {
  const [saved, setSaved] = useState(initial)
  const [status, setStatus] = useState<SyncStatus>(initial.code ? 'done' : 'off')
  const latest = useRef(progress)
  latest.current = progress
  const deliver = useRef(onMerge)
  deliver.current = onMerge
  const running = useRef<Promise<SyncError['why'] | null> | null>(null)
  const { code } = saved
  const codeNow = useRef(code)
  codeNow.current = code

  const keep = (next: Saved) => { codeNow.current = next.code; setSaved(next); void saveSync(next) }

  const go = useCallback(async (target: string, joining = false) => {
    if (running.current) await running.current
    const work = (async () => {
      setStatus('working')
      try {
        const merged = await syncOnce(target, () => latest.current, joining)
        // Turned off, or switched to another code, while waiting.
        if (!joining && codeNow.current !== target) return null
        deliver.current(merged)
        keep({ code: target, at: Date.now() })
        setStatus('done')
        return null
      } catch (error) {
        const why = error instanceof SyncError ? error.why : 'failed'
        setStatus(codeNow.current ? why : 'off')
        return why
      }
    })()
    running.current = work
    const result = await work
    running.current = null
    return result
  }, [])

  // At launch, when the phone comes back online, and when the app is opened or left.
  useEffect(() => {
    if (!code) return
    const now = () => void go(code)
    now()
    window.addEventListener('online', now)
    document.addEventListener('visibilitychange', now)
    return () => { window.removeEventListener('online', now); document.removeEventListener('visibilitychange', now) }
  }, [code, go])

  // Soon after something changes.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!code) return
    const id = setTimeout(() => void go(code), WAIT)
    return () => clearTimeout(id)
  }, [progress, code, go])

  return {
    code, status, at: saved.at,
    turnOn: async () => {
      const fresh = makeCode()
      keep({ code: fresh, at: null })
    },
    useCode: (typed) => go(typed, true),
    now: async () => { if (code) await go(code) },
    turnOff: () => { keep({ code: null, at: null }); setStatus('off') },
    deleteOnline: async () => {
      if (!code) return true
      if (running.current) await running.current
      try { await call(code, 'DELETE') } catch { return false }
      keep({ code: null, at: null })
      setStatus('off')
      return true
    },
  }
}
