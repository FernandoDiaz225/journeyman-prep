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

// Table values the questions rely on, copied from the tables they cite. A person with the book still has to confirm them.
const COPPER_75: [string, number][] = [['8 AWG', 50], ['6 AWG', 65], ['4 AWG', 85], ['3 AWG', 100], ['2 AWG', 115], ['1 AWG', 130], ['1/0 AWG', 150], ['2/0 AWG', 175], ['3/0 AWG', 200], ['4/0 AWG', 230]]
const ALUMINUM_75: [string, number][] = [['1/0 AWG', 120], ['2/0 AWG', 135], ['3/0 AWG', 155], ['4/0 AWG', 180], ['250 kcmil', 205]]
const CIRCULAR_MILS: [string, number][] = [['12 AWG', 6530], ['10 AWG', 10_380], ['8 AWG', 16_510], ['6 AWG', 26_240], ['4 AWG', 41_740], ['3/0 AWG', 167_800], ['4/0 AWG', 211_600]]
const smallest = (table: [string, number][], need: number) => table.find(([, value]) => value >= need - 1e-9)![0]
const tenth = (n: number) => Math.round(n * 10 + 1e-6) / 10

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
  'L1-022': () => `${(240 ** 2 / (480 ** 2 / 9600)).toLocaleString('en-US')} watts`,
  'L1-023': () => amps(112 / (120 ** 2 / 1500), 1),
  'L1-024': () => `${Math.round((10 * 746) / 0.85).toLocaleString('en-US')} watts`,
  'L1-025': () => `$${((40 * (400 - 150) * 10 * 250) / 1000 * 0.12).toLocaleString('en-US')}`,
  'L1-026': () => amps(120 / 10 + 120 / 20 + 120 / 20),
  'L1-027': () => `${(240 / (10 + 20 / 2)) * (20 / 2)} volts`,
  'L1-028': () => `${((ROOT3 * 480 * 60 * 0.85) / 1000).toFixed(1)} kilowatts`,
  'L1-029': () => amps((3 * 5000) / (ROOT3 * 208)),
  'L1-030': () => va(80 * 125 * 3.5),
  'L1-031': () => va(30 * 200),
  'L1-032': () => `${((ROOT3 * 12.9 * 80 * 250) / 52_620).toFixed(1)} volts`,
  'L1-033': () => smallest(CIRCULAR_MILS, (2 * 12.9 * 16 * 150) / (120 * 0.03)),
  'L1-036': () => `${4.5 * 8 * 3 * 8} square feet`,
  'L2-022': () => smallest(COPPER_75, 150 * 0.83),
  'L2-023': () => smallest(ALUMINUM_75, 200 * 0.83),
  'L2-028': () => va(10_000 + 0.4 * (2400 * 3 + 4500 + 12_000 + 5000 + 4500 - 10_000) + 0.65 * 10_000),
  'L2-029': () => va(3000 + 0.35 * (2800 * 3 + 3 * 1500 - 3000)),
  'L2-030': () => `${(Math.round(75_000 / (ROOT3 * 208) / 0.03 / 10) * 10).toLocaleString('en-US')} amps`,
  // 3/0 AWG is 167,800 circular mils. Table 250.66: over 3/0 through 350 kcmil needs 2 AWG.
  'L2-034': () => (2 * 167_800 > 167_800 && 2 * 167_800 <= 350_000 ? '2 AWG' : 'another row'),
  'L2-036': () => smallest(CIRCULAR_MILS, 3 * 500_000 * 0.125),
  'L2-038': () => amps(nextUp((45_000 / (ROOT3 * 480)) * 1.25)),
  'L2-039': () => amps(112_500 / (ROOT3 * 208)),
  'L3-022': () => va(5 * 5500 * 0.85),
  'L3-023': () => va(10_000 + 0.5 * (150 * 180 - 10_000)),
  'L3-024': () => `${(8 * (1 + (7 + 8 - 12) * 0.05)).toFixed(1)} kilowatts`,
  'L3-025': () => va((20 / 5) * 180),
  'L3-027': () => amps(20 * 0.5),
  // Conductors in parallel may not be smaller than 1/0 AWG, which is 150 amps.
  'L3-034': () => smallest(COPPER_75, Math.max(240 / 2, 150)),
  'L3-036': () => amps(tenth(30 * 0.91 * 0.5), 1),
  'L3-037': () => amps(tenth(55 * 0.82 * 0.8), 1),
  'L3-038': () => smallest(COPPER_75, 400 / 3),
  'L3-041': () => smallest(CIRCULAR_MILS, 10_380 * (26_240 / 10_380)),
  'L4-022': () => [['1 1/4 inch', 0.598], ['1 1/2 inch', 0.814], ['2 inch', 1.342]].find(([, area]) => (area as number) >= 3 * 0.2679 + 0.0507)![0] as string,
  'L4-023': () => String(Math.floor(0.346 / 0.0211)),
  'L4-026': () => `${((100 / 100) * 4.06).toFixed(2)} inches`,
  'L4-034': () => String(Math.floor(21 / 2.25)),
  'L4-035': () => `${((boxCount(3) + 2) * 2.25).toFixed(1)} cubic inches`,
  'L4-036': () => `${6 * 3} inches`,
  'L4-037': () => `${8 * 4} inches`,
  'L5-022': () => va((20 / 2) * 150),
  'L5-032': () => amps(nextUp((5500 / 240) * 1.25)),
  'L5-033': () => amps(nextUp((4500 / 240) * 1.5)),
  'L5-034': () => amps(((4 * 2000) / 240) * 1.25, 1),
  'L5-036': () => amps(nextDown(18 * 1.75)),
  'L6-024': () => smallest(COPPER_75, 52 * 1.25),
  'L6-025': () => smallest(COPPER_75, 130 * 1.25),
  'L6-026': () => amps(27 * 1.4, 1),
  'L6-028': () => amps(nextUp(52 * 2.5)),
  'L6-029': () => amps(nextUp(14 * 3)),
  'L6-030': () => smallest(COPPER_75, 65 * 1.25 + 40 + 14),
  'L6-031': () => amps(nextDown(175 + 40 + 14)),
  'L6-033': () => amps(52 * 1.15, 1),
  'L6-036': () => amps((20 * 6.29 * 1000) / (ROOT3 * 460)),
  'L6-037': () => `${((50 / 1800) * 100).toFixed(1)}%`,
  'L6-038': () => amps((100_000 / (ROOT3 * 480)) * 1.15, 1),
  'L7-032': () => va(100 * 9600 * 0.41),
  'L7-037': () => `${(12 * 40 * 1.14).toFixed(1)} volts`,
}

const calculations = BANK.filter((q) => q.type === 'calculation')

it('every calculation has a recompute, and no extras', () =>
  expect(Object.keys(RECOMPUTE).sort()).toEqual(calculations.map((q) => q.id).sort()))

it.each(calculations.map((q) => [q.id, q] as const))('%s matches its marked answer', (id, q) =>
  expect(q.options[q.answer]).toBe(RECOMPUTE[id]!()))
