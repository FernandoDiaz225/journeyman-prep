import { expect, it } from 'vitest'
import { BANK } from '../src/bank'

const ROOT3 = Math.sqrt(3)
const amps = (n: number, digits = 0) => `${n.toFixed(digits)} amps`
/** Drops a trailing ".0", so 34 prints as "34" and 42.5 as "42.5". */
const plain = (n: number) => String(Number(n.toFixed(2)))
const va = (n: number) => `${Math.round(n).toLocaleString('en-US')} volt-amps`

// Standard ratings from Table 240.6(A), as far as these questions need.
const STANDARD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250]
const nextUp = (n: number) => STANDARD.find((s) => s >= n - 1e-9)!
const nextDown = (n: number) => STANDARD.findLast((s) => s <= n + 1e-9)!

const boxCount = (cables: number) => cables * 2 + 1 /* grounds */ + 1 /* clamps */ + 2 /* device */

/** Each calculation is worked out again here from the numbers in its question. */
const RECOMPUTE: Record<string, () => string> = {
  'L1-002': () => amps(120 / (1 / (1 / 12 + 1 / 12) + 6)),
  'L1-003': () => amps(36_000 / (ROOT3 * 208)),
  'L1-006': () => `${9.5 / 0.25} feet`,
  'L1-008': () => `${240 / 12.5} ohms`,
  'L1-009': () => amps(1500 / 120, 1),
  'L1-010': () => `$${(4.5 * 3 * 30 * 0.12).toFixed(2)}`,
  'L1-012': () => `${Math.round((1920 / (240 * 10)) * 100)}%`,
  'L1-013': () => va(2000 * 3),
  'L1-014': () => amps(nextUp(16 * 1.25)),
  'L1-015': () => `${((2 * 12.9 * 20 * 100) / 10_380).toFixed(1)} volts`,
  'L1-016': () => `${(120 * 0.03).toFixed(1)} volts`,
  'L2-001': () => amps(200 * 0.83),
  'L2-008': () => va(10_000 + (30_000 - 10_000) * 0.4),
  'L2-009': () => va(3000 + (12_000 - 3000) * 0.35),
  'L2-018': () => amps(75_000 / (ROOT3 * 480)),
  'L3-001': () => amps(nextUp(80 * 1.25 + 100)),
  'L3-002': () => va(Math.max(5000, 4500)),
  'L3-003': () => va(3 * 1500),
  'L3-004': () => `${(8 * (1 + (16 - 12) * 0.05)).toFixed(1)} kilowatts`,
  'L3-006': () => amps(20 * 0.8),
  'L3-016': () => amps(40 * 0.7),
  'L3-017': () => amps(Math.round(55 * 0.87 * 10 + 1e-6) / 10, 1),
  'L4-002': () => String(Math.floor(0.213 / 0.0133)),
  'L4-014': () => `${(boxCount(2) * 2.25).toFixed(1)} cubic inches`,
  'L4-015': () => `${boxCount(3) * 2} cubic inches`,
  'L4-016': () => `${8 * 3} inches`,
  'L4-017': () => `${6 * 3 + 2 + 2} inches`,
  'L5-009': () => amps(20 * 0.8),
  'L5-013': () => amps((4500 / 240) * 1.25, 1),
  'L5-014': () => amps((10_000 / 240) * 1.25, 1),
  'L5-016': () => amps(20 * 1.25),
  'L6-003': () => `${plain(34 * 1.25)} amps`,
  'L6-004': () => `${plain(28 * 1.25)} amps`,
  'L6-005': () => `${plain(30.8 * 1.25)} amps`,
  'L6-006': () => amps(20 * 1.25),
  'L6-007': () => amps(20 * 1.15),
  'L6-008': () => amps(28 * 2.5),
  'L6-009': () => amps(nextUp(34 * 1.75)),
  'L6-010': () => `${plain(34 * 1.25 + 14 + 14)} amps`,
  'L6-011': () => amps(nextDown(90 + 14 + 14)),
  'L6-012': () => `${plain(34 * 1.15)} amps`,
  'L6-017': () => `${((120 * 60) / 4).toLocaleString('en-US')} rpm`,
  'L6-018': () => amps(200 * 1.15),
  'L6-020': () => amps(25_000 / 240),
  'L7-015': () => amps(40 * 1.25),
  'L7-016': () => amps(10 * 1.25 * 1.25, 1),
}

const calculations = BANK.filter((q) => q.type === 'calculation')

it('every calculation has a recompute, and no extras', () =>
  expect(Object.keys(RECOMPUTE).sort()).toEqual(calculations.map((q) => q.id).sort()))

it.each(calculations.map((q) => [q.id, q] as const))('%s matches its marked answer', (id, q) =>
  expect(q.options[q.answer]).toBe(RECOMPUTE[id]!()))
