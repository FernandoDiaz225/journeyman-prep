import { createContext, useContext } from 'react'
import type { Question } from './bank/schema'
import { type ExamMode, type ExamRun, endBlock, examRange, examUsed, keepOldExam, nextBlock } from './exam'
import { type Derived, type ExamResult, type Progress, type Review, type RoundLog, merge, oldLog, progressSchema, replay, same } from './progress'
import type { Reviews } from './review'
import { type Best, type Round, type Score, keyOf, scoreAnswer } from './round'
import type { Sync } from './sync'
import type { ThemeChoice } from './theme'

export const BREAK_MS = 5 * 60_000
/** After this much of a round, a break is the first thing offered. */
export const LONG_ROUND_MS = 15 * 60_000

export type Tab = 'study' | 'progress' | 'exam'
export interface Result { level: number; ids: string[]; scores: Score[]; ms: number; limit: number; drill?: boolean; isBest: boolean; best: Best | undefined }
export interface Settings {
  /** Rounds run at exam pace. Off is no clock. */
  timer: boolean
  theme: ThemeChoice; size: 'normal' | 'large' | 'largest'; font: 'standard' | 'easy'
  pass: 70 | 75; unlockAll: boolean; examMode: ExamMode
  /** Ask questions nobody has checked yet. They are always labeled. */
  drafts: boolean
  streak: boolean
}
/** concepts, asked, rounds, best and goodRounds are always worked out from the log. */
export interface State extends Derived {
  tab: Tab
  /** On a break: when it ends. 0 is no break. */
  breakUntil: number
  view: 'home' | 'round' | 'result'
  round: Round | null
  result: Result | null
  /** Every finished round, oldest first. */
  log: RoundLog[]
  erasedAt: number
  exam: ExamRun | null
  /** The exam result on screen, if any. */
  examShown: ExamResult | null
  /** Past exams, oldest first. */
  exams: ExamResult[]
  reviews: Reviews
  reviewer: string
  search: string
  filter: 'all' | 'needsWork' | 'oneClean' | 'mastered' | 'untested'
  settings: Settings
}

export const INITIAL: State = {
  tab: 'study', breakUntil: 0, view: 'home', round: null, result: null, log: [], erasedAt: 0, ...replay([]),
  exam: null, examShown: null, exams: [], reviews: {}, reviewer: '', search: '', filter: 'all',
  settings: { timer: true, theme: 'auto', size: 'normal', font: 'standard', pass: 70, unlockAll: false, examMode: 'blocks', drafts: true, streak: true },
}

export type Action =
  | { do: 'tab'; tab: Tab }
  | { do: 'home' } | { do: 'pause' } | { do: 'resume' } | { do: 'hint' } | { do: 'discard' } | { do: 'erase'; at: number }
  | { do: 'start'; round: Round }
  | { do: 'pick'; option: number }
  | { do: 'check'; question: Question }
  | { do: 'next'; questions: Question[]; id: string; at: number }
  | { do: 'merge'; progress: Progress }
  | { do: 'tick'; ms: number }
  /** until 0 skips or ends the break. */
  | { do: 'break'; until: number }
  | { do: 'find'; search?: string; filter?: State['filter'] }
  | { do: 'set'; change: Partial<Settings> }
  | { do: 'restore'; state: State }
  | { do: 'review'; id: string; review: Omit<Review, 'at'> | null; at: number }
  | { do: 'reviewer'; name: string }
  | { do: 'examStart'; exam: ExamRun }
  | { do: 'examPick'; option: number } | { do: 'examFlag' } | { do: 'examGo'; index: number }
  | { do: 'examEndBlock'; now: number } | { do: 'examNextBlock'; now: number }
  | { do: 'examFinish'; id: string; now: number; date: string; answers: ReadonlyMap<string, number> }
  | { do: 'examShow'; result: ExamResult | null }

export const progressOf = (s: State): Progress => ({ log: s.log, exams: s.exams, reviews: s.reviews, erasedAt: s.erasedAt })

const patch = (s: State, change: Partial<Round>): State => (s.round ? { ...s, round: { ...s.round, ...change } } : s)
const replaceAt = <X>(list: X[], i: number, x: X) => list.map((old, j) => (j === i ? x : old))

