import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { T } from '../src/strings'
import { TEXT_PAIRS, THEMES } from '../src/theme'

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe.each(Object.entries(THEMES))('%s theme', (_, colors) => {
  it.each(TEXT_PAIRS)('%s on %s is at least 4.5:1', (text, bg) => expect(contrast(colors[text], colors[bg])).toBeGreaterThanOrEqual(4.5))
})

const code = ['src', 'src/screens'].flatMap((dir) =>
  readdirSync(dir).filter((f) => f.endsWith('.tsx')).map((f) => readFileSync(`${dir}/${f}`, 'utf8'))).join('\n')

it('uses every interface text', () => expect(Object.keys(T).filter((key) => !new RegExp(`T\\.${key}\\b`).test(code))).toEqual([]))
it('has no colors typed into the stylesheet, apart from the backdrop fallback', () =>
  expect(readFileSync('src/styles.css', 'utf8').match(/#[0-9a-f]{3,8}\b/gi)).toEqual(['#000000a0']))
