import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import type { Question } from '../src/bank/schema'
import { type Attempt, type History, beats, clock, conceptStatus, fold, isReady, keyOf, markUsed, newRound, pickConcepts, pickQuestion, scoreAnswer, usedFrom, drillRound, missedQuestions, missedRound, percent } from '../src/round'
import { ROUND_MINUTES, ROUND_QUESTIONS } from '../src/exam'
import { INITIAL, type State, isOpen, reduce, repair } from '../src/store'

const LEVELS = [1, 2, 3, 4, 5, 6, 7]
const attempts = (...list: [number, number][]) => list.map(([s, r]) => ({ s, r }) as Attempt)
const history = (concepts: History['concepts'], rounds: History['rounds']): History => ({ concepts, rounds, asked: {}, last: {} })
const keys = (level: number) => [...new Set(BANK.filter((q) => q.level === level).map(keyOf))]

it('scores 2, 1 and 0', () => expect([scoreAnswer(true, false), scoreAnswer(true, true), scoreAnswer(false, false), scoreAnswer(false, true)]).toEqual([2, 1, 0, 0]))
it('ranks by score, then by faster time', () => {
  expect(beats({ score: 10, ms: 9 }, { score: 9, ms: 1 })).toBe(true)
  expect(beats({ score: 10, ms: 9 }, { score: 10, ms: 10 })).toBe(true)
  expect(beats({ score: 10, ms: 10 }, { score: 10, ms: 10 })).toBe(false)
})
it('masters after a 2 in two different rounds and loses it after a miss', () => {
  expect(conceptStatus([])).toBe('untested')
  expect(conceptStatus(attempts([2, 1]))).toBe('oneClean')
  expect(conceptStatus(attempts([2, 1], [2, 1]))).toBe('oneClean')
  expect(conceptStatus(attempts([2, 1], [2, 2]))).toBe('mastered')
  expect(conceptStatus(attempts([2, 1], [2, 2], [1, 3]))).toBe('needsWork')
  expect(conceptStatus(attempts([2, 1], [2, 2], [0, 3], [2, 4]))).toBe('oneClean')
  // Two questions on it in one round: both have to be right, in either order.
  expect(conceptStatus(attempts([0, 1], [2, 1]))).toBe('needsWork')
  expect(conceptStatus(attempts([2, 1], [0, 2], [2, 2]))).toBe('needsWork')
})
it('formats time and folds accents', () => {
  expect([clock(65_400), clock(3_725_000), clock(-5)]).toEqual(['1:05', '1:02:05', '0:00'])
  expect(fold('Oración')).toBe('oracion')
})

describe('picking concepts', () => {
  const pick = (level: number, h: History, open = LEVELS) => pickConcepts(BANK, level, open, h)

  it('starts a level with all of its concepts, and 4 of them twice', () => {
    for (const level of LEVELS) {
      const chosen = pick(level, history({ '1/ohms-law': attempts([0, 1]) }, {}))
      expect(chosen).toHaveLength(ROUND_QUESTIONS)
      expect(new Set(chosen)).toEqual(new Set(keys(level)))
      expect(Math.max(...keys(level).map((k) => chosen.filter((c) => c === k).length))).toBe(2)
      expect(chosen.every((k) => k.startsWith(`${level}/`))).toBe(true)
    }
  })
  it('later Level 1 rounds put up to 4 misses and new concepts first when something comes up twice', () => {
    const [a, b, c, d, e, f, g, ...untested] = keys(1)
    const miss = (r: number) => attempts([0, r])
    const h = history({ [a!]: miss(3), [b!]: miss(1), [c!]: miss(2), [d!]: miss(4), [e!]: miss(5), [f!]: attempts([2, 1], [2, 2]), [g!]: attempts([2, 1], [2, 2]) }, { 1: 3 })
    const chosen = pick(1, h)
    expect(chosen.slice(0, 4)).toEqual([b, c, a, d])
    expect(new Set(chosen)).toEqual(new Set(keys(1)))
    expect(untested.every((k) => chosen.filter((x) => x === k).length === 2)).toBe(true)
  })
  it('from Level 2 on, mixes in misses from open levels and 2 mastered reviews', () => {
    const [m1, m2, m3, miss] = keys(1)
    const h = history({ [m1!]: attempts([2, 1], [2, 4]), [m2!]: attempts([2, 1], [2, 2]), [m3!]: attempts([2, 1], [2, 3]), [miss!]: attempts([0, 5]), [keys(3)[0]!]: attempts([1, 6]), [keys(5)[0]!]: attempts([0, 1]) }, { 1: 2, 2: 1 })
    const chosen = pick(2, h, [1, 2, 3])
    expect(chosen).toHaveLength(ROUND_QUESTIONS)
    expect(chosen.filter((k) => !k.startsWith('2/')).sort()).toEqual([miss, keys(3)[0], m2, m3].sort())
  })
})

