import { useState } from 'react'
import { LEVELS } from '../bank/levels'
import { type Status, conceptStatus, fold } from '../round'
import { useApp } from '../store'
import { T } from '../strings'
import { Icon, Sheet } from '../ui'
import { Practice } from './Practice'

const INFO: Record<Status, [string, string]> = {
  untested: [T.untested, T.statusUntested], needsWork: [T.needsWork, T.statusNeedsWork],
  oneClean: [T.oneClean, T.statusOneClean], mastered: [T.mastered, T.statusMastered],
}
const FILTERS = ['all', 'needsWork', 'oneClean', 'mastered', 'untested'] as const

export function Progress() {
  const { s, act } = useApp()
  const [shown, setShown] = useState<{ name: string; level: string; status: Status } | null>(null)
  const all = LEVELS.flatMap((l) => Object.entries(l.concepts).map(([id, name]) => ({
    key: `${l.number}/${id}`, level: l.number, name, status: conceptStatus(s.concepts[`${l.number}/${id}`]),
  })))
  const mastered = all.filter((c) => c.status === 'mastered').length
  const words = fold(s.search).split(/\s+/).filter(Boolean)
  const found = all.filter((c) => (s.filter === 'all' || c.status === s.filter) && words.every((w) => fold(c.name).includes(w)))
  return (
    <>
      <Practice />
      <h2>{T.masteredCount(mastered, all.length)}</h2>
      <div className="meter"><i style={{ width: `${(mastered / all.length) * 100}%` }} /></div>
      <p className="meta">{T.masteredHow}</p>
      <div className="search">
        <Icon name="search" />
        <input id="concept-search" type="search" aria-label={T.search} placeholder={T.search} value={s.search} onChange={(e) => act({ do: 'find', search: e.target.value })} />
        {s.search && <button className="round-button" aria-label={T.clearSearch} onClick={() => act({ do: 'find', search: '' })}><Icon name="close" /></button>}
      </div>
      <div className="chips">
        {FILTERS.map((f) => <button key={f} aria-pressed={s.filter === f} onClick={() => act({ do: 'find', filter: f })}><span>{f === 'all' ? T.all : INFO[f][0]}</span></button>)}
      </div>
      {!found.length && <p className="empty">{words.length ? T.noneFound : T.noneYet}</p>}
      {LEVELS.map((l) => {
        const mine = found.filter((c) => c.level === l.number)
        return mine.length > 0 && (
          <section key={l.number}>
            <h3>{T.level(l.number)}: {l.title}</h3>
            <ul className="rows">
              {mine.map((c) => (
                <li key={c.key}>
                  <button className="row" onClick={() => setShown({ name: c.name, level: l.title, status: c.status })}>
                    <span className="grow">{c.name}</span><span className={`status ${c.status}`}>{INFO[c.status][0]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {shown && <Sheet title={shown.name} onClose={() => setShown(null)}><p>{INFO[shown.status][1]}</p><p className="meta">{shown.level}</p></Sheet>}
    </>
  )
}
