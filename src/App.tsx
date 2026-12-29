import { type ReactNode, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { BANK } from './bank'
import { type Saved, save, today } from './db'
import { isLastBlock } from './exam'
import { startOffline } from './pwa'
import { applyReview, playable } from './review'
import { clock } from './round'
import { ExamHome, ExamResultScreen, ExamRunScreen } from './screens/Exam'
import { Progress } from './screens/Progress'
import { ResultScreen, RoundScreen } from './screens/Round'
import { Settings } from './screens/Settings'
import { Home, timerText } from './screens/Study'
import { Ctx, type State, type Tab, type Toast, progressOf, reduce } from './store'
import { T } from './strings'
import { useSync } from './sync'
import { applyTheme } from './theme'
import { Icon } from './ui'

const Review = lazy(() => import('./screens/Review'))

const TABS: [Tab, string][] = [['study', T.tabStudy], ['progress', T.tabProgress], ['exam', T.tabExam]]

export function App({ initial, savedSync }: { initial: State; savedSync: Saved }) {
  const [s, act] = useReducer(reduce, initial)
  const [settings, setSettings] = useState(false)
  const [review, setReview] = useState<{ id: string | null } | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [now, setNow] = useState(Date.now)
  const byId = useMemo(() => new Map(BANK.map((q) => [q.id, applyReview(q, s.reviews[q.id])])), [s.reviews])
  const bank = useMemo(() => playable(BANK, s.reviews, s.settings.drafts), [s.reviews, s.settings.drafts])
  const progress = useMemo(() => progressOf(s), [s.log, s.exams, s.reviews, s.erasedAt])
  const sync = useSync(savedSync, progress, (merged) => act({ do: 'merge', progress: merged }))
  const bar = useBarHeight()
  const r = s.round
  const e = s.exam
  const ticking = !!r && !r.paused && !r.checked && s.view === 'round'
  const finishExam = () => act({ do: 'examFinish', id: crypto.randomUUID(), now: Date.now(), date: today(), answers: new Map([...byId].map(([id, q]) => [id, q.answer])) })

  useEffect(() => void save(s), [s])

  // Tells the script in index.html that every file loaded.
  useEffect(() => { window.dispatchEvent(new Event('app-ready')) }, [])

  useEffect(() => startOffline((update) => setToast({ text: T.updateReady, label: T.updateNow, run: update, stay: true })), [])

  // The exam uses the real clock, so it keeps counting while the app is closed.
  useEffect(() => {
    if (!e) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [!e])
  useEffect(() => {
    if (!e || e.breakUntil !== null || now < e.endsAt) return
    if (isLastBlock(e)) finishExam()
    else act({ do: 'examEndBlock', now: e.endsAt })
  }, [e, now])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.size = s.settings.size
    root.dataset.font = s.settings.font
    const apply = () => applyTheme(s.settings.theme)
    apply()
    const media = matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
    const host = new MutationObserver(apply)
    host.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => { media.removeEventListener('change', apply); host.disconnect() }
  }, [s.settings.size, s.settings.font, s.settings.theme])

  useEffect(() => {
    if (!ticking) return
    let last = performance.now()
    const tick = () => { const now = performance.now(); act({ do: 'tick', ms: now - last }); last = now }
    const id = setInterval(tick, 500)
    return () => { clearInterval(id); tick() }
  }, [ticking])

  // The phone may close the app in the background at any time, so leaving always pauses.
  useEffect(() => {
    const leave = () => document.visibilityState === 'hidden' && act({ do: 'pause' })
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [])

  useEffect(() => {
    if (!toast || toast.stay) return
    const id = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(id)
  }, [toast])

  return (
    <Ctx.Provider value={{ s, act, bank, byId, sync, toast: setToast, openReview: (id) => { act({ do: 'pause' }); setReview({ id }) } }}>
      <div className="app">
        <Pane name="study" on={s.tab === 'study' && s.view === 'home'} title={T.appName} onSettings={() => setSettings(true)}><Home /></Pane>
        {s.tab === 'study' && s.view === 'round' && r && <RoundScreen />}
        {s.tab === 'study' && s.view === 'result' && s.result && <ResultScreen result={s.result} />}
        <Pane name="progress" on={s.tab === 'progress'} title={T.tabProgress} onSettings={() => setSettings(true)}><Progress /></Pane>
        <Pane name="exam" on={s.tab === 'exam' && !e && !s.examShown} title={T.tabExam} onSettings={() => setSettings(true)}><ExamHome /></Pane>
        {s.tab === 'exam' && e && <ExamRunScreen exam={e} now={now} onFinish={finishExam} />}
        {s.tab === 'exam' && !e && s.examShown && <ExamResultScreen result={s.examShown} />}
        {review && <Suspense><Review startId={review.id} onClose={() => setReview(null)} /></Suspense>}
        <div className="bar" ref={bar}>
          {e && s.tab !== 'exam' && (
            <button className="mini" onClick={() => act({ do: 'tab', tab: 'exam' })}>
              <span className="grow">{T.examRunning}<small>{T.timeLeft(clock((e.breakUntil ?? e.endsAt) - now))}</small></span><b>{T.resume}</b>
            </button>
          )}
          {r && !e && s.tab !== 'study' && (
            <button className="mini" onClick={() => act({ do: 'resume' })}>
              <span className="grow">{T.questionOf(r.index + 1, r.ids.length)}<small>{timerText(r.elapsedMs, s.settings.timer)}</small></span><b>{T.resume}</b>
            </button>
          )}
          <nav>
            {TABS.map(([tab, name]) => (
              <button key={tab} aria-current={s.tab === tab ? 'page' : undefined} onClick={() => { setReview(null); act(tab === s.tab && tab === 'study' ? { do: 'home' } : { do: 'tab', tab }) }}>
                <span><Icon name={tab} filled={s.tab === tab} /></span>{name}
              </button>
            ))}
          </nav>
        </div>
        <div className="toast-area" role="status">
          {toast && <div className="toast"><span className="grow">{toast.text}</span>{toast.run && <button onClick={() => { toast.run?.(); setToast(null) }}>{toast.label}</button>}</div>}
        </div>
      </div>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </Ctx.Provider>
  )
}

/** A tab's screen. It stays mounted while hidden, and its scroll position is saved. */
function Pane({ name, on, title, onSettings, children }: { name: string; on: boolean; title: string; onSettings: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const key = `journeyman-prep/scroll/${name}`
  useLayoutEffect(() => { try { ref.current?.scrollTo(0, Number(localStorage.getItem(key)) || 0) } catch { /* start at the top */ } }, [key])
  return (
    <main ref={ref} className="pane" data-on={on} inert={!on} onScroll={(e) => { try { localStorage.setItem(key, String(e.currentTarget.scrollTop)) } catch { /* not saved */ } }}>
      <div className="top">
        <h1>{title}</h1>
        <button className="round-button" aria-label={T.settings} onClick={onSettings}><Icon name="person" /></button>
      </div>
      <div className="content">{children}</div>
    </main>
  )
}

/** Keeps --bar-h equal to the bottom bar's real height. iPhone home-screen apps can report it wrong at launch. */
function useBarHeight() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => document.documentElement.style.setProperty('--bar-h', `${el.getBoundingClientRect().height}px`)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el, { box: 'border-box' })
    const timers = [100, 400, 1000, 2500].map((ms) => setTimeout(measure, ms))
    window.addEventListener('pageshow', measure)
    document.addEventListener('visibilitychange', measure)
    window.visualViewport?.addEventListener('resize', measure)
    return () => {
      watch.disconnect(); timers.forEach(clearTimeout)
      window.removeEventListener('pageshow', measure)
      document.removeEventListener('visibilitychange', measure)
      window.visualViewport?.removeEventListener('resize', measure)
    }
  }, [])
  return ref
}
