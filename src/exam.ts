import { LEVELS } from './bank/levels'

export const EXAM_QUESTIONS = 80
export const EXAM_MINUTES = 240
export const DEFAULT_PASS_PERCENT = 70
export const ROUND_QUESTIONS = 7
export const ROUND_MINUTES = 20
export const EXAM_BLOCKS = EXAM_MINUTES / ROUND_MINUTES

/** Questions per level. Rounds down, then gives the spare questions to the largest remainders. */
export function examQuestionsPerLevel(total = EXAM_QUESTIONS): number[] {
  // Work in hundredths so the remainders are exact.
  const parts = LEVELS.map((l, i) => ({ i, count: Math.floor((l.examShare * total) / 100), rest: (l.examShare * total) % 100 }))
  let spare = total - parts.reduce((n, p) => n + p.count, 0)
  for (const p of [...parts].sort((a, b) => b.rest - a.rest || a.i - b.i)) if (spare-- > 0) p.count++
  return parts.map((p) => p.count)
}

/** Splits the final into 20-minute blocks as evenly as possible: 8 blocks of 7, then 4 of 6. */
export function examBlocks(total = EXAM_QUESTIONS, blocks = EXAM_BLOCKS): number[] {
  return Array.from({ length: blocks }, (_, i) => Math.floor(total / blocks) + (i < total % blocks ? 1 : 0))
}
