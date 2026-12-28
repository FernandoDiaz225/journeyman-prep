import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { BANK } from './bank'
import { keepStorage, load } from './db'
import './styles.css'

const initial = await load(new Set(BANK.map((q) => q.id)))
keepStorage()
createRoot(document.getElementById('root')!).render(<StrictMode><App initial={initial} /></StrictMode>)
