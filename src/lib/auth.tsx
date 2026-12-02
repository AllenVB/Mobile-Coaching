import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { ApiError } from '@/lib/api'
import { markManualSignOut } from '@/lib/biometric'
import { api } from '@/lib/client'
import { clearCachedPlan } from '@/lib/offline'
import { forgetPhoneSession } from '@/lib/phone'
import { phoneStore } from '@/lib/phoneStore'
import type { Session } from '@/lib/session'
import type { Member } from '@/types/member'
import { loadSession, saveSession } from '@/lib/sessionStore'

interface AuthState {
  /** Undefined while the stored session is still being read at start-up. */
  session: Session | null | undefined
  signIn: (session: Session) => Promise<void>
  /** `manual` for the member's own "Çıkış yap": Face ID is then not asked for by itself on the sign-in screen. */
  signOut: (manual?: boolean) => Promise<void>
  /** Keeps the stored member up to date after the server returns a changed one (profile, consent, deletion request). */
  updateMember: (member: Member) => Promise<void>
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
    await markManualSignOut(false).catch(() => undefined)
  }, [queryClient])

  const signOut = useCallback(async (manual = false) => {
    const current = session
    // While the token still works: stop this phone's notifications and reminders for the person leaving.
    if (current) await forgetPhoneSession(api, current.token, current.role).catch(() => undefined)
    if (manual) await markManualSignOut(true).catch(() => undefined)
    // The plan and past workouts should not stay readable on a shared phone; unsent workouts are kept for their owner.
    if (current?.role === 'member') await clearCachedPlan(phoneStore, current.member.id).catch(() => undefined)
    setSession(null)
    queryClient.clear()
    await saveSession(null)
    // Ends the session on the server too; a failure here changes nothing for the phone.
    if (current) {
      const path = current.role === 'member' ? '/api/member/auth/logout' : '/api/admin/auth/logout'
      api(path, { method: 'POST', token: current.token }).catch(() => undefined)
    }
  }, [session, queryClient])

  const updateMember = useCallback(async (member: Member) => {
    if (session?.role !== 'member') return
    const next: Session = { ...session, member }
    setSession(next)
    await saveSession(next)
  }, [session])

  const value = useMemo(() => ({ session, signIn, signOut, updateMember }), [session, signIn, signOut, updateMember])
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

/**
 * A request with the current token; a 401 (session ended elsewhere) signs the phone out. `keepSessionOn401` is for the
 * few endpoints that answer 401 for a wrong field rather than an ended session (the coach's "current password").
 */
export function useApi() {
  const { session, signOut } = useAuth()
  return useCallback(
    async <T,>(path: string, options: Parameters<typeof api>[1] & { keepSessionOn401?: boolean } = {}) => {
      const { keepSessionOn401 = false, ...rest } = options
      try {
        return await api<T>(path, { ...rest, token: session?.token })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && !keepSessionOn401) void signOut()
        throw error
      }
    },
    [session, signOut],
  )
}
