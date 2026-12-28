import { describe, expect, it } from 'vitest'
import { BANK } from '../src/bank'
import { beats, clock, conceptStatus, fold, newRound, scoreAnswer } from '../src/round'
import { INITIAL, type State, isOpen, reduce } from '../src/store'

it('scores 2, 1 and 0', () => expect([scoreAnswer(true, false), scoreAnswer(true, true), scoreAnswer(false, false), scoreAnswer(false, true)]).toEqual([2, 1, 0, 0]))
it('ranks by score, then by faster time', () => {
  expect(beats({ score: 10, ms: 9 }, { score: 9, ms: 1 })).toBe(true)
  expect(beats({ score: 10, ms: 9 }, { score: 10, ms: 10 })).toBe(true)
  expect(beats({ score: 10, ms: 10 }, { score: 10, ms: 10 })).toBe(false)
})
it('masters after two clean rounds and loses it after a miss', () => {
  expect(conceptStatus([])).toBe('untested')
  expect(conceptStatus([2])).toBe('oneClean')
  expect(conceptStatus([2, 2])).toBe('mastered')
  expect(conceptStatus([2, 2, 0])).toBe('needsWork')
  expect(conceptStatus([2, 2, 0, 2])).toBe('oneClean')
})
it('formats time and folds accents', () => { expect(clock(65_400)).toBe('1:05'); expect(fold('Oración')).toBe('oracion') })

/** Plays a whole round. Misses the first `misses` questions. */
function play(s: State, misses: number): State {
  let out = reduce(s, { do: 'start', round: newRound(BANK, 1) })
  const questions = out.round!.ids.map((id) => BANK.find((q) => q.id === id)!)
  questions.forEach((q, i) => {
    out = reduce(out, { do: 'pick', option: i < misses ? (q.answer + 1) % 4 : q.answer })
    out = reduce(out, { do: 'check', question: q })
    out = reduce(out, { do: 'next', questions })
  })
  return out
}

describe('a round', () => {
  it('has 7 different concepts', () => expect(new Set(newRound(BANK, 1).ids).size).toBe(7))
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
  it('only counts time while running', () => {
    let s = reduce(INITIAL, { do: 'start', round: newRound(BANK, 1) })
    s = reduce(s, { do: 'tick', ms: 1000 })
    s = reduce(reduce(s, { do: 'pause' }), { do: 'tick', ms: 1000 })
    expect(s.round!.elapsedMs).toBe(1000)
  })
})
