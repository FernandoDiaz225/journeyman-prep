// Puts a "Journeyman Prep checks" message into the question files.
// Save the message as checks.txt, then run: npm run checks -- checks.txt
import { readFileSync, writeFileSync } from 'node:fs'
import { parseBank } from '../src/bank/schema.ts'
import { applyChecks } from '../src/checks.ts'

const path = process.argv[2]
if (!path) { console.error('Run it like this: npm run checks -- checks.txt'); process.exit(1) }
const file = (n) => new URL(`../src/questions/level-${n}.json`, import.meta.url)
const levels = [1, 2, 3, 4, 5, 6, 7]
const bank = parseBank(levels.map((n) => JSON.parse(readFileSync(file(n), 'utf8'))))
const { questions, approved, off, skipped } = applyChecks(bank, readFileSync(path, 'utf8'))
const files = levels.map((n) => questions.filter((q) => q.level === n))
parseBank(files)
files.forEach((f, i) => {
  const text = `${JSON.stringify(f, null, 2)}\n`
  if (text !== readFileSync(file(i + 1), 'utf8')) writeFileSync(file(i + 1), text)
})
console.log(`${approved.length} approved. ${questions.filter((q) => q.status === 'verified').length} of ${questions.length} are verified now.`)
for (const x of off) console.log(`Fix ${x.id} (${x.by || 'no name'}): ${x.note || 'no note'}`)
for (const x of skipped) console.log(`Skipped ${x.id}: ${x.why}`)
