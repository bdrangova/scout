import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { TooltipProvider } from './components/ui/tooltip'
import { ThemeProvider } from './theme/ThemeProvider'
import { ScoutPalette } from './components/brand/ScoutPalette'
import { fontsReady } from './lib/fonts'
import { enableMotionOnFirstInput } from './lib/motion'
import './index.css'

enableMotionOnFirstInput()

const container = document.getElementById('root')
if (!container) throw new Error('index.html has no #root element')

// The first render waits for the (preloaded) fonts, for 250ms at most, so no text is set in the fallback and swapped later.
void fontsReady().then(() => {
  createRoot(container).render(
    <StrictMode>
      <ThemeProvider>
        <ScoutPalette />
        <TooltipProvider delay={150}>
          <App />
        </TooltipProvider>
      </ThemeProvider>
    </StrictMode>,
  )
})
