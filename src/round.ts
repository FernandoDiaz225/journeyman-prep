import type { Question } from './bank/schema'
import { ROUND_QUESTIONS } from './exam'

export type Score = 0 | 1 | 2
/** One scored answer: the score and the number of the round it came from. */
export interface Attempt { s: Score; r: number }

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

/** What the round builder needs to know about the player. */
export interface History {
  /** "level/concept" -> attempts, oldest first */
  concepts: Record<string, Attempt[]>
  /** "level/concept" -> every question id asked, oldest first */
  asked: Record<string, string[]>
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

/** Higher score wins. Ties go to the faster time. */
export const beats = (a: Best, b: Best | undefined) => !b || a.score > b.score || (a.score === b.score && a.ms < b.ms)

/** Mastered after a 2 in two different rounds. Any score below 2 starts the count over. */
export function conceptStatus(attempts: readonly Attempt[] = []): Status {
  if (!attempts.length) return 'untested'
  const lastMiss = attempts.findLastIndex((a) => a.s < 2)
  const cleanRounds = new Set(attempts.slice(lastMiss + 1).map((a) => a.r)).size
  return cleanRounds >= 2 ? 'mastered' : cleanRounds === 1 ? 'oneClean' : 'needsWork'
}

export function groupByConcept(bank: readonly Question[]) {
  const groups = new Map<string, Question[]>()
  for (const q of bank) groups.set(keyOf(q), [...(groups.get(keyOf(q)) ?? []), q])
  return groups
}

/** A level can be played once 7 of its concepts have a question that may be used. */
export const isReady = (bank: readonly Question[], level: number) =>
  new Set(bank.filter((q) => q.level === level).map((q) => q.concept)).size >= ROUND_QUESTIONS

/**
 * Picks the 7 concepts for a round.
 *   First round of a level: 7 concepts, untested first.
 *   Later rounds of Level 1: 5 core and 2 flex.
 *   Later rounds from Level 2 on: 4 core, 2 flex from any open level, 1 mastered concept from an earlier level.
 * Core: untested, then concepts one clean score away, then whatever was seen longest ago.
 * Flex: concepts last scored 0 or 1, oldest miss first. Empty flex and review places go to core.
 */
export function pickConcepts(bank: readonly Question[], level: number, openLevels: readonly number[], h: History, random = Math.random): string[] {
  const all = shuffle([...groupByConcept(bank).keys()], random)
  const levelOf = (key: string) => Number(key.split('/')[0])
  const status = (key: string) => conceptStatus(h.concepts[key])
  const lastSeen = (key: string) => h.concepts[key]?.at(-1)?.r ?? -1
  const oldestFirst = (a: string, b: string) => lastSeen(a) - lastSeen(b)
  const chosen: string[] = []
  const take = (from: string[], n: number) => {
    for (const key of from) if (n > 0 && !chosen.includes(key)) { chosen.push(key); n-- }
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
    take(all.filter((key) => flexLevels.includes(levelOf(key)) && status(key) === 'needsWork').sort(oldestFirst), 2)
    if (level > 1) take(all.filter((key) => levelOf(key) < level && status(key) === 'mastered').sort(oldestFirst), 1)
  }
  take(core, ROUND_QUESTIONS - chosen.length)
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

export function newRound(bank: readonly Question[], level: number, openLevels: readonly number[], h: History, random = Math.random): Round {
  const groups = groupByConcept(bank)
  const chosen = shuffle(pickConcepts(bank, level, openLevels, h, random), random).map((key) => pickQuestion(groups.get(key)!, usedFrom(groups.get(key)!, h.asked[key]), random))
  return {
    level, ids: chosen.map((q) => q.id), optionOrder: chosen.map(() => shuffle([0, 1, 2, 3], random)),
    index: 0, picked: null, hint: false, checked: false, scores: [], elapsedMs: 0, paused: false,
  }
}

export function clock(ms: number) {
  const s = Math.floor(Math.max(0, ms) / 1000)
  const h = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(mm).padStart(2, '0')}` : mm}:${String(s % 60).padStart(2, '0')}`
}

/** Lowercase with accents removed, so searches match either way. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
