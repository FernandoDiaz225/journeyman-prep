import { expect, it } from 'vitest'
import { EXAM_BLOCKS, examBlocks, examQuestionsPerLevel } from '../src/exam'

it('splits 80 questions by exam share', () => expect(examQuestionsPerLevel()).toEqual([5, 9, 18, 21, 13, 5, 9]))
it('splits the final into twelve 20-minute blocks', () => {
  expect(EXAM_BLOCKS).toBe(12)
  expect(examBlocks()).toEqual([7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6])
})
