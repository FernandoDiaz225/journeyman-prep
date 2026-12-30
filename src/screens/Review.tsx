import { useState } from 'react'
import { BANK } from '../bank'
import { type Question, questionSchema } from '../bank/schema'
import { download, today } from '../db'
import { current, fingerprint } from '../checks'
import { exportFiles, hasReview } from '../review'
import { useApp } from '../store'
import { T } from '../strings'
import { Icon, Segments, Sheet } from '../ui'
import { BookLink, SendChecks } from './Extras'
import { cite, conceptName } from './Round'

const DRAFTS = BANK.filter((q) => q.status === 'draft')

export default function Review({ startId, onClose }: { startId: string | null; onClose: () => void }) {
  const { s, act, byId, toast } = useApp()
  const [id, setId] = useState(startId)
  const [level, setLevel] = useState(1)
  const [show, setShow] = useState<'toCheck' | 'approved' | 'rejected'>('toCheck')
  const [editing, setEditing] = useState(false)
  const [exporting, setExporting] = useState(false)

  const original = (id: string) => BANK.find((x) => x.id === id)!
  const saved = (q: Question) => current(original(q.id), s.reviews[q.id])
  const verdict = (q: Question) => saved(q)?.verdict ?? null
  const matches = DRAFTS.filter((q) => q.level === level && (verdict(q) ?? 'toCheck') === show)
  const q = id ? byId.get(id) : undefined
  const back = () => { setEditing(false); if (id && !startId) setId(null); else onClose() }

  const decide = (choice: 'approved' | 'rejected') => {
    if (!q) return
    if (choice === 'approved' && !s.reviewer.trim()) return toast({ text: T.nameNeeded })
    const before = s.reviews[q.id] ?? null
    act({ do: 'review', id: q.id, review: { ...saved(q), verdict: choice, by: s.reviewer.trim() || null, date: today(), of: fingerprint(original(q.id)) }, at: Date.now() })
    toast({ text: choice === 'approved' ? T.approved : T.rejected, label: T.undo, run: () => act({ do: 'review', id: q.id, review: before, at: Date.now() }) })
    if (startId) return onClose()
    setId(matches[matches.findIndex((x) => x.id === q.id) + 1]?.id ?? null)
  }

  return (
    <div className="round over">
      <div className="top">
        <button className="round-button" aria-label={T.back} onClick={back}><Icon name="back" /></button>
        <span className="time">{T.review}</span>
        {q ? <span className="round-button" /> : <button className="link" onClick={() => setExporting(true)}>{T.exportTitle}</button>}
      </div>
      {!q ? (
        <div className="round-body">
          <p>{T.reviewIntro}</p>
          <SendChecks />
          <Segments label={T.filterLevel} value={level} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)])} onPick={setLevel} />
          <Segments label={T.review} value={show} options={[['toCheck', T.toCheck], ['approved', T.approved], ['rejected', T.rejected]]} onPick={setShow} />
          {matches.length === 0 && <p className="empty">{T.noneToReview}</p>}
          <ul className="rows">
            {matches.map((x) => <li key={x.id}><button className="row" onClick={() => setId(x.id)}><span className="grow">{byId.get(x.id)!.question}<small>{cite(byId.get(x.id)!)}</small></span><Icon name="next" /></button></li>)}
          </ul>
        </div>
      ) : editing ? (
        <Editor q={q} onCancel={() => setEditing(false)} onSave={(edited) => { act({ do: 'review', id: q.id, review: { verdict: null, by: null, date: null, edited, of: fingerprint(original(q.id)) }, at: Date.now() }); setEditing(false) }} />
      ) : (
        <>
          <div className="round-body" key={q.id}>
            <p className="meta">{q.id} · {conceptName(q)}</p>
            <h1>{q.question}</h1>
            <ul className="options">{q.options.map((o, i) => <li key={o} className={i === q.answer ? 'good' : ''}><span className="grow">{o}</span>{i === q.answer && <b>{T.rightAnswer}<Icon name="check" /></b>}</li>)}</ul>
            <h3>{T.lookIn}</h3><p>{cite(q)}</p><BookLink />
            {saved(q)?.note && <><h3>{T.whatBookSays}</h3><p>{saved(q)!.note}</p></>}
            {q.reviewNote && <><h3>{T.lookFor}</h3><p>{q.reviewNote}</p></>}
            <h3>{T.explanation}</h3><p>{q.explanation}</p>
            {q.steps && <ol className="steps">{q.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
            <h3>{T.hint}</h3><p>{q.hint}</p>
            {q.status === 'verified' && <p className="note">{T.approvedBy(q.verifiedBy ?? '', q.verifiedDate ?? '')}</p>}
            {hasReview(saved(q))
              ? <button className="text" onClick={() => act({ do: 'review', id: q.id, review: null, at: Date.now() })}>{T.undoVerdict}</button>
              : <label className="field">{T.yourName}<input id="reviewer" value={s.reviewer} autoComplete="name" onChange={(e) => act({ do: 'reviewer', name: e.target.value })} /></label>}
          </div>
          <div className="actions">
            <button className="main" onClick={() => decide('approved')}>{T.approve}</button>
            <div className="pair"><button className="second" onClick={() => setEditing(true)}>{T.edit}</button><button className="second" onClick={() => decide('rejected')}>{T.reject}</button></div>
          </div>
        </>
      )}
      {exporting && <Export onClose={() => setExporting(false)} />}
    </div>
  )
}

