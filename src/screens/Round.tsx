import { useEffect, useRef } from 'react'
import { LEVELS } from '../bank/levels'
import type { Question } from '../bank/schema'
import { DRILL_QUESTIONS, MINUTES_PER_QUESTION } from '../exam'
import { PRACTICE, clock, percent, total } from '../round'
import { BREAK_MS, LONG_ROUND_MS, type Result, useApp } from '../store'
import { T } from '../strings'
import { Breakers, Icon } from '../ui'
import { CheckIt } from './Extras'
import { timerText, useRounds } from './Study'

export const conceptName = (q: Question) => LEVELS[q.level - 1]!.concepts[q.concept]!
export const cite = (q: Question) => (q.necSection.startsWith('Theory: ') ? q.necSection : T.codeSection(q.necSection))

export function RoundScreen() {
  const { s, act, byId } = useApp()
  const r = s.round!
  const q = byId.get(r.ids[r.index]!)!
  const body = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const right = r.picked === q.answer
  const score = r.scores[r.index] ?? 0
  const last = r.index + 1 === r.ids.length

  useEffect(() => { body.current?.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }) }, [r.index])
  useEffect(() => {
    if (!r.checked) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    result.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'instant' : 'smooth' })
  }, [r.checked])

  return (
    <div className="round">
      <div className="top">
        <button className="round-button" aria-label={T.back} onClick={() => act({ do: 'home' })}><Icon name="back" /></button>
        <span className="time" role="timer">{timerText(r.elapsedMs, r.limit)}</span>
        <button className="round-button" aria-label={T.pause} disabled={r.paused} onClick={() => act({ do: 'pause' })}><Icon name="pause" /></button>
      </div>
      <Breakers scores={r.scores} count={r.ids.length} now={r.index} />
      {r.paused ? (
        <>
          <div className="round-body center"><h2>{T.paused}</h2><p>{T.pausedText}</p></div>
          <div className="actions"><button className="main" onClick={() => act({ do: 'resume' })}>{T.resume}</button></div>
        </>
      ) : (
        <>
          <div className="round-body" ref={body}>
            <p className="meta">{T.questionOf(r.index + 1, r.ids.length)} · {conceptName(q)}{q.status === 'draft' && <span className="tag">{T.draft}</span>}</p>
            <h1 ref={heading} tabIndex={-1}>{q.question}</h1>
            <div className="options">
              {r.optionOrder[r.index]!.map((i) => {
                const mark = !r.checked ? (i === r.picked ? 'picked' : '') : i === q.answer ? 'good' : i === r.picked ? 'miss' : ''
                return (
                  <button key={i} className={mark} aria-pressed={i === r.picked} disabled={r.checked} onClick={() => act({ do: 'pick', option: i })}>
                    <span className="grow">{q.options[i]}</span>
                    {mark === 'good' && <b>{T.correct}<Icon name="check" /></b>}
                    {mark === 'miss' && <b>{T.yourPick}<Icon name="close" /></b>}
                  </button>
                )
              })}
            </div>
            {r.hint && <p className="hint"><b>{T.hint}</b> {q.hint}</p>}
            {!r.hint && !r.checked && (
              <button className="row" onClick={() => act({ do: 'hint' })}><span className="grow">{T.showHint}<small>{T.hintCost}</small></span><Icon name="next" /></button>
            )}
            <div aria-live="polite" ref={result}>
              {r.checked && (
                <div className="answer">
                  <h2>{right ? T.right : T.wrong}, {T.points(score)}</h2>
                  <p>{q.explanation}</p>
                  {q.steps && <ol>{q.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
                  <p className="cite">{cite(q)}</p>
                  <p className="meta">{T.clockStopped}</p>
                  <CheckIt q={q} />
                </div>
              )}
            </div>
          </div>
          <div className="actions">
            {r.checked
              ? <button className="main" onClick={() => act({ do: 'next', questions: r.ids.map((id) => byId.get(id)!), id: crypto.randomUUID(), at: Date.now() })}>{last ? T.finish : T.next}</button>
              : <button className="main" disabled={r.picked === null} onClick={() => act({ do: 'check', question: q })}>{r.picked === null ? T.pickFirst : T.check}</button>}
          </div>
        </>
      )}
    </div>
  )
}

export function ResultScreen({ result }: { result: Result }) {
  const { act, byId, misses, start, startMisses, startDrill } = useRounds()
  const practice = result.level === PRACTICE
  const missed = result.ids.map((id) => byId.get(id)!).filter((_, i) => result.scores[i]! < 2)
  const over = result.limit > 0 && result.ms > result.limit * 60_000
  const long = !practice && result.ms >= LONG_ROUND_MS
  const examMinutes = result.ids.length * MINUTES_PER_QUESTION
  const best = result.best
  const again = !practice || result.drill || misses.length > 0
  const breakButton = !practice && <button className={long ? 'main' : 'text'} onClick={() => act({ do: 'break', until: Date.now() + BREAK_MS })}>{T.takeBreak}</button>
  return (
    <div className="round">
      <div className="top">
        <button className="round-button" aria-label={T.back} onClick={() => act({ do: 'home' })}><Icon name="back" /></button>
        <span className="time">{T.roundDone(T.level(result.level))}</span>
        <span className="round-button" />
      </div>
      <div className="round-body">
        <section className="hero score">
          <p>{practice ? T.practiceLeft(misses.length) : result.isBest || !best ? T.newBest : T.best(best.score, clock(best.ms))}</p>
          <h1><strong>{percent(result.scores)}%</strong> {T.pointsOf(total(result.scores), result.ids.length * 2)}</h1>
          <Breakers scores={result.scores} count={result.ids.length} />
          <p>{over ? T.overtime(clock(result.ms), result.limit) : T.finishedIn(clock(result.ms))}</p>
        </section>
        {!practice && !long && missed.length > 0 && <p className="gap">{T.useTheTime(examMinutes)}</p>}
        {missed.length ? (
          <>
            <h2>{T.reread}</h2>
            <ul className="rows">{missed.map((q) => <li key={q.id} className="row"><span className="grow">{conceptName(q)}<small>{cite(q)}</small></span></li>)}</ul>
          </>
        ) : <p className="gap">{T.cleanRound}</p>}
      </div>
      <div className="actions">
        {long && breakButton}
        {again && <button className={long ? 'text' : 'main'} onClick={() => (!practice ? start(result.level) : result.drill ? startDrill() : startMisses())}>{!practice || result.drill ? T.playAgain : T.startPractice(Math.min(misses.length, DRILL_QUESTIONS))}</button>}
        {!long && breakButton}
        {practice && <button className={again ? 'text' : 'main'} onClick={() => act({ do: 'home' })}>{T.toLevels}</button>}
      </div>
    </div>
  )
}
