import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { ApiError } from '@/lib/api'
import { api } from '@/lib/client'
import type { Session } from '@/lib/session'
import { loadSession, saveSession } from '@/lib/sessionStore'

interface AuthState {
  /** Undefined while the stored session is still being read at start-up. */
  session: Session | null | undefined
  signIn: (session: Session) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const queryClient = useQueryClient()

  useEffect(() => {
    loadSession()
      .then(setSession)
      .catch(() => setSession(null))
  }, [])

  const signIn = useCallback(async (next: Session) => {
    queryClient.clear()
    await saveSession(next)
    setSession(next)
  }, [queryClient])

  const signOut = useCallback(async () => {
    const current = session
    setSession(null)
    queryClient.clear()
    await saveSession(null)
    // Ends the session on the server too; a failure here changes nothing for the phone.
    if (current) {
      const path = current.role === 'member' ? '/api/member/auth/logout' : '/api/admin/auth/logout'
      api(path, { method: 'POST', token: current.token }).catch(() => undefined)
    }
  }, [session, queryClient])

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth needs an AuthProvider')
  return value
}

/** The signed-in member's session; only used under the member area, which redirects everyone else. */
export function useMemberSession() {
  const { session } = useAuth()
  return session?.role === 'member' ? session : null
}

export function useCoachSession() {
  const { session } = useAuth()
  return session?.role === 'coach' ? session : null
}

/** A request with the current token; a 401 (session ended elsewhere) signs the phone out. */
export function useApi() {
  const { session, signOut } = useAuth()
  return useCallback(
    async <T,>(path: string, options: Parameters<typeof api>[1] = {}) => {
      try {
        return await api<T>(path, { ...options, token: session?.token })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) void signOut()
        throw error
      }
    },
    [session, signOut],
  )
}
