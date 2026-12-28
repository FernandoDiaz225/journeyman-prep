import { createContext, useContext } from 'react'
import type { Question } from './bank/schema'
import { type ExamMode, type ExamResult, type ExamRun, endBlock, examRange, examUsed, nextBlock } from './exam'
import type { Review, Reviews } from './review'
import { type Attempt, type Best, type History, type Round, type Score, beats, groupByConcept, keyOf, markUsed, scoreAnswer, total } from './round'
import type { ThemeChoice } from './theme'

export type Tab = 'study' | 'progress' | 'exam'
export interface Result { level: number; ids: string[]; scores: Score[]; ms: number; isBest: boolean; best: Best }
export interface Settings {
  timer: boolean; theme: ThemeChoice; size: 'normal' | 'large' | 'largest'; font: 'standard' | 'easy'
  pass: 70 | 75; unlockAll: boolean; examMode: ExamMode
  /** Ask questions nobody has checked yet. They are always labeled. */
  drafts: boolean
}
export interface State extends History {
  tab: Tab
  view: 'home' | 'round' | 'result'
  round: Round | null
  result: Result | null
  best: Record<number, Best>
  /** Rounds of 10 or more, per level. */
  goodRounds: Record<number, number>
  exam: ExamRun | null
  /** The exam result on screen, if any. */
  examShown: ExamResult | null
  /** Past exams, newest first. */
  exams: ExamResult[]
  reviews: Reviews
  reviewer: string
  search: string
  filter: 'all' | 'needsWork' | 'oneClean' | 'mastered' | 'untested'
  settings: Settings
}

export const INITIAL: State = {
  tab: 'study', view: 'home', round: null, result: null, best: {}, goodRounds: {}, rounds: {}, concepts: {}, used: {},
  exam: null, examShown: null, exams: [], reviews: {}, reviewer: '', search: '', filter: 'all',
  settings: { timer: true, theme: 'auto', size: 'normal', font: 'standard', pass: 70, unlockAll: false, examMode: 'blocks', drafts: true },
}

export type Action =
  | { do: 'tab'; tab: Tab }
  | { do: 'home' } | { do: 'pause' } | { do: 'resume' } | { do: 'hint' } | { do: 'discard' } | { do: 'erase' }
  | { do: 'start'; round: Round }
  | { do: 'pick'; option: number }
  | { do: 'check'; question: Question }
  | { do: 'next'; questions: Question[]; bank: readonly Question[] }
  | { do: 'tick'; ms: number }
  | { do: 'find'; search?: string; filter?: State['filter'] }
  | { do: 'set'; change: Partial<Settings> }
  | { do: 'restore'; state: State }
  | { do: 'review'; id: string; review: Review | null }
  | { do: 'reviewer'; name: string }
  | { do: 'examStart'; exam: ExamRun }
  | { do: 'examPick'; option: number } | { do: 'examFlag' } | { do: 'examGo'; index: number }
  | { do: 'examEndBlock'; now: number } | { do: 'examNextBlock'; now: number }
  | { do: 'examFinish'; now: number; date: string; answers: ReadonlyMap<string, number> }
  | { do: 'examShow'; result: ExamResult | null }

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
    case 'erase': return { ...INITIAL, settings: s.settings, reviews: s.reviews, reviewer: s.reviewer }
    case 'start': return { ...s, tab: 'study', view: 'round', round: a.round, result: null }
    case 'pick': return r?.checked ? s : patch(s, { picked: a.option })
    case 'check':
      if (!r || r.checked || r.picked === null) return s
      return patch(s, { checked: true, scores: [...r.scores, scoreAnswer(r.picked === a.question.answer, r.hint)] })
    case 'next': {
      if (!r?.checked) return s
      if (r.index + 1 < r.ids.length) return patch(s, { index: r.index + 1, picked: null, hint: false, checked: false })
      const mine: Best = { score: total(r.scores), ms: r.elapsedMs }
      const isBest = beats(mine, s.best[r.level])
      const best = isBest ? mine : s.best[r.level]!
      const number = total(Object.values(s.rounds)) + 1
      const groups = groupByConcept(a.bank)
      const concepts = { ...s.concepts }
      const used = { ...s.used }
      a.questions.forEach((q, i) => {
        const key = keyOf(q)
        concepts[key] = [...(concepts[key] ?? []), { s: r.scores[i]!, r: number }]
        used[key] = markUsed(q, groups.get(key) ?? [q], used[key])
      })
      return {
        ...s, view: 'result', round: null, concepts, used, best: { ...s.best, [r.level]: best },
        rounds: { ...s.rounds, [r.level]: (s.rounds[r.level] ?? 0) + 1 },
        goodRounds: { ...s.goodRounds, [r.level]: (s.goodRounds[r.level] ?? 0) + (mine.score >= 10 ? 1 : 0) },
        result: { level: r.level, ids: r.ids, scores: r.scores, ms: mine.ms, isBest, best },
      }
    }
    case 'tick': return r && !r.paused && !r.checked ? patch(s, { elapsedMs: r.elapsedMs + a.ms }) : s
    case 'find': return { ...s, search: a.search ?? s.search, filter: a.filter ?? s.filter }
    case 'set': return { ...s, settings: { ...s.settings, ...a.change } }
    case 'restore': return a.state
    case 'reviewer': return { ...s, reviewer: a.name }
    case 'review': {
      const { [a.id]: _, ...rest } = s.reviews
      return { ...s, reviews: a.review ? { ...rest, [a.id]: a.review } : rest }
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
      const result: ExamResult = { date: a.date, mode: e.mode, ids: e.ids, answers: e.answers, correct, ms: examUsed(e, a.now), pass: s.settings.pass }
      return { ...s, exam: null, examShown: result, exams: [result, ...s.exams] }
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
  // The first preview kept plain scores without round numbers.
  s.concepts = Object.fromEntries(Object.entries(s.concepts).map(([key, list]) =>
    [key, (list as (Attempt | Score)[]).map((a, i) => (typeof a === 'number' ? { s: a, r: i } : a))]))
  const known = (x: { ids: string[] } | null) => !!x && x.ids.every((id) => knownIds.has(id))
  if (!known(s.round)) s.round = null
  if (!known(s.result)) s.result = null
  if (!known(s.exam)) s.exam = null
  if (!known(s.examShown)) s.examShown = null
  s.exams = s.exams.filter(known)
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
}
export const Ctx = createContext<AppContext>(null!)
export const useApp = () => useContext(Ctx)
