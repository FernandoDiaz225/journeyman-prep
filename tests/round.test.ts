import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import type { Question } from '../src/bank/schema'
import { type Attempt, type History, beats, clock, conceptStatus, fold, isReady, keyOf, markUsed, newRound, pickConcepts, pickQuestion, scoreAnswer, usedFrom } from '../src/round'
import { INITIAL, type State, isOpen, reduce, repair } from '../src/store'

const LEVELS = [1, 2, 3, 4, 5, 6, 7]
const attempts = (...list: [number, number][]) => list.map(([s, r]) => ({ s, r }) as Attempt)
const history = (concepts: History['concepts'], rounds: History['rounds']): History => ({ concepts, rounds, asked: {} })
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
})
it('formats time and folds accents', () => {
  expect([clock(65_400), clock(3_725_000), clock(-5)]).toEqual(['1:05', '1:02:05', '0:00'])
  expect(fold('Oración')).toBe('oracion')
})

describe('picking concepts', () => {
  const pick = (level: number, h: History, open = LEVELS) => pickConcepts(BANK, level, open, h)

  it('starts a level with 7 untested concepts from that level', () => {
    for (const level of LEVELS) {
      const chosen = pick(level, history({ '1/ohms-law': attempts([0, 1]) }, {}))
      expect(new Set(chosen).size).toBe(7)
      expect(chosen.every((k) => k.startsWith(`${level}/`))).toBe(true)
    }
  })
  it('later Level 1 rounds take the 2 oldest misses and 5 core, untested first', () => {
    const [a, b, c, d, e, f, g, ...untested] = keys(1)
    const h = history({ [a!]: attempts([0, 3]), [b!]: attempts([1, 1]), [c!]: attempts([0, 2]), [d!]: attempts([2, 1]), [e!]: attempts([2, 2]), [f!]: attempts([2, 1], [2, 2]), [g!]: attempts([2, 1], [2, 2]) }, { 1: 3 })
    expect(new Set(pick(1, h))).toEqual(new Set([b, c, ...untested, d, e]))
  })
  it('uses core when there are no misses', () => {
    const [a, b, ...rest] = keys(1)
    const chosen = pick(1, history({ [a!]: attempts([2, 1], [2, 2]), [b!]: attempts([2, 1], [2, 2]) }, { 1: 2 }))
    expect(chosen.every((k) => rest.includes(k))).toBe(true)
  })
  it('from Level 2 on, mixes 4 core, 2 flex from open levels and 1 mastered review', () => {
    const [m1, m2, miss] = keys(1)
    const h = history({ [m1!]: attempts([2, 1], [2, 4]), [m2!]: attempts([2, 1], [2, 2]), [miss!]: attempts([0, 5]), [keys(3)[0]!]: attempts([1, 6]), [keys(5)[0]!]: attempts([0, 1]) }, { 1: 2, 2: 1 })
    const chosen = pick(2, h, [1, 2, 3])
    expect(chosen).toHaveLength(7)
    expect(chosen.filter((k) => k.startsWith('2/'))).toHaveLength(4)
    expect(chosen).toEqual(expect.arrayContaining([miss, keys(3)[0], m2]))
    // Level 5 is not open, so its miss waits.
    expect(chosen).not.toContain(keys(5)[0])
  })
})

describe('picking questions', () => {
  const three = BANK.filter((q) => q.concept === keyOf(q).split('/')[1] && keyOf(q) === '4/underground')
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
  it('needs 7 concepts with usable questions', () => {
    expect(isReady(BANK, 1)).toBe(true)
    expect(isReady(BANK.slice(0, 6), 1)).toBe(false)
  })
})

/** Plays a whole round. Misses the first `misses` questions. */
function play(s: State, misses: number, level = 1): State {
  let out = reduce(s, { do: 'start', round: newRound(BANK, level, LEVELS.filter((n) => isOpen(s, n)), s) })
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
    expect(s.best[1]!.score).toBe(12)
    expect(play(s, 3).best[1]!.score).toBe(12)
  })
  it('opens the next level after two rounds of 10 or more', () => {
    const once = play(INITIAL, 2)
    expect(isOpen(once, 2)).toBe(false)
    expect(isOpen(play(once, 3), 2)).toBe(false)
    expect(isOpen(play(once, 2), 2)).toBe(true)
  })
  it('masters a whole level with enough clean rounds, then keeps working', () => {
    let s = INITIAL
    for (let i = 0; i < 3; i++) s = play(s, 0)
    expect(keys(1).every((k) => conceptStatus(s.concepts[k]) === 'mastered')).toBe(true)
    expect(play(s, 0).view).toBe('result')
    expect(play(s, 0, 2).best[2]!.score).toBe(14)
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
