import { useState } from 'react'
import { useApp } from '../store'
import { T } from '../strings'
import { type SyncStatus, readCode, showCode } from '../sync'
import { Sheet } from '../ui'

export function syncText(status: SyncStatus, at: number | null): string {
  switch (status) {
    case 'off': return T.syncOff
    case 'working': return T.syncWorking
    case 'offline': return T.syncOffline
    case 'busy': return T.syncBusy
    case 'unknownCode': return T.syncUnknown
    case 'failed': return T.syncFailed
    case 'done': return at ? T.syncDone(new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) : T.syncWorking
  }
}

export function SyncSheet({ onClose }: { onClose: () => void }) {
  const { sync, toast } = useApp()
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const done = (text: string) => { onClose(); toast({ text }) }

  const join = async () => {
    const code = readCode(typed)
    if (!code) return setError(T.syncBadCode)
    setError('')
    setBusy(true)
    const why = await sync.useCode(code)
    setBusy(false)
    if (why) setError(syncText(why, null))
    else done(T.syncJoined)
  }

  if (import.meta.env.MODE === 'preview') return <Sheet title={T.sync} onClose={onClose}><p>{T.syncPreview}</p></Sheet>
  if (!sync.code) {
    return (
      <Sheet title={T.sync} onClose={onClose}>
        <p>{T.syncWhat}</p>
        <button className="main" disabled={busy} onClick={() => void sync.turnOn()}>{T.syncTurnOn}</button>
        <h3>{T.syncHave}</h3>
        <label className="field">{T.syncCode}
          <input id="sync-code" value={typed} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="second wide" disabled={busy || !typed.trim()} onClick={() => void join()}>{busy ? T.syncWorking : T.syncUse}</button>
      </Sheet>
    )
  }
  const shown = showCode(sync.code)
  return (
    <Sheet title={T.sync} onClose={onClose}>
      <p role="status">{syncText(sync.status, sync.at)}</p>
      <p className="code">{shown}</p>
      <p>{T.syncKeep}</p>
      <button className="main" onClick={() => navigator.clipboard.writeText(shown).then(() => done(T.copied), () => setError(T.copyFailed))}>{T.syncCopy}</button>
      <button className="second wide" disabled={sync.status === 'working'} onClick={() => void sync.now()}>{T.syncNow}</button>
      <p className="meta gap">{T.syncNotIncluded}</p>
      <ul className="rows">
        <li><button className="row" onClick={() => { sync.turnOff(); done(T.syncTurnedOff) }}><span className="grow">{T.syncTurnOff}<small>{T.syncTurnOffText}</small></span></button></li>
        <li><button className="row warn" onClick={() => void sync.deleteOnline().then((ok) => (ok ? done(T.syncDeleted) : setError(T.syncFailed)))}><span className="grow">{T.syncDelete}<small>{T.syncDeleteText}</small></span></button></li>
      </ul>
      {error && <p role="alert" className="error">{error}</p>}
    </Sheet>
  )
}