describe('picking questions', () => {
  const three = BANK.filter((q) => keyOf(q) === '4/underground').slice(0, 3)
  it('asks all of a concept before repeating any, and never the same one twice in a row', () => {
    expect(three).toHaveLength(3)
    let used: string[] = []
    const asked: string[] = []
    for (let i = 0; i < 9; i++) {
      const q = pickQuestion(three, used)
      used = markUsed(q, three, used)
      asked.push(q.id)
    }
    for (let i = 0; i < 9; i += 3) expect(new Set(asked.slice(i, i + 3)).size).toBe(3)
    for (let i = 1; i < 9; i++) expect(asked[i]).not.toBe(asked[i - 1])
  })
  it('works out what was used from everything asked, ignoring questions that are gone', () => {
    const [a, b, c] = three.map((q) => q.id)
    expect(usedFrom(three, [a!, 'L9-999', b!])).toEqual([a, b])
    expect(usedFrom(three, [a!, b!, c!, b!])).toEqual([b])
  })
  it('shuffles all four options', () => {
    const round = newRound(BANK, 1, [1], INITIAL)
    for (const order of round.optionOrder) expect([...order].sort()).toEqual([0, 1, 2, 3])
  })
  it('needs 14 usable questions on at least 7 concepts', () => {
    expect(isReady(BANK, 1)).toBe(true)
    expect(isReady(BANK.slice(0, 13), 1)).toBe(false)
    expect(isReady(BANK.filter((q) => keys(1).slice(0, 6).includes(keyOf(q))), 1)).toBe(false)
  })
  it('never asks a question twice in a round, even with the smallest bank that is allowed', () => {
    const small = BANK.filter((q) => q.level === 1).slice(0, 14)
    let s: State = INITIAL
    for (let i = 0; i < 6; i++) {
      const round = newRound(small, 1, [1], s)
      expect(new Set(round.ids).size).toBe(14)
      s = play(s, i, 1, small)
    }
  })
  it('goes through a whole level before it repeats much', () => {
    let s: State = INITIAL
    const seen: string[] = []
    for (let i = 0; i < 2; i++) { s = play(s, 0); seen.push(...s.result!.ids) }
    expect(new Set(seen).size).toBe(28)
  })
  it('runs at exam pace, or with no clock', () => {
    expect(ROUND_MINUTES).toBe(42)
    expect(newRound(BANK, 1, [1], INITIAL).limit).toBe(42)
    expect(newRound(BANK, 1, [1], INITIAL, false).limit).toBe(0)
  })
})

/** Plays a whole round. Misses the first `misses` questions. */
function play(s: State, misses: number, level = 1, bank = BANK): State {
  let out = reduce(s, { do: 'start', round: newRound(bank, level, LEVELS.filter((n) => isOpen(s, n)), s) })
  const questions: Question[] = out.round!.ids.map((id) => BANK.find((q) => q.id === id)!)
  questions.forEach((q, i) => {
    out = reduce(out, { do: 'pick', option: i < misses ? (q.answer + 1) % 4 : q.answer })
    out = reduce(out, { do: 'check', question: q })
    out = reduce(out, { do: 'next', questions, id: crypto.randomUUID(), at: Date.now() })
  })
  return out
}

describe('a round', () => {
  it('ends with a result and a high score', () => {
    const s = play(INITIAL, 1)
    expect(s.view).toBe('result')
    expect(s.best[1]!.score).toBe(92)
    expect(s.result!.isBest).toBe(true)
    const next = play(s, 3)
    expect(next.result!.isBest).toBe(false)
    expect(next.best[1]!.score).toBe(92)
  })
  it('opens the next level after two rounds of 70% or more', () => {
    const once = play(INITIAL, 4)
    expect(isOpen(once, 2)).toBe(false)
    expect(isOpen(play(once, 5), 2)).toBe(false)
    expect(isOpen(play(once, 4), 2)).toBe(true)
  })
  it('masters a whole level with enough clean rounds, then keeps working', () => {
    let s = INITIAL
    for (let i = 0; i < 3; i++) s = play(s, 0)
    expect(keys(1).every((k) => conceptStatus(s.concepts[k]) === 'mastered')).toBe(true)
    expect(play(s, 0).view).toBe('result')
    expect(play(s, 0, 2).best[2]!.score).toBe(100)
  })
  it('only counts time while running', () => {
    let s = reduce(INITIAL, { do: 'start', round: newRound(BANK, 1, [1], INITIAL) })
    s = reduce(s, { do: 'tick', ms: 1000 })
    s = reduce(reduce(s, { do: 'pause' }), { do: 'tick', ms: 1000 })
    expect(s.round!.elapsedMs).toBe(1000)
    s = reduce(reduce(s, { do: 'resume' }), { do: 'pick', option: 0 })
    s = reduce(s, { do: 'check', question: BANK.find((q) => q.id === s.round!.ids[0])! })
    expect(reduce(s, { do: 'tick', ms: 1000 }).round!.elapsedMs).toBe(1000)
  })
})

