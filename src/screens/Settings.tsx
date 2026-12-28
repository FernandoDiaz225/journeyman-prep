import { type Settings as Values, useApp } from '../store'
import { T } from '../strings'
import { Icon, Segments, Sheet, Switch } from '../ui'

export function Settings({ onClose }: { onClose: () => void }) {
  const { s, act, toast, soon } = useApp()
  const v = s.settings
  const set = (change: Partial<Values>) => act({ do: 'set', change })
  const later: [string, string][] = [
    [T.soonReview, T.soonReviewText], [T.soonBackup, T.soonBackupText], [T.soonInstall, T.soonInstallText], [T.soonUpdate, T.soonUpdateText],
  ]
  return (
    <Sheet title={T.settings} onClose={onClose}>
      <Switch label={T.timerMode} text={T.timerModeText} on={v.timer} onFlip={() => set({ timer: !v.timer })} />
      <Switch label={T.unlockAll} text={T.unlockAllText} on={v.unlockAll} onFlip={() => set({ unlockAll: !v.unlockAll })} />
      <h3>{T.passScore}</h3>
      <Segments label={T.passScore} value={v.pass} options={[[70, '70%'], [75, '75%']]} onPick={(pass) => set({ pass })} />
      <h3>{T.appearance}</h3>
      <Segments label={T.appearance} value={v.theme} options={[['auto', T.auto], ['light', T.light], ['dark', T.dark]]} onPick={(theme) => set({ theme })} />
      <h3>{T.textSize}</h3>
      <Segments label={T.textSize} value={v.size} options={[['normal', T.sizeNormal], ['large', T.sizeLarge], ['largest', T.sizeLargest]]} onPick={(size) => set({ size })} />
      <h3>{T.font}</h3>
      <Segments label={T.font} value={v.font} options={[['standard', T.fontStandard], ['easy', T.fontEasy]]} onPick={(font) => set({ font })} />
      <h3>{T.more}</h3>
      <ul className="rows">
        {later.map(([title, text]) => <li key={title}><button className="row" onClick={() => soon(title, text)}><span className="grow">{title}<small>{T.comingSoon}</small></span><Icon name="next" /></button></li>)}
        <li><button className="row warn" onClick={() => { const before = s; act({ do: 'erase' }); onClose(); toast(T.erased, () => act({ do: 'restore', state: before })) }}>{T.erase}</button></li>
      </ul>
    </Sheet>
  )
}
