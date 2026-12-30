import { z } from 'zod'
import { questionSchema } from './bank/schema'
import { ROUND_QUESTIONS } from './exam'
import { type Attempt, type Best, GOOD_PERCENT, type History, type Score, beats, percent, total } from './round'

/**
 * What is kept online and in backups: a list of finished rounds and exams, and the question reviews.
 * Scores, mastery and unlocked levels are never stored on their own. They are worked out from the list,
 * so two phones can be combined by joining their lists, in any order, any number of times.
 */
const score = z.union([z.literal(0), z.literal(1), z.literal(2)])
const roundLog = z.object({
  id: z.string(), at: z.number(), /** 0 is practice. */
  level: z.int().min(0).max(7), ms: z.number(),
  /** q: question id, null for rounds from before this list existed. c: "level/concept". */
  items: z.array(z.object({ q: z.string().nullable(), c: z.string(), s: score })),
})
const examResult = z.object({
  id: z.string(), at: z.number(), date: z.string(), mode: z.enum(['straight', 'blocks']), ids: z.array(z.string()),
  answers: z.array(z.number().nullable()), correct: z.number(), ms: z.number(), pass: z.number(),
})
const review = z.object({
  verdict: z.enum(['approved', 'rejected']).nullable(), by: z.string().nullable(), date: z.string().nullable(),
  edited: questionSchema.optional(), at: z.number(),
  /** What the code book says instead. */
  note: z.string().optional(),
  /** Fingerprint of the question that was checked. */
  of: z.string().optional(),
})
export const progressSchema = z.object({
  log: z.array(roundLog), exams: z.array(examResult), reviews: z.record(z.string(), review),
  /** Rounds and exams from this moment or earlier were erased. */
  erasedAt: z.number(),
})
export type RoundLog = z.infer<typeof roundLog>
export type ExamResult = z.infer<typeof examResult>
export type Review = z.infer<typeof review>
export type Progress = z.infer<typeof progressSchema>

const byTime = (a: { at: number; id: string }, b: { at: number; id: string }) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

function join<X extends { id: string; at: number }>(a: readonly X[], b: readonly X[], erasedAt: number): X[] {
  return [...new Map([...a, ...b].map((x) => [x.id, x])).values()].filter((x) => x.at > erasedAt).sort(byTime)
}

/** Combines two phones. The order does not matter, and doing it twice changes nothing. */
export function merge(a: Progress, b: Progress): Progress {
  const erasedAt = Math.max(a.erasedAt, b.erasedAt)
  const reviews: Progress['reviews'] = {}
  for (const id of [...new Set([...Object.keys(a.reviews), ...Object.keys(b.reviews)])].sort()) {
    const [x, y] = [a.reviews[id], b.reviews[id]]
    // The newest decision wins. An exact tie is settled the same way on both phones.
    reviews[id] = !x ? y! : !y ? x : x.at !== y.at ? (x.at > y.at ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y
  }
  return { log: join(a.log, b.log, erasedAt), exams: join(a.exams, b.exams, erasedAt), reviews, erasedAt }
}

const NOTHING: Progress = { log: [], exams: [], reviews: {}, erasedAt: 0 }
export const same = (a: Progress, b: Progress) => JSON.stringify(merge(a, NOTHING)) === JSON.stringify(merge(b, NOTHING))

export interface Derived extends History { best: Record<number, Best>; goodRounds: Record<number, number> }

/** Replays the finished rounds. */
export function replay(log: readonly RoundLog[]): Derived {
  const d: Derived = { concepts: {}, asked: {}, last: {}, rounds: {}, best: {}, goodRounds: {} }
  ;[...log].sort(byTime).forEach((round, i) => {
    const mine: Best = { score: percent(round.items.map((x) => x.s)), ms: round.ms }
    d.rounds[round.level] = (d.rounds[round.level] ?? 0) + 1
    if (mine.score >= GOOD_PERCENT) d.goodRounds[round.level] = (d.goodRounds[round.level] ?? 0) + 1
    // Rounds had 7 questions until 1.3. They still count for opening levels, but not against full rounds.
    if (round.level && round.items.length >= ROUND_QUESTIONS && beats(mine, d.best[round.level])) d.best[round.level] = mine
    for (const { q, c, s } of round.items) {
      ;(d.concepts[c] ??= []).push({ s, r: i + 1 })
      if (!q) continue
      ;(d.asked[c] ??= []).push(q)
      d.last[q] = { s, r: i + 1 }
    }
  })
  return d
}

/** Rebuilds a list of rounds from progress saved before the list existed. */
export function oldLog(concepts: Record<string, (Attempt | Score)[]>, best: Record<number, Best> = {}): RoundLog[] {
  const rounds = new Map<number, RoundLog['items']>()
  for (const [c, list] of Object.entries(concepts)) {
    list.forEach((a, i) => {
      const { s, r } = typeof a === 'number' ? { s: a, r: i } : a
      rounds.set(r, [...(rounds.get(r) ?? []), { q: null, c, s }])
    })
  }
  return [...rounds].map(([r, items]) => {
    const levels = items.map((x) => Number(x.c.split('/')[0]))
    const level = levels.toSorted((a, b) => levels.filter((x) => x === b).length - levels.filter((x) => x === a).length)[0]!
    const points = total(items.map((x) => x.s))
    const ms = best[level]?.score === points ? best[level].ms : 20 * 60_000
    return { id: `old-${r}-${level}-${items.map((x) => x.s).join('')}-${ms}`, at: r + 1, level, ms, items }
  })
}
