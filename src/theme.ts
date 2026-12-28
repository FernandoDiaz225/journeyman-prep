/** Every color in the app. Components use the CSS variables made from these and never their own. */
export const THEMES = {
  light: {
    bg: '#ffffff', raised: '#f2f2ee', ink: '#161616', dim: '#5a5a55', line: '#85857f',
    accent: '#ffd21f', onAccent: '#161616', hero: '#1b1b1a', onHero: '#ffffff', heroDim: '#c9c9c2',
    good: '#0c6b35', goodBg: '#e2f5e8', warn: '#ab1a1a', scrim: '#000000a0',
  },
  dark: {
    bg: '#141414', raised: '#232322', ink: '#f5f5f2', dim: '#b7b7b0', line: '#80807a',
    accent: '#ffd21f', onAccent: '#161616', hero: '#2c2c2a', onHero: '#ffffff', heroDim: '#c9c9c2',
    good: '#6fdc98', goodBg: '#12331f', warn: '#ff9c94', scrim: '#000000c0',
  },
} as const

export type ThemeName = keyof typeof THEMES
export type ThemeChoice = 'auto' | ThemeName
type Color = keyof (typeof THEMES)['light']

/** [text, background] pairs the app uses. A unit test holds each to 4.5:1. */
export const TEXT_PAIRS: [Color, Color][] = [
  ['ink', 'bg'], ['ink', 'raised'], ['dim', 'bg'], ['dim', 'raised'], ['onAccent', 'accent'],
  ['onHero', 'hero'], ['heroDim', 'hero'], ['accent', 'hero'], ['good', 'goodBg'], ['ink', 'goodBg'], ['warn', 'bg'],
]

export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement
  const host = root.dataset.theme
  const auto = host === 'light' || host === 'dark' ? host : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const name = choice === 'auto' ? auto : choice
  for (const [key, value] of Object.entries(THEMES[name])) root.style.setProperty(`--${key}`, value)
  root.style.colorScheme = name
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[name].bg)
}
