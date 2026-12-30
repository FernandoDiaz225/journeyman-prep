import { type ReactNode, useEffect, useRef } from 'react'
import { ROUND_QUESTIONS } from './exam'
import type { Score } from './round'
import { T } from './strings'

const PATHS = {
  study: 'M13.5 2.5 5 13.5h6l-1 8 9-12h-6.5z',
  progress: 'M4 13h4v7H4zM10 8h4v12h-4zM16 4h4v16h-4z',
  exam: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0z',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6 6 18', check: 'M5 13l4.5 4.5L19 7',
  pause: 'M8 5v14M16 5v14', next: 'M9 5l7 7-7 7',
  flag: 'M6 21V4h11l-2.5 4L17 12H6', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z', search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, filled = false }: { name: IconName; filled?: boolean }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'}>
      <path d={PATHS[name]} />
      {name === 'exam' && <path d="M12 7.5V12l3 2" className={filled ? 'cut' : ''} />}
    </svg>
  )
}

/** The questions as breakers: up is 2 points, middle is 1, down is a miss, empty is still to do. */
export function Breakers({ scores, count = ROUND_QUESTIONS, now = scores.length }: { scores: readonly Score[]; count?: number; now?: number }) {
  const names = [T.breakerMiss, T.breakerHint, T.breakerRight]
  const list = Array.from({ length: count }, (_, i) => scores[i])
  return (
    <div className={count > 7 ? 'breakers many' : 'breakers'} role="img" aria-label={T.breakers(list.map((s) => (s === undefined ? T.breakerTodo : names[s])).join(', '))}>
      {list.map((s, i) => <i key={i} className={`${s === undefined ? '' : `s${s}`} ${i === now ? 'now' : ''}`} />)}
    </div>
  )
}

export function Segments<V extends string | number>({ label, value, options, onPick }: {
  label: string; value: V; options: [V, string][]; onPick: (v: V) => void
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([v, name]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>)}
    </div>
  )
}

export function Switch({ label, text, on, onFlip }: { label: string; text: string; on: boolean; onFlip: () => void }) {
  return (
    <button className="row switch" role="switch" aria-checked={on} onClick={onFlip}>
      <span className="grow">{label}<small>{text}</small></span><i />
    </button>
  )
}

/** Bottom sheet. The native dialog keeps focus inside; it closes by button, backdrop, Escape or swiping down. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  const drag = (y: number) => { if (ref.current) ref.current.style.transform = y > 0 ? `translateY(${y}px)` : '' }
  return (
    <dialog ref={ref} aria-label={title} onClose={(e) => e.target === e.currentTarget && onClose() /* React also passes up a nested sheet's close */} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="sheet">
        <div
          className="sheet-top"
          onTouchStart={(e) => { start.current = e.touches[0]!.clientY }}
          onTouchMove={(e) => start.current !== null && drag(e.touches[0]!.clientY - start.current)}
          onTouchEnd={(e) => {
            const moved = start.current === null ? 0 : e.changedTouches[0]!.clientY - start.current
            start.current = null
            drag(0)
            if (moved > 80) ref.current?.close()
          }}
        >
          <h2>{title}</h2>
          <button className="round-button" aria-label={T.close} onClick={() => ref.current?.close()}><Icon name="close" /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  )
}
