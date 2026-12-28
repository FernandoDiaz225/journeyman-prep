import { useState } from 'react'
import { LEVELS, type Level } from '../bank/levels'
import { ROUND_MINUTES, examQuestionsPerLevel, heldBack } from '../exam'
import { clock, isReady, newRound } from '../round'
import { isOpen, useApp } from '../store'
import { T } from '../strings'
import { Breakers, Icon, Sheet } from '../ui'

/** The questions rounds may use, and a way to start one. */
export function useRounds() {
  const app = useApp()
  const { bank, s, act } = app
  const held = heldBack(bank)
  const roundBank = bank.filter((q) => !held.has(q.id))
  const open = LEVELS.map((l) => l.number).filter((n) => isOpen(s, n))
  return { ...app, roundBank, start: (level: number) => act({ do: 'start', round: newRound(roundBank, level, open, s) }) }
}

export function timerText(ms: number, timer: boolean) {
  if (!timer) return T.timeSpent(clock(ms))
  const left = ROUND_MINUTES * 60_000 - ms
  return left >= 0 ? T.timeLeft(clock(left + 999)) : T.timeOver(clock(-left))
}

export function Home() {
  const { s, act, toast, bank, roundBank, start } = useRounds()
  const [shown, setShown] = useState<Level | null>(null)
  const hasQuestions = (level: number) => isReady(roundBank, level)
  const r = s.round
  const counts = examQuestionsPerLevel()
  // The furthest open level that has questions.
  const upNext = LEVELS.findLast((l) => isOpen(s, l.number) && hasQuestions(l.number)) ?? LEVELS[0]!
  const canStart = hasQuestions(upNext.number)
  const checked = bank.filter((q) => q.status === 'verified').length
  return (
    <>
      <section className="hero">
        {r ? (
          <>
            <p>{T.leftOff}</p>
            <h2>{T.level(r.level)}, {T.questionOf(r.index + 1, r.ids.length).toLowerCase()}</h2>
            <Breakers scores={r.scores} count={r.ids.length} />
            <p>{timerText(r.elapsedMs, s.settings.timer)}</p>
            <button className="main" onClick={() => act({ do: 'resume' })}>{T.resume}</button>
            <button className="text" onClick={() => { const before = s; act({ do: 'discard' }); toast({ text: T.discarded, label: T.undo, run: () => act({ do: 'restore', state: before }) }) }}>{T.discard}</button>
          </>
        ) : (
          <>
            <h2>{s.settings.timer ? T.startTitle : T.startTitleNoTimer}</h2>
            <p>{canStart ? T.startText(upNext.title) : T.noQuestions}</p>
            <Breakers scores={[]} />
            <button className="main" disabled={!canStart} onClick={() => start(upNext.number)}>{T.startRound}</button>
          </>
        )}
      </section>
      <h2>{T.levels}</h2>
      <ul className="rows">
        {LEVELS.map((l) => {
          const open = isOpen(s, l.number)
          const best = s.best[l.number]
          return (
            <li key={l.number}>
              <button className="row" onClick={() => setShown(l)}>
                <span className={open ? 'tile open' : 'tile'}>{l.number}</span>
                <span className="grow">{l.title}
                  <small>{best ? T.best(best.score, clock(best.ms)) : !open ? T.locked : hasQuestions(l.number) ? T.notPlayed : T.noQuestions}</small>
                </span>
                <Icon name={open ? 'next' : 'lock'} />
              </button>
            </li>
          )
        })}
      </ul>
      {s.settings.drafts && checked < bank.length && <p className="note">{T.uncheckedNote(checked, bank.length)}</p>}
      <footer>{T.footer}</footer>
      {shown && (
        <Sheet title={shown.title} onClose={() => setShown(null)}>
          <p>{T.examShare(shown.examShare, counts[shown.number - 1]!)}</p>
          {!isOpen(s, shown.number) && <p>{T.unlockHow(shown.number - 1)} {T.unlockCount(s.goodRounds[shown.number - 1] ?? 0)}</p>}
          {isOpen(s, shown.number) && !hasQuestions(shown.number) && <p>{T.noQuestions}</p>}
          {isOpen(s, shown.number) && hasQuestions(shown.number) && (r
            ? <button className="main" onClick={() => { setShown(null); act({ do: 'resume' }) }}>{T.resume}</button>
            : <button className="main" onClick={() => { setShown(null); start(shown.number) }}>{T.startRound}</button>)}
          <h3>{T.levelHolds}</h3>
          <ul className="plain">{Object.entries(shown.concepts).map(([id, name]) => <li key={id}>{name}</li>)}</ul>
        </Sheet>
      )}
    </>
  )
}
