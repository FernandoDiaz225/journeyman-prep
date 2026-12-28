import { LEVELS } from '../bank/levels'
import { EXAM_QUESTIONS, examBlocks, examQuestionsPerLevel } from '../exam'
import { useApp } from '../store'
import { T } from '../strings'
import { Segments } from '../ui'

export function Exam() {
  const { s, act, soon } = useApp()
  const { examMode, pass } = s.settings
  const counts = examQuestionsPerLevel()
  const most = Math.max(...counts)
  return (
    <>
      <section className="hero">
        <h2>{T.examTitle}</h2>
        <p>{T.examText} {T.passMark(pass, Math.ceil((EXAM_QUESTIONS * pass) / 100))}</p>
        <button className="main" onClick={() => soon(T.soonExam, T.soonExamText)}>{T.startExam}</button>
      </section>
      <Segments label={T.examTitle} value={examMode} options={[['blocks', T.examBlocks], ['straight', T.examStraight]]} onPick={(v) => act({ do: 'set', change: { examMode: v } })} />
      <p>{examMode === 'blocks' ? T.examBlocksText : T.examStraightText}</p>
      {examMode === 'blocks' && <ol className="blocks" aria-label={T.blockSizes}>{examBlocks().map((n, i) => <li key={i}>{n}</li>)}</ol>}
      <h2>{T.examMix}</h2>
      <ul className="mix">
        {LEVELS.map((l, i) => <li key={l.number}><span>{l.title}</span><b>{counts[i]}</b><i style={{ width: `${(counts[i]! / most) * 100}%` }} /></li>)}
      </ul>
    </>
  )
}
