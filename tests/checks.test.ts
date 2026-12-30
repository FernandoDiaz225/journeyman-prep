import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import { applyChecks, checksText, fingerprint } from '../src/checks'
import type { Review } from '../src/progress'
import { playable } from '../src/review'
import { streakOf } from '../src/streak'

const [a, b, c] = BANK.filter((q) => q.status === 'draft') as [typeof BANK[0], typeof BANK[0], typeof BANK[0]]
const review = (q: typeof a, verdict: Review['verdict'], more: Partial<Review> = {}): Review => ({ verdict, by: 'Jose P', date: '2026-12-30', at: 1, of: fingerprint(q), ...more })

describe('sending checks', () => {
  const message = checksText(BANK, {
    [a.id]: review(a, 'approved'), [b.id]: review(b, 'rejected', { note: 'Book says:\n12 inches' }),
    [c.id]: review(c, 'approved', { edited: { ...c, explanation: 'Better words.' } }),
  })
  it('verifies only what was approved, and lists the problems', () => {
    // Text around the message, as in a chat, is ignored.
    const out = applyChecks(BANK, `hey here you go\n${message}\nthanks`)
    expect(out.approved).toEqual([a.id, c.id])
    expect(out.off).toEqual([{ id: b.id, by: 'Jose P', note: 'Book says: 12 inches' }])
    const get = (id: string) => out.questions.find((q) => q.id === id)!
    expect(get(a.id)).toMatchObject({ status: 'verified', verifiedBy: 'Jose P', verifiedDate: '2026-12-30' })
    expect(get(b.id).status).toBe('draft')
    expect(get(c.id)).toMatchObject({ status: 'verified', explanation: 'Better words.' })
    expect(out.questions).toHaveLength(BANK.length)
  })
  it('does not count a check of an older wording', () => {
    const changed = BANK.map((q) => (q.id === a.id || q.id === b.id ? { ...q, answer: (q.answer + 1) % 4 } : q))
    expect(applyChecks(changed, message).approved).toEqual([c.id])
    // A question marked as off comes back once it is fixed.
    const reviews = { [b.id]: review(b, 'rejected') }
    expect(playable(BANK, reviews, true).some((q) => q.id === b.id)).toBe(false)
    expect(playable(changed, reviews, true).some((q) => q.id === b.id)).toBe(true)
  })
  it('sends nothing when nothing was checked', () => expect(checksText(BANK, {})).toBe(''))
})

describe('the streak', () => {
  const at = (day: number, hour = 12) => new Date(2027, 2, day, hour).getTime()
  it('counts days in a row, once each', () =>
    expect(streakOf([at(8), at(8, 20), at(9), at(10)], at(10, 23))).toMatchObject({ current: 3, best: 3, today: true }))
  it('waits until the day is over before it breaks', () => {
    expect(streakOf([at(8), at(9)], at(10, 23))).toMatchObject({ current: 2, today: false })
    expect(streakOf([at(8), at(9)], at(11, 0))).toMatchObject({ current: 0, best: 2 })
  })
  it('survives a clock change, which makes a day of 23 or 25 hours', () =>
    expect(streakOf(Array.from({ length: 30 }, (_, i) => at(1 + i, 0)), at(30, 1)).current).toBe(30))
  it('ignores old progress without a time', () => expect(streakOf([1, 2, 3], at(5))).toMatchObject({ current: 0, best: 0 }))
})
