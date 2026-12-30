/** Days in a row with at least one finished round or exam. A day is the phone's own calendar day. */
const dayOf = (at: number) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()) }
/** Uses calendar days, not 24 hours, so clock changes cannot break a streak. */
const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)

export interface Streak {
  current: number
  best: number
  today: boolean
  /** The last 7 days, today last. */
  week: { date: Date; done: boolean }[]
}

export function streakOf(finished: readonly number[], now: number): Streak {
  // Progress from before rounds had a time was saved with tiny numbers. It has no real day.
  const days = new Set(finished.filter((at) => at > 1e12).map((at) => dayOf(at).getTime()))
  const today = dayOf(now)
  const runEnding = (d: Date) => { let n = 0; while (days.has(shift(d, -n).getTime())) n++; return n }
  const done = days.has(today.getTime())
  return {
    // Today still counts as open until it is over.
    current: done ? runEnding(today) : runEnding(shift(today, -1)),
    best: Math.max(0, ...[...days].map((t) => runEnding(new Date(t)))),
    today: done,
    week: [-6, -5, -4, -3, -2, -1, 0].map((n) => { const date = shift(today, n); return { date, done: days.has(date.getTime()) } }),
  }
}
