import { z } from 'zod'
import { LEVELS } from './levels.ts'

const text = z.string().trim().min(1)
const isoDate = z.iso.date()

export const questionSchema = z
  .strictObject({
    id: z.string().regex(/^L[1-7]-\d{3}$/, 'Use an id like L1-001'),
    level: z.int().min(1).max(7),
    concept: text,
    type: z.enum(['lookup', 'calculation', 'theory']),
    question: text,
    options: z.array(text).length(4),
    /** Position of the right option, 0 to 3. The app shuffles options on screen. */
    answer: z.int().min(0).max(3),
    hint: text,
    explanation: text,
    /** Worked steps. Required for calculations. */
    steps: z.array(text).optional(),
    /** "110.26(A)(1)", "Table 310.15(B)(16)", or "Theory: ..." where no section applies. */
    necSection: z
      .string()
      .regex(/^(Theory: .+|(Table |Article |Annex )?[0-9A-Z][0-9A-Za-z.()]*.*)$/, 'Not a section, table or "Theory: ..."'),
    difficulty: z.int().min(1).max(3),
    status: z.enum(['draft', 'verified']),
    verifiedBy: text.nullable(),
    verifiedDate: isoDate.nullable(),
    /** What the person checking this question should look at most closely. */
    reviewNote: text.optional(),
  })
  .superRefine((q, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
    const level = LEVELS.find((l) => l.number === q.level)
    if (level && !Object.hasOwn(level.concepts, q.concept)) fail('concept', `"${q.concept}" is not a Level ${q.level} concept`)
    if (!q.id.startsWith(`L${q.level}-`)) fail('id', 'The id must match the level')
    if (new Set(q.options.map((o) => o.toLowerCase())).size !== 4) fail('options', 'Options must all be different')
    if (q.type === 'calculation' && !q.steps?.length) fail('steps', 'Calculations need worked steps')
    const signed = q.verifiedBy !== null && q.verifiedDate !== null
    if (q.status === 'verified' && !signed) fail('verifiedBy', 'Verified questions need a name and a date')
    if (q.status === 'draft' && (q.verifiedBy !== null || q.verifiedDate !== null)) fail('status', 'Drafts cannot carry a name or date')
  })

export type Question = z.infer<typeof questionSchema>

/** Takes the seven level files in order and returns every question, or throws. */
export function parseBank(files: unknown[]): Question[] {
  const ids = new Set<string>()
  return files.flatMap((file, i) => {
    const result = z.array(questionSchema).safeParse(file)
    if (!result.success) throw new Error(`level-${i + 1}.json is not valid:\n${z.prettifyError(result.error)}`)
    for (const q of result.data) {
      if (q.level !== i + 1) throw new Error(`${q.id} is in level-${i + 1}.json but says level ${q.level}`)
      if (ids.has(q.id)) throw new Error(`${q.id} is used twice`)
      ids.add(q.id)
    }
    return result.data
  })
}
