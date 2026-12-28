import { type ReactNode, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { BANK } from './bank'
import { Exam } from './screens/Exam'
import { Progress } from './screens/Progress'
import { ResultScreen, RoundScreen } from './screens/Round'
import { Settings } from './screens/Settings'
import { Home, timerText } from './screens/Study'
import { Ctx, type Tab, load, reduce, save } from './store'
import { T } from './strings'
import { applyTheme } from './theme'
import { Icon, Sheet } from './ui'

const TABS: [Tab, string][] = [['study', T.tabStudy], ['progress', T.tabProgress], ['exam', T.tabExam]]

export function App() {
  const [s, act] = useReducer(reduce, new Set(BANK.map((q) => q.id)), load)
  const [settings, setSettings] = useState(false)
  const [soon, setSoon] = useState<[string, string] | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const bar = useBarHeight()
  const r = s.round
  const ticking = !!r && !r.paused && !r.checked && s.view === 'round'

  useEffect(() => save(s), [s])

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
    if (!toast) return
    const id = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(id)
  }, [toast])

  return (
    <Ctx.Provider value={{ s, act, toast: (text, undo) => setToast({ text, undo }), soon: (title, text) => setSoon([title, text]) }}>
      <div className="app">
        <Pane name="study" on={s.tab === 'study' && s.view === 'home'} title={T.appName} onSettings={() => setSettings(true)}><Home /></Pane>
        {s.tab === 'study' && s.view === 'round' && r && <RoundScreen />}
        {s.tab === 'study' && s.view === 'result' && s.result && <ResultScreen result={s.result} />}
        <Pane name="progress" on={s.tab === 'progress'} title={T.tabProgress} onSettings={() => setSettings(true)}><Progress /></Pane>
        <Pane name="exam" on={s.tab === 'exam'} title={T.tabExam} onSettings={() => setSettings(true)}><Exam /></Pane>
        <div className="bar" ref={bar}>
          {r && s.tab !== 'study' && (
            <button className="mini" onClick={() => act({ do: 'resume' })}>
              <span className="grow">{T.questionOf(r.index + 1, r.ids.length)}<small>{timerText(r.elapsedMs, s.settings.timer)}</small></span><b>{T.resume}</b>
            </button>
          )}
          <nav>
            {TABS.map(([tab, name]) => (
              <button key={tab} aria-current={s.tab === tab ? 'page' : undefined} onClick={() => act(tab === s.tab && tab === 'study' ? { do: 'home' } : { do: 'tab', tab })}>
                <span><Icon name={tab} filled={s.tab === tab} /></span>{name}
              </button>
            ))}
          </nav>
        </div>
        <div className="toast-area" role="status">
          {toast && <div className="toast"><span className="grow">{toast.text}</span>{toast.undo && <button onClick={() => { toast.undo?.(); setToast(null) }}>{T.undo}</button>}</div>}
        </div>
      </div>
      {settings && <Settings onClose={() => setSettings(false)} />}
      {soon && <Sheet title={soon[0]} onClose={() => setSoon(null)}><p>{soon[1]}</p><p className="meta">{T.comingSoon}</p></Sheet>}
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
