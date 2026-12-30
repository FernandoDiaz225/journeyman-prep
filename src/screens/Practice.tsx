import { useState } from 'react'
import { LEVELS } from '../bank/levels'
import { DRILL_MINUTES, DRILL_QUESTIONS } from '../exam'
import { T } from '../strings'
import { Icon, Sheet } from '../ui'
import { useRounds } from './Study'

/** Short practice on the Progress tab. It feeds the concepts below, but never opens a level. */
export function Practice() {
  const { s, act, misses, startMisses, startDrill } = useRounds()
  const [open, setOpen] = useState<'misses' | 'drill' | null>(null)
  const n = misses.length
  const close = () => setOpen(null)
  return (
    <>
      <ul className="rows">
        <li>
          <button className="row" onClick={() => setOpen('misses')}>
            <span className={n ? 'tile open' : 'tile'}>{n}</span>
            <span className="grow">{T.practice}<small>{n ? T.practiceCount(n) : T.practiceNone}</small></span><Icon name="next" />
          </button>
        </li>
        <li>
          <button className="row" onClick={() => setOpen('drill')}>
            <span className="tile open">{DRILL_QUESTIONS}</span>
            <span className="grow">{T.drill}<small>{T.drillText(DRILL_QUESTIONS, DRILL_MINUTES)}</small></span><Icon name="next" />
          </button>
        </li>
      </ul>
      {open && (
        <Sheet title={open === 'misses' ? T.practice : T.drill} onClose={close}>
          <p>{open === 'drill' ? T.drillHow : n ? T.practiceText : T.practiceEmpty}</p>
          {s.round && (open === 'drill' || n > 0) && <p className="meta">{T.roundOpen}</p>}
          {s.round
            ? <button className="main" onClick={() => { close(); act({ do: 'resume' }) }}>{T.resume}</button>
            : open === 'drill' ? <button className="main" onClick={() => { close(); startDrill() }}>{T.startDrill}</button>
            : n > 0 && <button className="main" onClick={() => { close(); startMisses() }}>{T.startPractice(Math.min(n, DRILL_QUESTIONS))}</button>}
          {open === 'misses' && <ul className="rows gap">{misses.map((q) => <li key={q.id} className="row"><span className="grow">{LEVELS[q.level - 1]!.concepts[q.concept]}<small>{T.level(q.level)}</small></span></li>)}</ul>}
        </Sheet>
      )}
    </>
  )
}
