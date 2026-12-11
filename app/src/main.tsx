import { createRoot } from 'react-dom/client'
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/500.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import './styles.css'
import App from './App'
import { applyTheme, getTheme } from './lib/theme'
import { ensureSeed } from './db/seed'

applyTheme(getTheme())
ensureSeed().then(() => createRoot(document.getElementById('root')!).render(<App />))
