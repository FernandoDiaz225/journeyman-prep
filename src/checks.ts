import type { Question } from './bank/schema'
import type { Review } from './progress'

/** Changes when the part of a question that a person checks changes. */
export function fingerprint(q: Question) {
  let h = 5381
  for (const c of JSON.stringify([q.question, q.options, q.answer, q.explanation, q.steps ?? [], q.necSection])) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
  return h.toString(36)
}

/** A decision about an older wording says nothing about the new one, so it no longer counts. */
export const current = (q: Question, review: Review | undefined) => (review?.of && review.of !== fingerprint(q) ? undefined : review)

const TITLE = 'Journeyman Prep checks'

/** The decisions as a text message. scripts/apply-checks.mjs reads it back. */
export function checksText(bank: readonly Question[], reviews: Record<string, Review>): string {
  const lines = bank.flatMap((q) => {
    const r = current(q, reviews[q.id])
    if (!r || q.status === 'verified') return []
    const edit = r.edited ? [`EDIT ${q.id} ${JSON.stringify(r.edited)}`] : []
    const tag = `${q.id} ${r.of ?? fingerprint(q)} ${r.date} ${r.by ?? ''}`.trim()
    if (r.verdict === 'approved') return [...edit, `OK ${tag}`]
    if (r.verdict === 'rejected') return [...edit, `OFF ${tag}: ${(r.note ?? '').replace(/\s+/g, ' ').trim()}`]
    return edit
  })
  return lines.length ? [TITLE, ...lines].join('\n') : ''
}

export interface Applied { questions: Question[]; approved: string[]; off: { id: string; by: string; note: string }[]; skipped: { id: string; why: string }[] }

/** Applies a message to the bank. Only approvals change a question's status. Problems are listed for a person to fix. */
export function applyChecks(bank: readonly Question[], message: string): Applied {
  const byId = new Map(bank.map((q) => [q.id, q]))
  const edits = new Map<string, Question>()
  const out: Applied = { questions: [], approved: [], off: [], skipped: [] }
  for (const line of message.split(/\r?\n/).map((l) => l.trim())) {
    const edit = /^EDIT (L\d-\d{3}) (\{.*\})$/.exec(line)
    if (edit) { edits.set(edit[1]!, JSON.parse(edit[2]!) as Question); continue }
    const m = /^(OK|OFF) (L\d-\d{3}) (\w+) (\d{4}-\d\d-\d\d) ?([^:]*)(?:: ?(.*))?$/.exec(line)
    if (!m) continue
    const [, kind, id, print, date, by, note] = m as unknown as string[]
    const q = byId.get(id!)
    if (!q) out.skipped.push({ id: id!, why: 'no such question' })
    else if (q.status === 'verified') out.skipped.push({ id: id!, why: 'already verified' })
    else if (fingerprint(q) !== print) out.skipped.push({ id: id!, why: 'the question changed after it was checked' })
    else if (kind === 'OFF') out.off.push({ id: id!, by: by!.trim(), note: note ?? '' })
    else if (!by!.trim()) out.skipped.push({ id: id!, why: 'no name' })
    else {
      byId.set(id!, { ...(edits.get(id!) ?? q), status: 'verified', verifiedBy: by!.trim(), verifiedDate: date! })
      out.approved.push(id!)
    }
  }
  out.questions = bank.map((q) => byId.get(q.id)!)
  return out
}