export function reduce(s: State, a: Action): State {
  const r = s.round
  const e = s.exam
  switch (a.do) {
    case 'tab': return patch({ ...s, tab: a.tab }, a.tab === s.tab ? {} : { paused: true })
    case 'home': return patch({ ...s, view: 'home' }, { paused: true })
    case 'pause': return patch(s, { paused: true })
    case 'resume': return patch({ ...s, tab: 'study', view: 'round' }, { paused: false })
    case 'hint': return patch(s, { hint: true })
    case 'discard': return { ...s, round: null, view: 'home' }
    // Reviews are work done for the question bank, not study progress, so they stay.
    case 'erase': return { ...INITIAL, settings: s.settings, reviews: s.reviews, reviewer: s.reviewer, erasedAt: a.at }
    case 'merge': {
      const merged = merge(progressOf(s), a.progress)
      return same(merged, progressOf(s)) ? s : { ...s, ...merged, ...replay(merged.log) }
    }
    case 'start': return { ...s, breakUntil: 0, tab: 'study', view: 'round', round: a.round, result: null }
    case 'pick': return r?.checked ? s : patch(s, { picked: a.option })
    case 'check':
      if (!r || r.checked || r.picked === null) return s
      return patch(s, { checked: true, scores: [...r.scores, scoreAnswer(r.picked === a.question.answer, r.hint)] })
    case 'next': {
      if (!r?.checked) return s
      if (r.index + 1 < r.ids.length) return patch(s, { index: r.index + 1, picked: null, hint: false, checked: false })
      const items = a.questions.map((q, i) => ({ q: q.id, c: keyOf(q), s: r.scores[i]! }))
      const log = [...s.log, { id: a.id, at: a.at, level: r.level, ms: r.elapsedMs, items }]
      const now = replay(log)
      const best = now.best[r.level]
      const isBest = !!best && (best.score !== s.best[r.level]?.score || best.ms !== s.best[r.level]?.ms)
      return {
        ...s, view: 'result', round: null, log, ...now,
        result: { level: r.level, ids: r.ids, scores: r.scores, ms: r.elapsedMs, limit: r.limit, drill: r.drill, isBest, best },
      }
    }
    // The clock stops while an answer is on screen.
    case 'tick': return r && !r.paused && !r.checked ? patch(s, { elapsedMs: r.elapsedMs + a.ms }) : s
    case 'break': return { ...s, view: 'home', breakUntil: a.until }
    case 'find': return { ...s, search: a.search ?? s.search, filter: a.filter ?? s.filter }
    case 'set': return { ...s, settings: { ...s.settings, ...a.change } }
    case 'restore': return a.state
    case 'reviewer': return { ...s, reviewer: a.name }
    case 'review': {
      const review = { ...(a.review ?? { verdict: null, by: null, date: null }), at: a.at }
      return { ...s, reviews: { ...s.reviews, [a.id]: review } }
    }
    case 'examStart': return patch({ ...s, tab: 'exam', exam: a.exam, examShown: null }, { paused: true })
    case 'examPick': return e ? { ...s, exam: { ...e, answers: replaceAt(e.answers, e.index, a.option) } } : s
    case 'examFlag': return e ? { ...s, exam: { ...e, flags: replaceAt(e.flags, e.index, !e.flags[e.index]) } } : s
    case 'examGo': {
      if (!e) return s
      const [from, to] = examRange(e)
      return { ...s, exam: { ...e, index: Math.min(to - 1, Math.max(from, a.index)) } }
    }
    case 'examEndBlock': return e && e.breakUntil === null ? { ...s, exam: endBlock(e, a.now) } : s
    case 'examNextBlock': return e && e.breakUntil !== null ? { ...s, exam: nextBlock(e, a.now) } : s
    case 'examFinish': {
      if (!e) return s
      const correct = e.ids.filter((id, i) => e.answers[i] !== null && e.answers[i] === a.answers.get(id)).length
      const result: ExamResult = { id: a.id, at: a.now, date: a.date, mode: e.mode, ids: e.ids, answers: e.answers, correct, ms: examUsed(e, a.now), pass: s.settings.pass }
      return { ...s, exam: null, examShown: result, exams: [...s.exams, result] }
    }
    case 'examShow': return { ...s, examShown: a.result }
  }
}

export const isOpen = (s: State, level: number) => level === 1 || s.settings.unlockAll || (s.goodRounds[level - 1] ?? 0) >= 2

/** Turns anything that was saved, by this version or an older one, into a state the app can use. */
export function repair(saved: unknown, knownIds: ReadonlySet<string>): State {
  if (typeof saved !== 'object' || saved === null) return INITIAL
  const s: State = { ...INITIAL, ...(saved as Partial<State>) }
  s.settings = { ...INITIAL.settings, ...s.settings }
  const old = saved as { log?: unknown; exams?: Partial<ExamResult>[]; reviews?: Record<string, Partial<Review>> }
  // Older versions had no list of rounds, and no ids or times on exams and reviews.
  const parsed = progressSchema.safeParse({
    log: old.log ?? oldLog(s.concepts, s.best),
    exams: (old.exams ?? []).map((x) => ({ ...x, id: x.id ?? `old-${x.date}-${x.correct}-${x.ms}`, at: x.at ?? (Date.parse(x.date ?? '') || 1) })),
    reviews: Object.fromEntries(Object.entries(old.reviews ?? {}).map(([id, x]) => [id, { ...x, at: x.at ?? 1 }])),
    erasedAt: s.erasedAt,
  })
  const progress = parsed.success ? parsed.data : progressOf(INITIAL)
  Object.assign(s, progress, replay(progress.log))
  const known = (x: { ids: string[] } | null | undefined) => !!x && x.ids.every((id) => knownIds.has(id))
  if (!known(s.round)) s.round = null
  if (!known(s.result)) s.result = null
  if (!known(s.exam)) s.exam = null
  if (!known(s.examShown)) s.examShown = null
  if (s.exam) s.exam = keepOldExam(s.exam, Date.now())
  // A round saved before 1.3 keeps its 20 minutes.
  if (s.round) s.round = { ...s.round, limit: s.round.limit ?? (s.settings.timer ? 20 : 0) }
  if (s.result) s.result = { ...s.result, limit: s.result.limit ?? 0, best: s.best[s.result.level] }
  if ((s.view === 'round' && !s.round) || (s.view === 'result' && !s.result)) s.view = 'home'
  return patch(s, { paused: true })
}

export interface Toast { text: string; label?: string; run?: () => void; stay?: boolean }
export interface AppContext {
  s: State
  act: (a: Action) => void
  /** Every question that may be asked, for rounds and the final. */
  bank: readonly Question[]
  /** Any question by id, with local edits applied. */
  byId: ReadonlyMap<string, Question>
  toast: (t: Toast) => void
  openReview: (id: string | null) => void
  sync: Sync
}
export const Ctx = createContext<AppContext>(null!)
export const useApp = () => useContext(Ctx)
