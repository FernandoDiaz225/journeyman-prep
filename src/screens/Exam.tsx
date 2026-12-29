import { useEffect, useRef, useState } from 'react'
import { LEVELS } from '../bank/levels'
import { EXAM_BLOCKS, type ExamRun, canTakeExam, examBlocks, examQuestionsPerLevel, examRange, isLastBlock, passCount, startExam } from '../exam'
import type { ExamResult } from '../progress'
import { clock } from '../round'
import { useApp } from '../store'
import { T } from '../strings'
import { Icon, Segments, Sheet } from '../ui'
import { cite } from './Round'

export function ExamHome() {
  const { s, act, bank, byId } = useApp()
  // Newest first. An exam from a newer version of the app may have questions this one does not know yet.
  const past = s.exams.filter((x) => x.ids.every((id) => byId.has(id))).toReversed()
  const { examMode, pass } = s.settings
  const counts = examQuestionsPerLevel()
  const most = Math.max(...counts)
  const ready = canTakeExam(bank)
  return (
    <>
      <section className="hero">
        <h2>{T.examTitle}</h2>
        <p>{T.examText} {T.passMark(pass, passCount(pass))}</p>
        <button className="main" disabled={!ready} onClick={() => act({ do: 'examStart', exam: startExam(bank, examMode, Date.now()) })}>{T.startExam}</button>
        {!ready && <p className="under">{T.examNotReady}</p>}
      </section>
      <Segments label={T.examTitle} value={examMode} options={[['blocks', T.examBlocks], ['straight', T.examStraight]]} onPick={(v) => act({ do: 'set', change: { examMode: v } })} />
      <p>{examMode === 'blocks' ? T.examBlocksText : T.examStraightText}</p>
      {examMode === 'blocks' && <ol className="blocks" aria-label={T.blockSizes}>{examBlocks().map((n, i) => <li key={i}>{n}</li>)}</ol>}
      <p className="meta gap">{T.examNoEffect}</p>
      <h2>{T.pastExams}</h2>
      {past.length === 0 && <p>{T.noPastExams}</p>}
      <ul className="rows">
        {past.map((x) => (
          <li key={x.id}>
            <button className="row" onClick={() => act({ do: 'examShow', result: x })}>
              <span className="grow">{x.correct >= passCount(x.pass) ? T.passed : T.notPassed}<small>{T.examScore(x.correct, x.ids.length)}, {x.date}</small></span><Icon name="next" />
            </button>
          </li>
        ))}
      </ul>
      <h2>{T.examMix}</h2>
      <ul className="mix">
        {LEVELS.map((l, i) => <li key={l.number}><span>{l.title}</span><b>{counts[i]}</b><i style={{ width: `${(counts[i]! / most) * 100}%` }} /></li>)}
      </ul>
    </>
  )
}