function Export({ onClose }: { onClose: () => void }) {
  const { s, toast } = useApp()
  const files = exportFiles(BANK, s.reviews)
  const copy = (text: string) => { onClose(); navigator.clipboard.writeText(text).then(() => toast({ text: T.copied }), () => toast({ text: T.copyFailed })) }
  return (
    <Sheet title={T.exportTitle} onClose={onClose}>
      <p>{files.length ? T.exportText : T.exportNone}</p>
      <ul className="rows">
        {files.map((f) => <li key={f.name} className="row"><span className="grow">{f.name}</span><button className="link" onClick={() => copy(f.text)}>{T.copy}</button><button className="link" onClick={() => download(f.name, f.text)}>{T.saveFile}</button></li>)}
      </ul>
    </Sheet>
  )
}

function Editor({ q, onSave, onCancel }: { q: Question; onSave: (q: Question) => void; onCancel: () => void }) {
  const [d, setD] = useState<Question>({ ...q, status: 'draft', verifiedBy: null, verifiedDate: null })
  const [error, setError] = useState('')
  const set = (change: Partial<Question>) => setD({ ...d, ...change })
  const submit = () => {
    const steps = d.steps?.map((x) => x.trim()).filter(Boolean)
    const { steps: _, ...rest } = d
    const result = questionSchema.safeParse(steps?.length ? { ...rest, steps } : rest)
    if (result.success) onSave(result.data)
    else setError(result.error.issues.map((i) => `${i.path.join(' ')}: ${i.message}`).join('. '))
  }
  const area = (label: string, value: string, change: (v: string) => void, rows = 3) => (
    <label className="field">{label}<textarea rows={rows} value={value} onChange={(e) => change(e.target.value)} /></label>
  )
  return (
    <>
      <div className="round-body">
        <p className="meta">{q.id} · {conceptName(q)}</p>
        {area(T.question, d.question, (question) => set({ question }), 4)}
        {d.options.map((o, i) => (
          <div key={i} className="field">
            <label>{T.optionN(i + 1)}<input value={o} onChange={(e) => set({ options: d.options.map((x, j) => (j === i ? e.target.value : x)) })} /></label>
            <label className="radio"><input type="radio" name="answer" checked={d.answer === i} onChange={() => set({ answer: i })} />{T.isAnswer}</label>
          </div>
        ))}
        {area(T.explanation, d.explanation, (explanation) => set({ explanation }), 4)}
        {area(T.steps, d.steps?.join('\n') ?? '', (v) => set({ steps: v.split('\n') }))}
        {area(T.hint, d.hint, (hint) => set({ hint }), 2)}
        <label className="field">{T.section}<input value={d.necSection} onChange={(e) => set({ necSection: e.target.value })} /></label>
      </div>
      <div className="actions">
        {error && <p role="alert" className="error">{error}</p>}
        <div className="pair"><button className="second" onClick={onCancel}>{T.cancel}</button><button className="main" onClick={submit}>{T.save}</button></div>
      </div>
    </>
  )
}
