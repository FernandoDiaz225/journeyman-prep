import type { Question } from './bank/schema'
import { DRILL_MINUTES, DRILL_QUESTIONS, ROUND_MINUTES, ROUND_QUESTIONS } from './exam'

export type Score = 0 | 1 | 2
/** One scored answer: the score and the number of the round it came from. */
export interface Attempt { s: Score; r: number }

export interface Round {
  level: number
  /** Minutes on the clock. 0 is no limit. */
  limit: number
  drill?: boolean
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

/** The score is a percent. */
export interface Best { score: number; ms: number }
export type Status = 'untested' | 'needsWork' | 'oneClean' | 'mastered'

/** What the round builder needs to know about the player. */
export interface History {
  /** "level/concept" -> attempts, oldest first */
  concepts: Record<string, Attempt[]>
  /** "level/concept" -> every question id asked, oldest first */
  asked: Record<string, string[]>
  /** Question id -> its last answer */
  last: Record<string, Attempt>
  /** Finished rounds per level */
  rounds: Record<number, number>
}

export const keyOf = (q: Pick<Question, 'level' | 'concept'>) => `${q.level}/${q.concept}`

export function shuffle<X>(items: readonly X[], random = Math.random): X[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export const scoreAnswer = (right: boolean, hint: boolean): Score => (right ? (hint ? 1 : 2) : 0)
export const total = (scores: readonly number[]) => scores.reduce((n, s) => n + s, 0)

/** Points as a percent of the most there could be, rounded down so 69.9% never looks like a pass. */
export const percent = (scores: readonly number[]) => Math.floor((total(scores) / (scores.length * 2)) * 100)
/** What a round needs to help open the next level. It is the usual passing score of the exam. */
export const GOOD_PERCENT = 70

/** Higher score wins. Ties go to the faster time. */
export const beats = (a: Best, b: Best | undefined) => !b || a.score > b.score || (a.score === b.score && a.ms < b.ms)

/** Mastered after two clean rounds, where every answer on the concept scored 2. Any lower score starts the count over. */
export function conceptStatus(attempts: readonly Attempt[] = []): Status {
  if (!attempts.length) return 'untested'
  const lastMiss = attempts.findLast((a) => a.s < 2)?.r ?? -1
  const cleanRounds = new Set(attempts.filter((a) => a.r > lastMiss).map((a) => a.r)).size
  return cleanRounds >= 2 ? 'mastered' : cleanRounds === 1 ? 'oneClean' : 'needsWork'
}

export function groupByConcept(bank: readonly Question[]) {
  const groups = new Map<string, Question[]>()
  for (const q of bank) groups.set(keyOf(q), [...(groups.get(keyOf(q)) ?? []), q])
  return groups
}

/** A level can be played once it has 14 questions that may be used, on at least 7 concepts. */
export function isReady(bank: readonly Question[], level: number) {
  const mine = bank.filter((q) => q.level === level)
  return mine.length >= ROUND_QUESTIONS && new Set(mine.map((q) => q.concept)).size >= 7
}

/**
 * Picks the concepts for a round of 14. A concept can come up twice, with two different questions.
 *   First round of a level: every concept of the level, untested first, then some of them again.
 *   Later rounds of Level 1: up to 4 flex, the rest core.
 *   Later rounds from Level 2 on: up to 4 flex from any open level, 2 mastered concepts from earlier levels, the rest core.
 * Core: untested, then concepts one clean round away, then whatever was seen longest ago.
 * Flex: concepts with a miss or a hint last time, oldest first. Empty flex and review places go to core.
 */
export function pickConcepts(bank: readonly Question[], level: number, openLevels: readonly number[], h: History, random = Math.random): string[] {
  const groups = groupByConcept(bank)
  const all = shuffle([...groups.keys()], random)
  const levelOf = (key: string) => Number(key.split('/')[0])
  const status = (key: string) => conceptStatus(h.concepts[key])
  const lastSeen = (key: string) => h.concepts[key]?.at(-1)?.r ?? -1
  const oldestFirst = (a: string, b: string) => lastSeen(a) - lastSeen(b)
  const chosen: string[] = []
  /** Takes up to n concepts that are in the round fewer than `times` times and still have a question left. */
  const take = (from: string[], n: number, times = 1) => {
    for (const key of from) {
      const already = chosen.filter((k) => k === key).length
      if (n > 0 && already < Math.min(times, groups.get(key)!.length)) { chosen.push(key); n-- }
    }
  }

  const mine = all.filter((key) => levelOf(key) === level)
  const core = [
    ...mine.filter((key) => status(key) === 'untested'),
    ...mine.filter((key) => status(key) === 'oneClean').sort(oldestFirst),
    ...mine.filter((key) => status(key) === 'mastered' || status(key) === 'needsWork').sort(oldestFirst),
  ]
  if (h.rounds[level]) {
    const flexLevels = level === 1 ? [1] : openLevels
    // Take flex and review first, so core cannot use up a concept they need.
    take(all.filter((key) => flexLevels.includes(levelOf(key)) && status(key) === 'needsWork').sort(oldestFirst), 4)
    if (level > 1) take(all.filter((key) => levelOf(key) < level && status(key) === 'mastered').sort(oldestFirst), 2)
  }
  for (let times = 1; chosen.length < ROUND_QUESTIONS && times <= ROUND_QUESTIONS; times++) take(core, ROUND_QUESTIONS - chosen.length, times)
  return chosen
}

/** The next question for a concept. None repeats until all of that concept's questions have been asked. */
export function pickQuestion(questions: readonly Question[], used: readonly string[] = [], random = Math.random): Question {
  const fresh = questions.filter((q) => !used.includes(q.id))
  const pool = fresh.length ? fresh : questions.length > 1 ? questions.filter((q) => q.id !== used.at(-1)) : questions
  return pool[Math.floor(random() * pool.length)]!
}

/** The "used" list after asking a question. It starts over once every question has been asked. */
export function markUsed(q: Question, questions: readonly Question[], used: readonly string[] = []): string[] {
  return questions.every((x) => used.includes(x.id)) ? [q.id] : [...used.filter((id) => id !== q.id), q.id]
}

/** Works out the "used" list from everything asked so far, for the questions that can be asked now. */
export function usedFrom(questions: readonly Question[], asked: readonly string[] = []): string[] {
  const byId = new Map(questions.map((q) => [q.id, q]))
  return asked.reduce<string[]>((used, id) => (byId.has(id) ? markUsed(byId.get(id)!, questions, used) : used), [])
}

const makeRound = (level: number, chosen: readonly Question[], limit: number, random: () => number): Round => ({
  level, limit, ids: chosen.map((q) => q.id), optionOrder: chosen.map(() => shuffle([0, 1, 2, 3], random)),
  index: 0, picked: null, hint: false, checked: false, scores: [], elapsedMs: 0, paused: false,
})

/** One question for each concept in the list, never the same question twice. */
function questionsFor(concepts: readonly string[], bank: readonly Question[], h: Pick<History, 'asked'>, random: () => number): Question[] {
  const groups = groupByConcept(bank)
  const chosen: Question[] = []
  for (const key of concepts) {
    const group = groups.get(key)!
    chosen.push(pickQuestion(group.filter((q) => !chosen.includes(q)), usedFrom(group, h.asked[key]), random))
  }
  return shuffle(chosen, random)
}

export const newRound = (bank: readonly Question[], level: number, openLevels: readonly number[], h: History, timed = true, random = Math.random): Round =>
  makeRound(level, questionsFor(pickConcepts(bank, level, openLevels, h, random), bank, h, random), timed ? ROUND_MINUTES : 0, random)

/** The level number of a practice round: missed questions or a quick drill. It never opens a level or sets a high score. */
export const PRACTICE = 0

/** Seven questions on different concepts from the open levels, against a 5 minute clock. */
export function drillRound(bank: readonly Question[], openLevels: readonly number[], h: Pick<History, 'asked'>, random = Math.random): Round {
  const open = bank.filter((q) => openLevels.includes(q.level))
  const concepts = shuffle([...groupByConcept(open).keys()], random).slice(0, DRILL_QUESTIONS)
  return { ...makeRound(PRACTICE, questionsFor(concepts, open, h, random), DRILL_MINUTES, random), drill: true }
}

/** Questions whose last answer was wrong or needed a hint, oldest miss first. */
export const missedQuestions = (bank: readonly Question[], h: Pick<History, 'last'>): Question[] =>
  bank.filter((q) => (h.last[q.id]?.s ?? 2) < 2).sort((a, b) => h.last[a.id]!.r - h.last[b.id]!.r)

/** Up to 7 missed questions, with no clock. It can be shorter, so that it never asks anything else. */
export const missedRound = (bank: readonly Question[], h: Pick<History, 'last'>, random = Math.random): Round =>
  makeRound(PRACTICE, missedQuestions(bank, h).slice(0, DRILL_QUESTIONS), 0, random)

export function clock(ms: number) {
  const s = Math.floor(Math.max(0, ms) / 1000)
  const h = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(mm).padStart(2, '0')}` : mm}:${String(s % 60).padStart(2, '0')}`
}

/** Lowercase with accents removed, so searches match either way. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
