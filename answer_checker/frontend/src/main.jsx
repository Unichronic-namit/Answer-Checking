import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import NotionApp from './NotionApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <NotionApp />
  </StrictMode>,
)
