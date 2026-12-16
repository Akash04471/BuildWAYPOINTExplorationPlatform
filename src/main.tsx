import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import HiFi from './HiFi'
import './index.css'

const original = window.location.pathname === '/original' || new URLSearchParams(window.location.search).has('stops')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {original ? <App /> : <HiFi />}
  </React.StrictMode>,
)