describe('loading saved progress', () => {
  const known = new Set(BANK.map((q) => q.id))
  it('survives nonsense', () => { for (const x of [null, 5, 'x', {}]) expect(repair(x, known).view).toBe('home') })
  it('reads scores saved by the first preview', () =>
    expect(conceptStatus(repair({ concepts: { '1/ohms-law': [2, 2] } }, known).concepts['1/ohms-law'])).toBe('mastered'))
  it('drops a round whose question no longer exists', () => {
    const s = reduce(INITIAL, { do: 'start', round: { ...newRound(BANK, 1, [1], INITIAL), ids: ['L1-999'] } })
    expect(repair(s, known)).toMatchObject({ round: null, view: 'home' })
  })
})

describe('practice', () => {
  const [x, y, z] = BANK.filter((q) => q.level === 1) as [Question, Question, Question]
  const item = (q: Question, s: 0 | 1 | 2) => ({ q: q.id, c: keyOf(q), s })
  const saved = (log: object[]) => repair({ ...INITIAL, log }, new Set(BANK.map((q) => q.id)))
  const finish = (s: State, clean = true) => {
    const questions = s.round!.ids.map((id) => BANK.find((q) => q.id === id)!)
    questions.forEach((q, i) => {
      s = reduce(reduce(s, { do: 'pick', option: clean ? q.answer : (q.answer + 1) % 4 }), { do: 'check', question: q })
      s = reduce(s, { do: 'next', questions, id: `p${s.log.length}-${i}`, at: 10 + s.log.length })
    })
    return s
  }
  const s = saved([
    { id: 'a', at: 1, level: 1, ms: 1, items: [item(x, 0), item(z, 2)] },
    { id: 'b', at: 2, level: 1, ms: 1, items: [item(y, 1), item(z, 2)] },
  ])
  it('asks exactly the questions that were missed or needed a hint, oldest first, with no clock', () => {
    expect(missedRound(BANK, s)).toMatchObject({ ids: [x.id, y.id], limit: 0, level: 0 })
    expect(missedQuestions(BANK.filter((q) => q.id !== x.id), s).map((q) => q.id)).toEqual([y.id])
  })
  it('clears a miss after a clean answer, without touching levels or high scores', () => {
    const after = finish(reduce(s, { do: 'start', round: missedRound(BANK, s) }))
    expect(after.view).toBe('result')
    expect(missedQuestions(BANK, after)).toEqual([])
    expect(isOpen(after, 2)).toBe(false)
    expect(after.best).toEqual({})
  })
  it('drills 7 different concepts from open levels only', () => {
    const round = drillRound(BANK, [1, 2], s)
    const questions = round.ids.map((id) => BANK.find((q) => q.id === id)!)
    expect(round).toMatchObject({ limit: 5, level: 0, drill: true })
    expect(new Set(questions.map(keyOf)).size).toBe(7)
    expect(questions.every((q) => q.level <= 2)).toBe(true)
    expect(finish(reduce(s, { do: 'start', round }), false).result).toMatchObject({ drill: true, isBest: false })
  })
})

it('keeps what someone had from the 7 question version', () => {
  const items = BANK.slice(0, 7).map((q) => ({ q: q.id, c: keyOf(q), s: 2 as const }))
  const old = { ...INITIAL, log: [1, 2].map((at) => ({ id: `r${at}`, at, level: 1, ms: 180_000, items })), settings: { timer: false }, round: { ...newRound(BANK, 1, [1], INITIAL), limit: undefined } }
  const s = repair(old, new Set(BANK.map((q) => q.id)))
  expect(isOpen(s, 2)).toBe(true)
  // A 3 minute round of 7 is not a score to beat with 14 questions.
  expect(s.best[1]).toBeUndefined()
  expect(s.settings.timer).toBe(false)
  expect(s.round!.limit).toBe(0)
})

it('shows points as a percent, never rounded up to a pass', () => {
  expect(percent([2, 2, 1, 0])).toBe(62)
  // 19 of 28 is 67.9%, and 20 of 28 is 71.4%.
  expect(percent([...Array<number>(9).fill(2), 1, 0, 0, 0, 0])).toBe(67)
  expect(percent([...Array<number>(10).fill(2), 0, 0, 0, 0])).toBe(71)
})
