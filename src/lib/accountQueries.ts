import { useMutation, useQuery } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { Member, UpdateMyProfileBody } from '@/types/member'
import type { Membership } from '@/types/membership'

/**
 * The member's own account, as the website's profile page uses it (s2000Coaching → frontend/src/api/memberAuthApi.ts).
 * Every answer that carries the member also refreshes the copy kept with the session, so the rest of the app (greeting,
 * consent checks) sees the change at once.
 */
export function useMe() {
  const request = useApi()
  const { session, updateMember } = useAuth()
  return useQuery({
    queryKey: ['member', 'me'],
    queryFn: async () => {
      const member = await request<Member>('/api/member/me')
      await updateMember(member)
      return member
    },
    enabled: session?.role === 'member',
  })
}

/** A request whose answer is the changed member. */
function useMemberChange<TInput>(send: (input: TInput) => Promise<Member>) {
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: send,
    onSuccess: (member) => updateMember(member),
  })
}

export function useUpdateProfile() {
  const request = useApi()
  return useMemberChange((body: UpdateMyProfileBody) => request<Member>('/api/member/me', { method: 'PATCH', body }))
}

/** E-mail reminders (renewal, weekly check-in, measurement day). */
export function useSetReminders() {
  const request = useApi()
  return useMemberChange((enabled: boolean) => request<Member>('/api/member/reminders', { method: 'PUT', body: { enabled } }))
}

/** KVKK explicit consent for health data; asking again keeps the first date. */
export function useGrantHealthConsent() {
  const request = useApi()
  return useMemberChange(() => request<Member>('/api/member/consent/health-data', { method: 'POST' }))
}

/** true sends the deletion request to the coach, false takes it back. */
export function useDeletionRequest() {
  const request = useApi()
  return useMemberChange((wanted: boolean) => request<Member>('/api/member/deletion-request', { method: wanted ? 'POST' : 'DELETE' }))
}

export function useChangeMemberPassword() {
  const request = useApi()
  const { session, updateMember } = useAuth()
  return useMutation({
    mutationFn: (body: { currentPassword?: string; newPassword: string }) => request<void>('/api/member/password', { method: 'PUT', body }),
    // A member who signed in with codes has a password from now on.
    onSuccess: () => (session?.role === 'member' && !session.member.hasPassword ? updateMember({ ...session.member, hasPassword: true }) : undefined),
  })
}

/**
 * The coach's password; the server ends every session of the account, so the phone signs out afterwards. A wrong current
 * password comes back as 401, which here means "try again", not "signed out".
 */
export function useChangeCoachPassword() {
  const request = useApi()
  const { signOut } = useAuth()
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) => request<void>('/api/admin/auth/password', { method: 'POST', body, keepSessionOn401: true }),
    onSuccess: () => signOut(),
  })
}

/** The member's packages, newest first; empty until the coach (or a purchase on the website) adds one. */
export function useMemberships() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'memberships'],
    queryFn: async () => (await request<Membership[]>('/api/member/memberships')) ?? [],
    enabled: session?.role === 'member',
  })
}
