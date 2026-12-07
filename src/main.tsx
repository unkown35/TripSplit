import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import { AppRoutes } from './app/AppRoutes'
import './styles/index.css'

const root = document.getElementById('root')

if (!root) {
  throw new Error('TripSplit could not find the application root.')
}

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </StrictMode>,
)
