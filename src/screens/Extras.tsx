import { useState } from 'react'
import { BANK } from '../bank'
import type { Question } from '../bank/schema'
import { checksText, current, fingerprint } from '../checks'
import { today } from '../db'
import { useApp } from '../store'
import { streakOf } from '../streak'
import { T } from '../strings'
import { Icon, Sheet } from '../ui'

/** NFPA lets anyone with a free account read every edition here. The book is copyrighted, so the app only links to it. */
const bookUrl = (year: number) => `https://link.nfpa.org/free-access/publications/70/${year}`

export function BookLink() {
  return <a className="link" href={bookUrl(2017)} target="_blank" rel="noopener noreferrer">{T.openBook}</a>
}

export function Books({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={T.books} onClose={onClose}>
      <ul className="rows">{T.bookList.map(([year, text]) => <li key={year}><a className="row" href={bookUrl(year)} target="_blank" rel="noopener noreferrer"><span className="grow">{T.edition(year)}<small>{text}</small></span><Icon name="next" /></a></li>)}</ul>
      <p className="meta gap">{T.bookHow}</p>
    </Sheet>
  )
}

export function StreakRow() {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  if (!s.settings.streak) return null
  const k = streakOf([...s.log, ...s.exams].map((x) => x.at), Date.now())
  const text = k.today ? T.streakDone : k.current ? T.streakKeep : T.streakStart
  const day = (d: Date, weekday: 'short' | 'long') => d.toLocaleDateString('en-US', { weekday })
  return (
    <>
      <button className="row streak" onClick={() => setOpen(true)}>
        <span className={k.today ? 'tile open' : 'tile'}><Icon name="study" filled={k.today} /></span>
        <span className="grow">{k.current ? T.streakDays(k.current) : T.streakNone}<small>{text}</small></span><Icon name="next" />
      </button>
      {open && (
        <Sheet title={T.streak} onClose={() => setOpen(false)}>
          <ul className="week">
            {k.week.map(({ date, done }) => (
              <li key={date.getTime()} aria-label={`${day(date, 'long')}: ${done ? T.dayDone : T.dayEmpty}`} className={done ? 'done' : ''}>
                <i>{done && <Icon name="check" />}</i><small>{day(date, 'short')}</small>
              </li>
            ))}
          </ul>
          <p>{T.streakNow(k.current, k.best)}</p>
          <p className="meta">{T.streakHow}</p>
        </Sheet>
      )}
    </>
  )
}

/** After an answer: does the code book agree? One tap, so checking fits into studying. */
export function CheckIt({ q }: { q: Question }) {
  const { s, act, toast, openReview } = useApp()
  const [ask, setAsk] = useState<'approved' | 'rejected' | null>(null)
  const [note, setNote] = useState('')
  const original = BANK.find((x) => x.id === q.id)!
  const now = current(original, s.reviews[q.id])
  const save = (verdict: 'approved' | 'rejected') => {
    const before = s.reviews[q.id] ?? null
    act({ do: 'review', id: q.id, at: Date.now(), review: { ...(now?.edited ? { edited: now.edited } : {}), verdict, by: s.reviewer.trim() || null, date: today(), of: fingerprint(original), ...(verdict === 'rejected' && note.trim() ? { note: note.trim() } : {}) } })
    setAsk(null)
    toast({ text: verdict === 'approved' ? T.approved : T.offSaved, label: T.undo, run: () => act({ do: 'review', id: q.id, review: before, at: Date.now() }) })
  }
  if (original.status === 'verified') return null
  if (now?.verdict) return <p className="meta">{now.verdict === 'approved' ? T.youApproved : T.youRejected}</p>
  return (
    <section className="check">
      <h3>{T.bookAgrees}</h3>
      <p className="meta">{T.bookAgreesText}</p>
      <div className="pair">
        <button className="second" onClick={() => (s.reviewer.trim() ? save('approved') : setAsk('approved'))}>{T.itAgrees}</button>
        <button className="second" onClick={() => setAsk('rejected')}>{T.itIsOff}</button>
      </div>
      <BookLink /><button className="link" onClick={() => openReview(q.id)}>{T.whatToCheck}</button>
      {ask && (
        <Sheet title={ask === 'approved' ? T.itAgrees : T.itIsOff} onClose={() => setAsk(null)}>
          {!(ask === 'rejected' && s.reviewer.trim()) && <NameField />}
          {ask === 'rejected' && <label className="field">{T.whatBookSays}<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
          <button className="main" disabled={!s.reviewer.trim()} onClick={() => save(ask)}>{T.saveCheck}</button>
        </Sheet>
      )}
    </section>
  )
}

function NameField() {
  const { s, act } = useApp()
  const [name, setName] = useState(s.reviewer)
  return <label className="field">{T.yourName}<input value={name} autoComplete="name" onChange={(e) => { setName(e.target.value); act({ do: 'reviewer', name: e.target.value }) }} /></label>
}

/** Shares the decisions as a text message. */
export function SendChecks() {
  const { s, toast } = useApp()
  const text = checksText(BANK, s.reviews)
  const count = (kind: string) => text.split('\n').filter((l) => l.startsWith(`${kind} `)).length
  if (!text) return null
  const copy = () => navigator.clipboard.writeText(text).then(() => toast({ text: T.copied }), () => toast({ text: T.copyFailed }))
  const send = () => {
    if (!navigator.share) return void copy()
    // Closing the share menu is not a failure.
    navigator.share({ text }).catch((e: unknown) => { if ((e as Error).name !== 'AbortError') void copy() })
  }
  return <button className="row" onClick={send}><span className="grow">{T.sendChecks}<small>{T.sendChecksText(count('OK'), count('OFF'))}</small></span><Icon name="next" /></button>
}
