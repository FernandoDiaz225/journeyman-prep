import { expect, it } from 'vitest'
import { BANK } from '../src/bank'

/** Each calculation is worked out again here from the numbers in its question. */
const RECOMPUTE: Record<string, () => string> = {
  'L1-002': () => `${120 / (1 / (1 / 12 + 1 / 12) + 6)} amps`,
  'L1-003': () => `${Math.round(36_000 / (Math.sqrt(3) * 208))} amps`,
  'L1-006': () => `${9.5 / 0.25} feet`,
}

const calculations = BANK.filter((q) => q.type === 'calculation')

it('every calculation has a recompute, and no extras', () =>
  expect(Object.keys(RECOMPUTE).sort()).toEqual(calculations.map((q) => q.id).sort()))

it.each(calculations.map((q) => [q.id, q] as const))('%s matches its marked answer', (id, q) =>
  expect(q.options[q.answer]).toBe(RECOMPUTE[id]!()))