export function ExamRunScreen({ exam: e, now, onFinish }: { exam: ExamRun; now: number; onFinish: () => void }) {
  const { act, byId } = useApp()
  const [sheet, setSheet] = useState<'overview' | 'stop' | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [from, to] = examRange(e)
  const q = byId.get(e.ids[e.index]!)!
  const onBreak = e.breakUntil !== null
  const here = e.answers.slice(from, to)
  const open = here.filter((a) => a === null).length

  useEffect(() => { body.current?.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }) }, [e.index, onBreak])
  // When time runs out the block closes by itself, so an open sheet must not stay behind.
  useEffect(() => setSheet(null), [onBreak, e.block])

  if (onBreak) {
    const left = e.breakUntil! - now
    return (
      <div className="round">
        <div className="round-body center">
          <h1 ref={heading} tabIndex={-1}>{T.breakTitle}</h1>
          <p>{T.block(e.block + 1, EXAM_BLOCKS)}</p>
          <p>{left > 0 ? T.breakLeft(clock(left + 999)) : T.breakOver}</p>
        </div>
        <div className="actions">
          <button className="main" onClick={() => act({ do: 'examNextBlock', now: Date.now() })}>{T.startBlock(e.block + 2)}</button>
          <button className="text" onClick={() => setSheet('stop')}>{T.stopExam}</button>
        </div>
        {sheet === 'stop' && (
          <Sheet title={T.stopExam} onClose={() => setSheet(null)}>
            <p>{T.stopExamText}</p>
            <button className="main" onClick={onFinish}>{T.finishExam}</button>
            <button className="text" onClick={() => setSheet(null)}>{T.keepGoing}</button>
          </Sheet>
        )}
      </div>
    )
  }
  return (
    <div className="round">
      <div className="top">
        <button className="round-button" aria-label={T.examOverview} onClick={() => setSheet('overview')}><Icon name="grid" /></button>
        <span className="time" role="timer">{T.timeLeft(clock(e.endsAt - now + 999))}</span>
        <button className="round-button" aria-label={e.flags[e.index] ? T.unflag : T.flag} aria-pressed={e.flags[e.index]} onClick={() => act({ do: 'examFlag' })}><Icon name="flag" filled={e.flags[e.index]} /></button>
      </div>
      <div className="round-body" ref={body}>
        <p className="meta">
          {T.questionOf(e.index + 1, e.ids.length)}{e.mode === 'blocks' && ` · ${T.block(e.block + 1, EXAM_BLOCKS)}`}
          {q.status === 'draft' && <span className="tag">{T.draft}</span>}
        </p>
        <h1 ref={heading} tabIndex={-1}>{q.question}</h1>
        <div className="options">
          {e.optionOrder[e.index]!.map((i) => (
            <button key={i} className={e.answers[e.index] === i ? 'picked' : ''} aria-pressed={e.answers[e.index] === i} onClick={() => act({ do: 'examPick', option: i })}><span className="grow">{q.options[i]}</span></button>
          ))}
        </div>
      </div>
      <div className="actions pair">
        <button className="second" disabled={e.index === from} onClick={() => act({ do: 'examGo', index: e.index - 1 })}>{T.previous}</button>
        {e.index < to - 1
          ? <button className="main" onClick={() => act({ do: 'examGo', index: e.index + 1 })}>{T.nextShort}</button>
          : <button className="main" onClick={() => setSheet('overview')}>{T.review1}</button>}
      </div>
      {sheet === 'overview' && (
        <Sheet title={e.mode === 'blocks' ? T.block(e.block + 1, EXAM_BLOCKS) : T.examOverview} onClose={() => setSheet(null)}>
          <p>{T.unanswered(open)}</p>
          <div className="numbers">
            {here.map((a, i) => {
              const at = from + i
              return (
                <button key={at} className={a === null ? '' : 'done'} aria-current={at === e.index ? 'true' : undefined}
                  aria-label={`${at + 1}, ${a === null ? T.notAnswered : T.answered}${e.flags[at] ? `, ${T.flagged}` : ''}`}
                  onClick={() => { act({ do: 'examGo', index: at }); setSheet(null) }}>{at + 1}{e.flags[at] && <Icon name="flag" filled />}</button>
              )
            })}
          </div>
          {!isLastBlock(e) && <p className="meta">{T.blockFinal}</p>}
          {isLastBlock(e)
            ? <button className="main" onClick={onFinish}>{T.finishExam}</button>
            : <button className="main" onClick={() => act({ do: 'examEndBlock', now: Date.now() })}>{T.endBlock}</button>}
        </Sheet>
      )}
    </div>
  )
}

export function ExamResultScreen({ result: x }: { result: ExamResult }) {
  const { act, byId } = useApp()
  const list = x.ids.map((id, i) => ({ q: byId.get(id)!, mine: x.answers[i] ?? null }))
  const need = passCount(x.pass, x.ids.length)
  const missed = list.filter((a) => a.mine !== a.q.answer)
  return (
    <div className="round">
      <div className="top">
        <button className="round-button" aria-label={T.backToExam} onClick={() => act({ do: 'examShow', result: null })}><Icon name="back" /></button>
        <span className="time">{T.tabExam}</span><span className="round-button" />
      </div>
      <div className="round-body">
        <section className="hero">
          <h1>{x.correct >= need ? T.passed : T.notPassed}</h1>
          <p>{T.examScore(x.correct, x.ids.length)}</p>
          <p>{T.examNeeded(x.pass, need)} {T.finishedIn(clock(x.ms))}.</p>
        </section>
        <h2>{T.byLevel}</h2>
        <ul className="mix">
          {LEVELS.map((l) => {
            const mine = list.filter((a) => a.q.level === l.number)
            const right = mine.filter((a) => a.mine === a.q.answer).length
            return <li key={l.number}><span>{l.title}</span><b>{T.ofCount(right, mine.length)}</b><span className="meter"><i style={{ width: `${(right / Math.max(1, mine.length)) * 100}%` }} /></span></li>
          })}
        </ul>
        {missed.length > 0 && <h2>{T.missedQuestions}</h2>}
        {missed.map(({ q, mine }) => (
          <details key={q.id}>
            <summary>{q.question}</summary>
            <p>{T.yourPick}: {mine === null ? T.notAnswered : q.options[mine]}</p>
            <p><b>{T.rightAnswer}: {q.options[q.answer]}</b></p>
            <p>{q.explanation}</p>
            {q.steps && <ol className="steps">{q.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
            <p className="cite">{cite(q)}</p>
          </details>
        ))}
      </div>
    </div>
  )
}
