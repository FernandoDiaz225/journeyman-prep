import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { BANK } from './bank'
import { keepStorage, load, loadSync } from './db'
import './styles.css'

const [initial, savedSync] = await Promise.all([load(new Set(BANK.map((q) => q.id))), loadSync()])
keepStorage()
createRoot(document.getElementById('root')!).render(<StrictMode><App initial={initial} savedSync={savedSync} /></StrictMode>)
