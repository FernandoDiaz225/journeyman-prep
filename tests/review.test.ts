import { expect, it } from 'vitest'
import { BANK } from '../src/bank'
import { type Question, questionSchema } from '../src/bank/schema'
import { type Reviews, exportFiles, playable } from '../src/review'

const [a, b, c] = BANK as [Question, Question, Question]
const reviews: Reviews = {
  [a.id]: { verdict: 'approved', by: 'A. Checker', date: '2027-01-05', at: 1 },
  [b.id]: { verdict: 'rejected', by: null, date: '2027-01-05', at: 1 },
  [c.id]: { verdict: null, by: null, date: null, edited: { ...c, hint: 'A better hint.' }, at: 1 },
}

it('ships no question already marked verified without a person behind it', () => {
  for (const q of BANK) expect(q.status === 'verified').toBe(q.verifiedBy !== null)
})
it('uses approved questions, never rejected ones, and drafts only when allowed', () => {
  expect(playable(BANK, reviews, false).map((q) => q.id)).toEqual([a.id])
  const all = playable(BANK, reviews, true)
  expect(all).toHaveLength(BANK.length - 1)
  expect(all.find((q) => q.id === c.id)!.hint).toBe('A better hint.')
})
it('exports valid files for changed levels, with rejected questions apart', () => {
  const files = exportFiles(BANK, reviews)
  expect(files.map((f) => f.name)).toEqual(['level-1.json', 'rejected.json'])
  const level = JSON.parse(files[0]!.text) as Question[]
  expect(level).toHaveLength(BANK.filter((q) => q.level === 1).length - 1)
  expect(level[0]).toMatchObject({ status: 'verified', verifiedBy: 'A. Checker', verifiedDate: '2027-01-05' })
  for (const q of level) expect(questionSchema.safeParse(q).success).toBe(true)
  expect(exportFiles(BANK, {})).toEqual([])
  expect(exportFiles(BANK, { [a.id]: { verdict: null, by: null, date: null, at: 2 } })).toEqual([])
})
