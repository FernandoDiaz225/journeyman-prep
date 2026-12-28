import type { Question } from './bank/schema'
import { ROUND_QUESTIONS } from './exam'

export type Score = 0 | 1 | 2

export interface Round {
  level: number
  ids: string[]
  /** For each question, the order its options are shown in. */
  optionOrder: number[][]
  index: number
  picked: number | null
  hint: boolean
  checked: boolean
  scores: Score[]
  elapsedMs: number
  paused: boolean
}

export interface Best { score: number; ms: number }
export type Status = 'untested' | 'needsWork' | 'oneClean' | 'mastered'

export function shuffle<X>(items: readonly X[], random = Math.random): X[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** One question each from up to 7 concepts. Step 2 adds the core, flex and review mix. */
export function newRound(bank: readonly Question[], level: number, random = Math.random): Round {
  const seen = new Set<string>()
  const chosen = shuffle(bank.filter((q) => q.level === level), random)
    .filter((q) => !seen.has(q.concept) && seen.add(q.concept))
    .slice(0, ROUND_QUESTIONS)
  return {
    level, ids: chosen.map((q) => q.id), optionOrder: chosen.map(() => shuffle([0, 1, 2, 3], random)),
    index: 0, picked: null, hint: false, checked: false, scores: [], elapsedMs: 0, paused: false,
  }
}

export const scoreAnswer = (right: boolean, hint: boolean): Score => (right ? (hint ? 1 : 2) : 0)
export const total = (scores: readonly number[]) => scores.reduce((n, s) => n + s, 0)

/** Higher score wins. Ties go to the faster time. */
export const beats = (a: Best, b: Best | undefined) => !b || a.score > b.score || (a.score === b.score && a.ms < b.ms)

/** Scores for one concept, oldest first, one per round. Any score below 2 starts the count over. */
export function conceptStatus(scores: readonly Score[] = []): Status {
  if (!scores.length) return 'untested'
  const clean = scores.length - 1 - scores.findLastIndex((s) => s < 2)
  return clean >= 2 ? 'mastered' : clean === 1 ? 'oneClean' : 'needsWork'
}

export function clock(ms: number) {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Lowercase with accents removed, so searches match either way. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
