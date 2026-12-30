import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import type { Question } from '../src/bank/schema'
import { EXAM_BLOCKS, canTakeExam, endBlock, examBlocks, examQuestionsPerLevel, examRange, examUsed, heldBack, keepOldExam, nextBlock, passCount, pickExam, startExam } from '../src/exam'
import { INITIAL, reduce } from '../src/store'

const MIN = 60_000

it('splits 80 questions by exam share', () => expect(examQuestionsPerLevel()).toEqual([5, 9, 18, 21, 13, 5, 9]))
it('splits the final into six 40-minute blocks', () => {
  expect(EXAM_BLOCKS).toBe(6)
  expect(examBlocks()).toEqual([14, 14, 13, 13, 13, 13])
})
it('passes at 56 for 70% and 60 for 75%', () => expect([passCount(70), passCount(75)]).toEqual([56, 60]))

describe('picking the exam', () => {
  it('takes 80 different questions in the right mix', () => {
    const exam = pickExam(BANK)
    expect(new Set(exam.map((q) => q.id)).size).toBe(80)
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => exam.filter((q) => q.level === n).length)).toEqual(examQuestionsPerLevel())
  })
  it('is not offered without enough questions', () => {
    expect(canTakeExam(BANK)).toBe(true)
    expect(canTakeExam(BANK.filter((q) => q.level !== 4 || Number(q.id.slice(3)) <= 20))).toBe(false)
  })
  it('holds questions back at 70 in a level, and the final uses them first', () => {
    expect(heldBack(BANK).size).toBe(0)
    const more: Question[] = Array.from({ length: 70 - BANK.filter((q) => q.level === 1).length }, (_, i) => ({ ...BANK.find((q) => q.level === 1)!, id: `L1-${200 + i}` }))
    const big = [...BANK, ...more]
    const held = heldBack(big)
    expect(held.size).toBe(17)
    expect(pickExam(big).filter((q) => q.level === 1).every((q) => held.has(q.id))).toBe(true)
  })
})

describe('the exam clock', () => {
  it('runs 4 hours straight on the real clock', () => {
    const e = startExam(BANK, 'straight', 0)
    expect(e.endsAt).toBe(240 * MIN)
    expect(examRange(e)).toEqual([0, 80])
    expect(examUsed(e, 90 * MIN)).toBe(90 * MIN)
    expect(examUsed(e, 999 * MIN)).toBe(240 * MIN)
  })
  it('stops during breaks and moves on by block', () => {
    let e = endBlock(startExam(BANK, 'blocks', 0), 15 * MIN)
    expect(e.breakUntil).toBe(20 * MIN)
    expect(examUsed(e, 60 * MIN)).toBe(15 * MIN)
    e = nextBlock(e, 60 * MIN)
    expect(e).toMatchObject({ block: 1, index: 14, endsAt: 100 * MIN })
    expect(examRange(e)).toEqual([14, 28])
    expect(examRange({ ...e, block: 5 })).toEqual([67, 80])
  })
  it('keeps the player inside the current block', () => {
    const s = reduce(INITIAL, { do: 'examStart', exam: startExam(BANK, 'blocks', 0) })
    expect(reduce(s, { do: 'examGo', index: 50 }).exam!.index).toBe(13)
  })
  it('carries on an exam started with the old 20-minute blocks, as one clock with the time left', () => {
    const old = { ...startExam(BANK, 'blocks', 0), blocks: undefined as unknown as number, block: 9, index: 65, usedMs: 180 * MIN, breakUntil: 5 }
    const e = keepOldExam(old, 1000 * MIN)
    expect(e).toMatchObject({ mode: 'straight', index: 65, breakUntil: null, endsAt: 1060 * MIN })
    expect(examUsed(e, 1010 * MIN)).toBe(190 * MIN)
    const fresh = startExam(BANK, 'blocks', 0)
    expect(keepOldExam(fresh, 9)).toEqual(fresh)
  })
})

it('scores the exam and leaves study progress alone', () => {
  const answers = new Map(BANK.map((q) => [q.id, q.answer]))
  let s = reduce(INITIAL, { do: 'examStart', exam: startExam(BANK, 'straight', 0) })
  for (let i = 0; i < 60; i++) s = reduce(reduce(s, { do: 'examGo', index: i }), { do: 'examPick', option: answers.get(s.exam!.ids[i]!)! })
  s = reduce(s, { do: 'examFinish', id: 'x', now: 100 * MIN, date: '2027-01-01', answers })
  expect(s.exams[0]).toMatchObject({ correct: 60, ms: 100 * MIN })
  expect(s.exam).toBeNull()
  expect(s.concepts).toEqual({})
})
