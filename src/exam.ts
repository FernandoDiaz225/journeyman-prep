import { LEVELS } from './bank/levels'
import type { Question } from './bank/schema'
import { groupByConcept, shuffle } from './round'

export const EXAM_QUESTIONS = 80
export const EXAM_MINUTES = 240
/** The exam gives 3 minutes per question. A study round runs at the same pace: 14 questions in 42 minutes. */
export const MINUTES_PER_QUESTION = EXAM_MINUTES / EXAM_QUESTIONS
export const ROUND_QUESTIONS = 14
export const ROUND_MINUTES = ROUND_QUESTIONS * MINUTES_PER_QUESTION
/** A quick drill, for when there is no time for a round. */
export const DRILL_QUESTIONS = 7
export const DRILL_MINUTES = 5
/** One block of the practice exam, about the size of a study round. */
export const BLOCK_MINUTES = 40
export const BREAK_MINUTES = 5
export const EXAM_BLOCKS = EXAM_MINUTES / BLOCK_MINUTES
/** Once a level has this many usable questions, every fourth one is kept for the final only. */
export const HOLD_BACK_FROM = 70

/** Questions per level. Rounds down, then gives the spare questions to the largest remainders. */
export function examQuestionsPerLevel(total = EXAM_QUESTIONS): number[] {
  // Work in hundredths so the remainders are exact.
  const parts = LEVELS.map((l, i) => ({ i, count: Math.floor((l.examShare * total) / 100), rest: (l.examShare * total) % 100 }))
  let spare = total - parts.reduce((n, p) => n + p.count, 0)
  for (const p of [...parts].sort((a, b) => b.rest - a.rest || a.i - b.i)) if (spare-- > 0) p.count++
  return parts.map((p) => p.count)
}

/** Splits the final into 40-minute blocks as evenly as possible: 2 blocks of 14, then 4 of 13. */
export function examBlocks(total = EXAM_QUESTIONS, blocks = EXAM_BLOCKS): number[] {
  return Array.from({ length: blocks }, (_, i) => Math.floor(total / blocks) + (i < total % blocks ? 1 : 0))
}

/** Ids kept out of rounds so the final has questions the player has not practiced. */
export function heldBack(bank: readonly Question[]): Set<string> {
  return new Set(LEVELS.flatMap((l) => {
    const mine = bank.filter((q) => q.level === l.number)
    return mine.length >= HOLD_BACK_FROM ? mine.filter((_, i) => i % 4 === 3).map((q) => q.id) : []
  }))
}

export const canTakeExam = (bank: readonly Question[]) =>
  examQuestionsPerLevel().every((need, i) => bank.filter((q) => q.level === i + 1).length >= need)

/** Held-back questions first, then an even spread over the level's concepts. */
export function pickExam(bank: readonly Question[], random = Math.random): Question[] {
  const held = heldBack(bank)
  const picked = examQuestionsPerLevel().flatMap((need, i) => {
    const mine = shuffle(bank.filter((q) => q.level === i + 1), random)
    const piles = shuffle([...groupByConcept(mine).values()], random)
    const spread: Question[] = []
    for (let row = 0; spread.length < mine.length; row++) for (const pile of piles) if (pile[row]) spread.push(pile[row]!)
    return [...spread.filter((q) => held.has(q.id)), ...spread.filter((q) => !held.has(q.id))].slice(0, need)
  })
  return shuffle(picked, random)
}

export type ExamMode = 'straight' | 'blocks'
export interface ExamRun {
  mode: ExamMode
  /** How many blocks it was split into. */
  blocks: number
  ids: string[]
  optionOrder: number[][]
  answers: (number | null)[]
  flags: boolean[]
  index: number
  /** Always 0 in straight mode. */
  block: number
  /** Real clock time when the exam, or this block, runs out. It keeps running if the app is closed. */
  endsAt: number
  /** Set during a break: when the 5 minutes are up. */
  breakUntil: number | null
  usedMs: number
}

const minutes = (n: number) => n * 60_000
const allotted = (mode: ExamMode) => minutes(mode === 'straight' ? EXAM_MINUTES : BLOCK_MINUTES)

export function startExam(bank: readonly Question[], mode: ExamMode, now: number, random = Math.random): ExamRun {
  const ids = pickExam(bank, random).map((q) => q.id)
  return {
    mode, blocks: EXAM_BLOCKS, ids, optionOrder: ids.map(() => shuffle([0, 1, 2, 3], random)), answers: ids.map(() => null), flags: ids.map(() => false),
    index: 0, block: 0, endsAt: now + allotted(mode), breakUntil: null, usedMs: 0,
  }
}

/** First and one-past-last question the player can move between right now. */
export function examRange(e: Pick<ExamRun, 'mode' | 'block' | 'ids'>): [number, number] {
  if (e.mode === 'straight') return [0, e.ids.length]
  const sizes = examBlocks(e.ids.length)
  const from = sizes.slice(0, e.block).reduce((n, s) => n + s, 0)
  return [from, from + sizes[e.block]!]
}

/** Until 1.3 there were 12 blocks of 20 minutes. One of those that is still running carries on as one clock with the time it had left. */
export const keepOldExam = (e: ExamRun, now: number): ExamRun =>
  e.mode === 'straight' || e.blocks === EXAM_BLOCKS ? { ...e, blocks: EXAM_BLOCKS } : { ...e, mode: 'straight', blocks: EXAM_BLOCKS, block: 0, breakUntil: null, endsAt: now + minutes(EXAM_MINUTES) - e.usedMs, usedMs: 0 }

export const isLastBlock = (e: ExamRun) => e.mode === 'straight' || e.block === EXAM_BLOCKS - 1

/** Time used so far, counting the part that is running. */
export const examUsed = (e: ExamRun, now: number) =>
  e.usedMs + (e.breakUntil === null ? Math.min(allotted(e.mode), Math.max(0, allotted(e.mode) - (e.endsAt - now))) : 0)

export const endBlock = (e: ExamRun, now: number): ExamRun => ({ ...e, usedMs: examUsed(e, now), breakUntil: now + minutes(BREAK_MINUTES) })

export function nextBlock(e: ExamRun, now: number): ExamRun {
  const next = { ...e, block: e.block + 1, breakUntil: null, endsAt: now + allotted(e.mode) }
  return { ...next, index: examRange(next)[0] }
}

export const passCount = (percent: number, total = EXAM_QUESTIONS) => Math.ceil((total * percent) / 100)
