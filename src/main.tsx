import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App.tsx'
import { PwaUpdater } from './app/PwaUpdater.tsx'
import { createBackend } from './data/create-backend.ts'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App backend={createBackend()} />
    <PwaUpdater />
  </StrictMode>,
)
