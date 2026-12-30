import { useRef, useState } from 'react'
import { BANK } from '../bank'
import { backupText, download, readBackup, today } from '../db'
import { checkForUpdate } from '../pwa'
import { type Settings as Values, useApp } from '../store'
import { T } from '../strings'
import { Books } from './Extras'
import { SyncSheet, syncText } from './Sync'
import { Icon, Segments, Sheet, Switch } from '../ui'

export function Settings({ onClose }: { onClose: () => void }) {
  const { s, act, toast, openReview, sync } = useApp()
  const [syncing, setSyncing] = useState(false)
  const [install, setInstall] = useState(false)
  const [books, setBooks] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const v = s.settings
  const set = (change: Partial<Values>) => act({ do: 'set', change })
  const done = (text: string) => { onClose(); toast({ text }) }
  const load = async (picked: File | undefined) => {
    if (!picked) return
    const before = s
    const state = readBackup(await picked.text(), new Set(BANK.map((q) => q.id)))
    if (!state) return done(T.restoreBad)
    act({ do: 'restore', state })
    onClose()
    toast({ text: T.restored, label: T.undo, run: () => act({ do: 'restore', state: before }) })
  }
  const more: [string, string, () => void][] = [
    [T.books, T.booksText, () => setBooks(true)],
    [T.install, T.installText, () => setInstall(true)],
    [T.backup, T.backupText, () => { download(`journeyman-prep-${today()}.json`, backupText(s)); done(T.backupSaved) }],
    [T.restore, T.restoreText, () => file.current?.click()],
    [T.review, T.reviewText, () => { onClose(); openReview(null) }],
    [T.update, T.updateText, () => { checkForUpdate().then((found) => done(found ? T.updateComing : T.updateNone), () => done(T.updateFailed)) }],
  ]
  return (
    <Sheet title={T.settings} onClose={onClose}>
      <button className="row" onClick={() => setSyncing(true)}><span className="grow">{T.sync}<small>{syncText(sync.status, sync.at)}</small></span><Icon name="next" /></button>
      <Switch label={T.unlockAll} text={T.unlockAllText} on={v.unlockAll} onFlip={() => set({ unlockAll: !v.unlockAll })} />
      <Switch label={T.draftsOn} text={T.draftsText} on={v.drafts} onFlip={() => set({ drafts: !v.drafts })} />
      <Switch label={T.streakOn} text={T.streakOnText} on={v.streak} onFlip={() => set({ streak: !v.streak })} />
      <h3>{T.passScore}</h3>
      <Segments label={T.passScore} value={v.pass} options={[[70, '70%'], [75, '75%']]} onPick={(pass) => set({ pass })} />
      <h3>{T.appearance}</h3>
      <Segments label={T.appearance} value={v.theme} options={[['auto', T.auto], ['light', T.light], ['dark', T.dark]]} onPick={(theme) => set({ theme })} />
      <h3>{T.textSize}</h3>
      <Segments label={T.textSize} value={v.size} options={[['normal', T.sizeNormal], ['large', T.sizeLarge], ['largest', T.sizeLargest]]} onPick={(size) => set({ size })} />
      <h3>{T.font}</h3>
      <Segments label={T.font} value={v.font} options={[['standard', T.fontStandard], ['easy', T.fontEasy]]} onPick={(font) => set({ font })} />
      <h3>{T.more}</h3>
      <input ref={file} type="file" accept="application/json,.json" hidden aria-label={T.restore} onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
      <ul className="rows">
        {more.map(([title, text, run]) => <li key={title}><button className="row" onClick={run}><span className="grow">{title}<small>{text}</small></span><Icon name="next" /></button></li>)}
        <li><button className="row warn" onClick={() => { const before = s; act({ do: 'erase', at: Date.now() }); onClose(); toast({ text: T.erased, label: T.undo, run: () => act({ do: 'restore', state: before }) }) }}>{T.erase}</button></li>
      </ul>
      {syncing && <SyncSheet onClose={() => setSyncing(false)} />}
      {books && <Books onClose={() => setBooks(false)} />}
      {install && (
        <Sheet title={T.install} onClose={() => setInstall(false)}>
          <h3>{T.installIphone}</h3>
          <ol className="steps">{T.installIphoneSteps.map((x) => <li key={x}>{x}</li>)}</ol>
          <h3>{T.installAndroid}</h3>
          <ol className="steps">{T.installAndroidSteps.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="meta">{T.installNote}</p>
        </Sheet>
      )}
    </Sheet>
  )
}
