import type { Question } from './bank/schema'

/** A person's decision about one draft, kept on this device until it is exported. */
export interface Review { verdict: 'approved' | 'rejected' | null; by: string | null; date: string | null; edited?: Question }
export type Reviews = Record<string, Review>

/** The question as this device sees it, with any edit and approval applied. */
export function applyReview(q: Question, review: Review | undefined): Question {
  if (!review || q.status === 'verified') return q
  const base: Question = { ...(review.edited ?? q), status: 'draft', verifiedBy: null, verifiedDate: null }
  if (review.verdict !== 'approved') return base
  return { ...base, status: 'verified', verifiedBy: review.by, verifiedDate: review.date }
}

/** Every question that may be asked. Rejected ones never are, and drafts only if allowed. */
export function playable(bank: readonly Question[], reviews: Reviews, drafts: boolean): Question[] {
  return bank.filter((q) => q.status === 'verified' || reviews[q.id]?.verdict !== 'rejected')
    .map((q) => applyReview(q, reviews[q.id])).filter((q) => drafts || q.status === 'verified')
}

/** The new contents of each level file that changed, plus the rejected questions. */
export function exportFiles(bank: readonly Question[], reviews: Reviews): { name: string; text: string }[] {
  const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`
  const changed = bank.filter((q) => q.status !== 'verified' && reviews[q.id])
  const levels = [...new Set(changed.map((q) => q.level))].sort()
  const files = levels.map((level) => ({ name: `level-${level}.json`, text: json(playable(bank.filter((q) => q.level === level), reviews, true)) }))
  const rejected = changed.filter((q) => reviews[q.id]!.verdict === 'rejected')
  return rejected.length ? [...files, { name: 'rejected.json', text: json(rejected.map((q) => applyReview(q, reviews[q.id]))) }] : files
}
