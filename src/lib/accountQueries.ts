import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { setStepsEnabled } from '@/lib/stepsSync'
import type { Member, UpdateMyProfileBody } from '@/types/member'
import type { Story } from '@/types/story'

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

/**
 * Takes the health-data consent back (KVKK articles 6 and 11). The server clears the height and weight, closes the
 * health sections and tells the coach to delete the records kept so far. Steps are health data too, so the phone stops
 * reading them; the member can turn that on again after a new consent.
 */
export function useWithdrawHealthConsent() {
  const request = useApi()
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: () => request<Member>('/api/member/consent/health-data', { method: 'DELETE' }),
    onSuccess: async (member) => {
      await updateMember(member)
      await setStepsEnabled(false)
    },
  })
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

/** Success stories the coach proposed to the member; empty until there is one (website: storyApi). */
export function useMyStories() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'stories'],
    queryFn: async () => (await request<Story[]>('/api/member/success-stories')) ?? [],
    enabled: session?.role === 'member',
  })
}

/** The member's answer to a story. Consent has to carry an explicit `agreed: true`; the server refuses it otherwise. */
export function useStoryDecision() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'consent' | 'decline' | 'revoke' }) =>
      request<Story>(`/api/member/success-stories/${id}/${decision}`, { method: 'POST', ...(decision === 'consent' ? { body: { agreed: true } } : {}) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['member', 'stories'] }),
  })
}
