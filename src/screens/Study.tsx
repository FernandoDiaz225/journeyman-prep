import { useEffect, useState } from 'react'
import { LEVELS, type Level } from '../bank/levels'
import { ROUND_MINUTES, examQuestionsPerLevel, heldBack } from '../exam'
import { GOOD_PERCENT, clock, drillRound, isReady, missedQuestions, missedRound, newRound } from '../round'
import { isOpen, useApp } from '../store'
import { T } from '../strings'
import { Breakers, Icon, Segments, Sheet } from '../ui'
import { SendChecks, StreakRow } from './Extras'

/** The questions rounds may use, and a way to start one. */
export function useRounds() {
  const app = useApp()
  const { bank, s, act } = app
  const held = heldBack(bank)
  const roundBank = bank.filter((q) => !held.has(q.id))
  const open = LEVELS.map((l) => l.number).filter((n) => isOpen(s, n))
  // Practice may use every question, because it only repeats ones already seen.
  const misses = missedQuestions(bank, s)
  return {
    ...app, roundBank, misses,
    start: (level: number) => act({ do: 'start', round: newRound(roundBank, level, open, s, s.settings.timer) }),
    startMisses: () => act({ do: 'start', round: missedRound(bank, s) }),
    startDrill: () => act({ do: 'start', round: drillRound(roundBank, open, s) }),
  }
}

export function timerText(ms: number, minutes: number) {
  if (!minutes) return T.timeSpent(clock(ms))
  const left = minutes * 60_000 - ms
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
        {s.breakUntil > 0 && !r ? <Rest /> : r ? (
          <>
            <p>{T.leftOff}</p>
            <h2>{T.level(r.level)}, {T.questionOf(r.index + 1, r.ids.length).toLowerCase()}</h2>
            <Breakers scores={r.scores} count={r.ids.length} />
            <p>{timerText(r.elapsedMs, r.limit)}</p>
            <button className="main" onClick={() => act({ do: 'resume' })}>{T.resume}</button>
            <button className="text" onClick={() => { const before = s; act({ do: 'discard' }); toast({ text: T.discarded, label: T.undo, run: () => act({ do: 'restore', state: before }) }) }}>{T.discard}</button>
          </>
        ) : (
          <>
            <h2>{T.startTitle}</h2>
            <p>{canStart ? T.startText(upNext.title) : T.noQuestions}</p>
            <Breakers scores={[]} />
            <Segments label={T.roundTime} value={s.settings.timer ? 1 : 0} options={[[1, T.minutes(ROUND_MINUTES)], [0, T.unlimited]]} onPick={(v) => act({ do: 'set', change: { timer: v === 1 } })} />
            <button className="main" disabled={!canStart} onClick={() => start(upNext.number)}>{T.startRound}</button>
            {canStart && <p className="under">{T.roundHow}</p>}
          </>
        )}
      </section>
      <StreakRow />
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
                  <small>{best ? T.best(best.score, clock(best.ms)) : !open ? T.locked : hasQuestions(l.number) ? (s.rounds[l.number] ? T.noFullRound : T.notPlayed) : T.noQuestions}</small>
                </span>
                <Icon name={open ? 'next' : 'lock'} />
              </button>
            </li>
          )
        })}
      </ul>
      {s.settings.drafts && checked < bank.length && <p className="note">{T.uncheckedNote(checked, bank.length)}</p>}
      <SendChecks />
      <footer>{T.footer}</footer>
      {shown && (
        <Sheet title={shown.title} onClose={() => setShown(null)}>
          <p>{T.examShare(shown.examShare, counts[shown.number - 1]!)}</p>
          {!isOpen(s, shown.number) && <p>{T.unlockHow(shown.number - 1, GOOD_PERCENT)} {T.unlockCount(s.goodRounds[shown.number - 1] ?? 0)}</p>}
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

/** Five minutes off. It counts by the real clock, so closing the app is fine. */
function Rest() {
  const { s, act } = useApp()
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id) }, [])
  const left = s.breakUntil - now
  return (
    <>
      <h2>{left > 0 ? T.restTitle : T.restOver}</h2>
      <p>{left > 0 ? T.restText : T.restOverText}</p>
      {left > 0 && <p className="countdown" role="timer">{clock(left + 999)}</p>}
      <button className="main" onClick={() => act({ do: 'break', until: 0 })}>{left > 0 ? T.skipBreak : T.backToIt}</button>
    </>
  )
}
