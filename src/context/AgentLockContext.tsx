import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type AgentLockMode = 'resume' | 'apply' | 'idle'

type AgentLockValue = {
  mode: AgentLockMode
  setAgentLock: (mode: AgentLockMode) => void
}

const AgentLockContext = createContext<AgentLockValue | null>(null)

export function AgentLockProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AgentLockMode>('idle')

  const setAgentLock = useCallback((next: AgentLockMode) => {
    setMode(next)
  }, [])

  const value = useMemo(
    () => ({
      mode,
      setAgentLock,
    }),
    [mode, setAgentLock],
  )

  return (
    <AgentLockContext.Provider value={value}>{children}</AgentLockContext.Provider>
  )
}

export function useAgentLock(): AgentLockValue {
  const v = useContext(AgentLockContext)
  if (!v) {
    throw new Error('useAgentLock must be used inside AgentLockProvider')
  }
  return v
}
