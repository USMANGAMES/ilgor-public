import { ipcRenderer, contextBridge } from 'electron'

contextBridge.exposeInMainWorld('jobbot', {
  getVersion: () => ipcRenderer.invoke('jobbot:get-version') as Promise<string>,
  getAuthToken: () =>
    ipcRenderer.invoke('jobbot:get-auth-token') as Promise<string | null>,
  getAuthLogin: () =>
    ipcRenderer.invoke('jobbot:get-auth-login') as Promise<string | null>,
  setAuth: (payload: { token: string; login?: string }) =>
    ipcRenderer.invoke('jobbot:set-auth', payload) as Promise<boolean>,
  clearAuth: () => ipcRenderer.invoke('jobbot:clear-auth') as Promise<boolean>,
  getProfile: () => ipcRenderer.invoke('jobbot:get-profile') as Promise<string>,
  saveProfile: (json: string) =>
    ipcRenderer.invoke('jobbot:save-profile', json) as Promise<boolean>,
  parseProfileText: (rawText: string) =>
    ipcRenderer.invoke('jobbot:parse-profile-text', rawText),
  getSites: () => ipcRenderer.invoke('jobbot:get-sites'),
  setSiteStatus: (id: string, status: string, note?: string | null) =>
    ipcRenderer.invoke('jobbot:set-site-status', id, status, note),
  hhBrowserLogin: () =>
    ipcRenderer.invoke('jobbot:hh-browser-login') as Promise<{
      ok: boolean
      error?: string
      message?: string
    }>,
  hhSearchJobs: (payload: { query: string; maxResults?: number }) =>
    ipcRenderer.invoke('jobbot:hh-search-jobs', payload) as Promise<{
      ok: boolean
      jobs: { title: string; company: string; url: string; snippet: string }[]
      error?: string
    }>,
  hhApplyJobs: (payload: {
    jobs: { url: string; title: string; snippet: string }[]
  }) =>
    ipcRenderer.invoke('jobbot:hh-apply-jobs', payload) as Promise<{
      ok: boolean
      results: { url: string; title: string; ok: boolean; error?: string }[]
      error?: string
    }>,
  hhOpenResumeEditor: () =>
    ipcRenderer.invoke('jobbot:hh-open-resume-editor') as Promise<{
      ok: boolean
      error?: string
    }>,
  hhAutofillResume: () =>
    ipcRenderer.invoke('jobbot:hh-autofill-resume') as Promise<{
      ok: boolean
      filled: string[]
      error?: string
    }>,
  hhResumeMorningReview: (opts?: { sendTelegram?: boolean }) =>
    ipcRenderer.invoke('jobbot:hh-resume-morning-review', opts ?? {}) as Promise<{
      ok: boolean
      review?: {
        hhEditorStepsRu: string[]
        syncJobBotProfileUz: string[]
        suggestedResumeTitleRu: string
        morningBriefingUz: string
        telegramSummary: string
      }
      error?: string
    }>,
  hhSessionStatus: () =>
    ipcRenderer.invoke('jobbot:hh-session-status') as Promise<{
      connected: boolean
      note: string
      pageUrl?: string
    }>,
  desktopAgentStart: (payload: { goal: string; maxSteps?: number }) =>
    ipcRenderer.invoke('jobbot:desktop-agent-start', payload) as Promise<{
      ok: boolean
      error?: string
    }>,
  desktopAgentStop: () =>
    ipcRenderer.invoke('jobbot:desktop-agent-stop') as Promise<{
      ok: boolean
    }>,
  desktopAgentStatus: () =>
    ipcRenderer.invoke('jobbot:desktop-agent-status') as Promise<{
      running: boolean
      goal: string
      stepIndex: number
      maxSteps: number
      lastMessage: string
      stopRequested: boolean
    }>,
  getTelegramBotLink: () =>
    ipcRenderer.invoke('jobbot:get-telegram-bot-link') as Promise<string>,
  openExternal: (url: string) =>
    ipcRenderer.invoke('jobbot:open-external', url) as Promise<boolean>,
})

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args
    return ipcRenderer.on(channel, (event, ...args) => listener(event, ...args))
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, ...omit] = args
    return ipcRenderer.off(channel, ...omit)
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args
    return ipcRenderer.send(channel, ...omit)
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args
    return ipcRenderer.invoke(channel, ...omit)
  },

  // You can expose other APTs you need here.
  // ...
})

// --------- Preload scripts loading ---------
function domReady(condition: DocumentReadyState[] = ['complete', 'interactive']) {
  return new Promise(resolve => {
    if (condition.includes(document.readyState)) {
      resolve(true)
    } else {
      document.addEventListener('readystatechange', () => {
        if (condition.includes(document.readyState)) {
          resolve(true)
        }
      })
    }
  })
}

const safeDOM = {
  append(parent: HTMLElement, child: HTMLElement) {
    if (!Array.from(parent.children).find(e => e === child)) {
      return parent.appendChild(child)
    }
  },
  remove(parent: HTMLElement, child: HTMLElement) {
    if (Array.from(parent.children).find(e => e === child)) {
      return parent.removeChild(child)
    }
  },
}

/**
 * https://tobiasahlin.com/spinkit
 * https://connoratherton.com/loaders
 * https://projects.lukehaas.me/css-loaders
 * https://matejkustec.github.io/SpinThatShit
 */
function useLoading() {
  const className = `loaders-css__square-spin`
  const styleContent = `
@keyframes square-spin {
  25% { transform: perspective(100px) rotateX(180deg) rotateY(0); }
  50% { transform: perspective(100px) rotateX(180deg) rotateY(180deg); }
  75% { transform: perspective(100px) rotateX(0) rotateY(180deg); }
  100% { transform: perspective(100px) rotateX(0) rotateY(0); }
}
.${className} > div {
  animation-fill-mode: both;
  width: 50px;
  height: 50px;
  background: #22d3ee;
  animation: square-spin 3s 0s cubic-bezier(0.09, 0.57, 0.49, 0.9) infinite;
}
.app-loading-wrap {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #030712;
  z-index: 9;
}
    `
  const oStyle = document.createElement('style')
  const oDiv = document.createElement('div')

  oStyle.id = 'app-loading-style'
  oStyle.innerHTML = styleContent
  oDiv.className = 'app-loading-wrap'
  oDiv.innerHTML = `<div class="${className}"><div></div></div>`

  return {
    appendLoading() {
      safeDOM.append(document.head, oStyle)
      safeDOM.append(document.body, oDiv)
    },
    removeLoading() {
      safeDOM.remove(document.head, oStyle)
      safeDOM.remove(document.body, oDiv)
    },
  }
}

// ----------------------------------------------------------------------

const { appendLoading, removeLoading } = useLoading()
domReady().then(appendLoading)

window.onmessage = (ev) => {
  ev.data.payload === 'removeLoading' && removeLoading()
}

setTimeout(removeLoading, 4999)
