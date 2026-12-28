import { useState } from 'react'
import { BANK } from './bank'
import { LEVELS } from './bank/levels'
import type { Question } from './bank/schema'
import { ROUND_MINUTES, examBlocks, examQuestionsPerLevel } from './exam'

type Tab = 'questions' | 'levels'

/** Step 1 preview. The real Home, Round and Results screens replace this in step 3. */
export function App() {
  const [tab, setTab] = useState<Tab>('questions')
  return (
    <>
      <header>
        <div className="wrap">
          <h1>Journeyman Prep</h1>
          <p>2017 NEC. Step 1 preview.</p>
          <nav>
            <button aria-pressed={tab === 'questions'} onClick={() => setTab('questions')}>Sample questions</button>
            <button aria-pressed={tab === 'levels'} onClick={() => setTab('levels')}>Levels and exam</button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div hidden={tab !== 'questions'}>
          <p className="draft">Drafts. Nobody has checked these against the code book yet, so don't study from them.</p>
          {BANK.map((q, i) => <QuestionCard key={q.id} q={q} number={i + 1} />)}
        </div>
        <div hidden={tab !== 'levels'}><Levels /></div>
      </main>
      <footer className="wrap">
        Independent study aid. Not affiliated with or endorsed by NFPA or ICC. Always follow the code adopted by your local authority.
      </footer>
    </>
  )
}

function QuestionCard({ q, number }: { q: Question; number: number }) {
  const [hint, setHint] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const done = picked !== null
  const right = picked === q.answer
  const points = right ? (hint ? 1 : 2) : 0
  const label = LEVELS[q.level - 1]!.concepts[q.concept]
  return (
    <article>
      <p className="meta">{number} of {BANK.length} · {label}</p>
      <h2>{q.question}</h2>
      <div className="options">
        {q.options.map((option, i) => {
          const mark = !done ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'other'
          return (
            <button key={option} className={mark} disabled={done} onClick={() => setPicked(i)}>
              <span>{option}</span>
              {mark === 'right' && <b>Correct</b>}
              {mark === 'wrong' && <b>Your pick</b>}
            </button>
          )
        })}
      </div>
      {!done && !hint && <button className="plain" onClick={() => setHint(true)}>Show hint (worth 1 instead of 2)</button>}
      {hint && <p className="hint">{q.hint}</p>}
      <div aria-live="polite">
        {done && (
          <div className="result">
            <h3>{right ? 'Right' : 'Not quite'}: {points} {points === 1 ? 'point' : 'points'}</h3>
            <p>{q.explanation}</p>
            {q.steps && <ol>{q.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
            <p className="cite">{q.necSection.startsWith('Theory: ') ? q.necSection : `2017 NEC ${q.necSection}`}</p>
            {q.reviewNote && <p className="cite">For the checker: {q.reviewNote}</p>}
            <button className="plain" onClick={() => { setPicked(null); setHint(false) }}>Try again</button>
          </div>
        )}
      </div>
    </article>
  )
}

function Levels() {
  const counts = examQuestionsPerLevel()
  return (
    <>
      <h2>Final exam: 80 questions, 4 hours</h2>
      <p>In timer mode it runs as 12 blocks of {ROUND_MINUTES} minutes. Each box shows how many questions are in that block.</p>
      <ol className="blocks">{examBlocks().map((n, i) => <li key={i}>{n}</li>)}</ol>
      <h2>Levels</h2>
      {LEVELS.map((l, i) => (
        <details key={l.number}>
          <summary>
            <strong>{l.number}</strong>
            <span>{l.title}<small>{l.examShare}% of the exam, {counts[i]} questions in the final</small></span>
          </summary>
          <ul>{Object.entries(l.concepts).map(([id, name]) => <li key={id}>{name}</li>)}</ul>
        </details>
      ))}
    </>
  )
}
