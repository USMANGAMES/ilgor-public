import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppLocaleProvider } from './context/AppLocale'

import './index.css'

if (window.ipcRenderer) {
  window.ipcRenderer.on('main-process-message', (_event, ...args) => {
    console.log('[main]', ...args)
  })
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppLocaleProvider>
      <App />
    </AppLocaleProvider>
  </React.StrictMode>,
)

postMessage({ payload: 'removeLoading' }, '*')
