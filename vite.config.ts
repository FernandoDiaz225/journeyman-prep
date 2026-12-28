import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { parseBank } from './src/bank/schema.ts'

/** Stops the build if any question file breaks the format. */
function validateQuestionBank(): Plugin {
  return {
    name: 'validate-question-bank',
    buildStart() {
      const files = [1, 2, 3, 4, 5, 6, 7].map((n) => {
        const path = `src/questions/level-${n}.json`
        this.addWatchFile(path)
        return JSON.parse(readFileSync(path, 'utf8')) as unknown
      })
      const bank = parseBank(files)
      const verified = bank.filter((q) => q.status === 'verified').length
      console.log(`Question bank OK: ${bank.length} questions, ${verified} verified`)
    },
  }
}

export default defineConfig(({ mode }) => ({
  // "preview" mode packs the app into one HTML file for quick phone checks.
  plugins: [react(), validateQuestionBank(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
}))
