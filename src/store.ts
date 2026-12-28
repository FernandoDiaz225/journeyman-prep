import { createContext, useContext } from 'react'
import type { Question } from './bank/schema'
import { type Best, type Round, type Score, beats, scoreAnswer, total } from './round'
import type { ThemeChoice } from './theme'

export type Tab = 'study' | 'progress' | 'exam'
export interface Result { level: number; ids: string[]; scores: Score[]; ms: number; isBest: boolean; best: Best }
export interface Settings {
  timer: boolean; theme: ThemeChoice; size: 'normal' | 'large' | 'largest'; font: 'standard' | 'easy'
  pass: 70 | 75; unlockAll: boolean; examMode: 'straight' | 'blocks'
}
export interface State {
  tab: Tab
  view: 'home' | 'round' | 'result'
  round: Round | null
  result: Result | null
  best: Record<number, Best>
  /** Rounds of 10 or more, per level. */
  goodRounds: Record<number, number>
  /** "level/concept" -> scores, oldest first */
  concepts: Record<string, Score[]>
  search: string
  filter: 'all' | 'needsWork' | 'oneClean' | 'mastered' | 'untested'
  settings: Settings
}

export const INITIAL: State = {
  tab: 'study', view: 'home', round: null, result: null, best: {}, goodRounds: {}, concepts: {}, search: '', filter: 'all',
  settings: { timer: true, theme: 'auto', size: 'normal', font: 'standard', pass: 70, unlockAll: false, examMode: 'blocks' },
}

export type Action =
  | { do: 'tab'; tab: Tab }
  | { do: 'home' } | { do: 'pause' } | { do: 'resume' } | { do: 'hint' } | { do: 'discard' } | { do: 'erase' }
  | { do: 'start'; round: Round }
  | { do: 'pick'; option: number }
  | { do: 'check'; question: Question }
  | { do: 'next'; questions: Question[] }
  | { do: 'tick'; ms: number }
  | { do: 'find'; search?: string; filter?: State['filter'] }
  | { do: 'set'; change: Partial<Settings> }
  | { do: 'restore'; state: State }

const patch = (s: State, change: Partial<Round>): State => (s.round ? { ...s, round: { ...s.round, ...change } } : s)

export function reduce(s: State, a: Action): State {
  const r = s.round
  switch (a.do) {
    case 'tab': return patch({ ...s, tab: a.tab }, a.tab === s.tab ? {} : { paused: true })
    case 'home': return patch({ ...s, view: 'home' }, { paused: true })
    case 'pause': return patch(s, { paused: true })
    case 'resume': return patch({ ...s, tab: 'study', view: 'round' }, { paused: false })
    case 'hint': return patch(s, { hint: true })
    case 'discard': return { ...s, round: null, view: 'home' }
    case 'erase': return { ...INITIAL, settings: s.settings }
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
      const concepts = { ...s.concepts }
      a.questions.forEach((q, i) => {
        const key = `${q.level}/${q.concept}`
        concepts[key] = [...(concepts[key] ?? []), r.scores[i]!]
      })
      return {
        ...s, view: 'result', round: null, concepts, best: { ...s.best, [r.level]: best },
        goodRounds: { ...s.goodRounds, [r.level]: (s.goodRounds[r.level] ?? 0) + (mine.score >= 10 ? 1 : 0) },
        result: { level: r.level, ids: r.ids, scores: r.scores, ms: mine.ms, isBest, best },
      }
    }
    case 'tick': return r && !r.paused && !r.checked ? patch(s, { elapsedMs: r.elapsedMs + a.ms }) : s
    case 'find': return { ...s, search: a.search ?? s.search, filter: a.filter ?? s.filter }
    case 'set': return { ...s, settings: { ...s.settings, ...a.change } }
    case 'restore': return a.state
  }
}

export const isOpen = (s: State, level: number) => level === 1 || s.settings.unlockAll || (s.goodRounds[level - 1] ?? 0) >= 2

const KEY = 'journeyman-prep/v1'

/** Storage can be full, blocked or empty, so every read and write may fail quietly. */
export function load(knownIds: ReadonlySet<string>): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null
    if (!saved) return INITIAL
    const s: State = { ...INITIAL, ...saved, settings: { ...INITIAL.settings, ...saved.settings } }
    if (s.round?.ids.some((id) => !knownIds.has(id))) s.round = null
    if (s.result?.ids.some((id) => !knownIds.has(id))) s.result = null
    if ((s.view === 'round' && !s.round) || (s.view === 'result' && !s.result)) s.view = 'home'
    return patch(s, { paused: true })
  } catch { return INITIAL }
}
export function save(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* keep going without saving */ }
}

export interface AppContext { s: State; act: (a: Action) => void; toast: (text: string, undo?: () => void) => void; soon: (title: string, text: string) => void }
export const Ctx = createContext<AppContext>(null!)
export const useApp = () => useContext(Ctx)
