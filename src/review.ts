import type { Question } from './bank/schema'
import { current } from './checks'
import type { Review } from './progress'

/** People's decisions about drafts, by question id, kept until they are exported. */
export type Reviews = Record<string, Review>

/** A cleared decision stays in the list, empty, so that clearing it also reaches the other phones. */
export const hasReview = (r: Review | undefined): r is Review => !!r && (r.verdict !== null || !!r.edited)

/** The question as this device sees it, with any edit and approval applied. */
export function applyReview(q: Question, saved: Review | undefined): Question {
  const review = current(q, saved)
  if (!review || q.status === 'verified') return q
  const base: Question = { ...(review.edited ?? q), status: 'draft', verifiedBy: null, verifiedDate: null }
  if (review.verdict !== 'approved') return base
  return { ...base, status: 'verified', verifiedBy: review.by, verifiedDate: review.date }
}

/** Every question that may be asked. Rejected ones never are, and drafts only if allowed. */
export function playable(bank: readonly Question[], reviews: Reviews, drafts: boolean): Question[] {
  return bank.filter((q) => q.status === 'verified' || current(q, reviews[q.id])?.verdict !== 'rejected')
    .map((q) => applyReview(q, reviews[q.id])).filter((q) => drafts || q.status === 'verified')
}

/** The new contents of each level file that changed, plus the rejected questions. */
export function exportFiles(bank: readonly Question[], reviews: Reviews): { name: string; text: string }[] {
  const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`
  const changed = bank.filter((q) => q.status !== 'verified' && hasReview(current(q, reviews[q.id])))
  const levels = [...new Set(changed.map((q) => q.level))].sort()
  const files = levels.map((level) => ({ name: `level-${level}.json`, text: json(playable(bank.filter((q) => q.level === level), reviews, true)) }))
  const rejected = changed.filter((q) => current(q, reviews[q.id])!.verdict === 'rejected')
  return rejected.length ? [...files, { name: 'rejected.json', text: json(rejected.map((q) => applyReview(q, reviews[q.id]))) }] : files
}
