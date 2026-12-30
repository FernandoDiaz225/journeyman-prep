import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import { LEVELS } from '../src/bank/levels'
import { parseBank, questionSchema } from '../src/bank/schema'

const sample = BANK[0]!

describe('levels', () => {
  it('cover 100% of the exam', () => expect(LEVELS.reduce((n, l) => n + l.examShare, 0)).toBe(100))
  it('have 7 to 14 concepts each', () => {
    for (const l of LEVELS) {
      const n = Object.keys(l.concepts).length
      expect(n).toBeGreaterThanOrEqual(7)
      expect(n).toBeLessThanOrEqual(14)
    }
  })
})

describe('question format', () => {
  it('accepts a good question', () => expect(questionSchema.safeParse(sample).success).toBe(true))
  it.each([
    ['three options', { options: ['a', 'b', 'c'] }],
    ['repeated options', { options: ['a', 'b', 'c', 'A'] }],
    ['an answer out of range', { answer: 4 }],
    ['an unknown concept', { concept: 'nope' }],
    ['a concept from another level', { concept: 'gfci' }],
    ['an id from another level', { id: 'L2-001' }],
    ['a calculation without steps', { type: 'calculation' }],
    ['verified without a name and date', { status: 'verified' }],
    ['a draft with a name', { verifiedBy: 'Someone' }],
    ['an empty section', { necSection: '' }],
    ['a misspelled field', { hnt: 'x' }],
  ])('rejects %s', (_, change) => expect(questionSchema.safeParse({ ...sample, ...change }).success).toBe(false))
  it('accepts verified with a name and date', () =>
    expect(questionSchema.safeParse({ ...sample, status: 'verified', verifiedBy: 'A. Checker', verifiedDate: '2027-01-05' }).success).toBe(true))
  it('rejects repeated ids and misplaced questions', () => {
    expect(() => parseBank([[sample, sample]])).toThrow('used twice')
    expect(() => parseBank([[], [sample]])).toThrow('level-2.json')
  })
})

describe('hints', () => {
  it('never contain the right answer', () => {
    for (const q of BANK) expect(q.hint.toLowerCase()).not.toContain(q.options[q.answer]!.toLowerCase())
  })
})

describe('the whole bank', () => {
  it('asks nothing twice', () => expect(new Set(BANK.map((q) => q.question.toLowerCase())).size).toBe(BANK.length))
  it('has at least 4 questions on every concept', () => {
    for (const l of LEVELS) for (const c of Object.keys(l.concepts)) expect(BANK.filter((q) => q.level === l.number && q.concept === c).length, `${l.number}/${c}`).toBeGreaterThanOrEqual(4)
  })
  it('spreads the right answers over the four places', () => {
    for (const i of [0, 1, 2, 3]) expect(Math.abs(BANK.filter((q) => q.answer === i).length / BANK.length - 0.25)).toBeLessThan(0.06)
  })
})
