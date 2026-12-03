import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { MessageTemplate } from '@/types/message'
import type { WorkoutLog } from '@/types/training'

/**
 * The coach's communication tools, with the website's endpoints (s2000Coaching → frontend/src/api/messagesApi.ts,
 * scheduledMessagesApi.ts, welcomeMessageApi.ts, trainingApi.ts): a reaction on a workout, announcements to many,
 * scheduled messages, saved replies and the welcome message.
 */

export interface ScheduledMessage {
  id: string
  memberId: string
  memberName: string
  body: string
  sendAt: string
}

function useCoachEnabled() {
  const { session } = useAuth()
  return session?.role === 'coach'
}

/** 👍 🔥 💪 👏 🎯 and a short comment under a workout; the member is told only when something changed. */
export function useReactToWorkout(memberId: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reaction, comment }: { id: string; reaction: string | null; comment: string | null }) =>
      request<WorkoutLog>(`/api/admin/workout-logs/${id}/reaction`, { method: 'PUT', body: { reaction, comment } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'member', memberId, 'workout-logs'] }),
  })
}

export function useMessageTemplates() {
  const request = useApi()
  return useQuery({
    queryKey: ['coach', 'message-templates'],
    queryFn: async () => (await request<MessageTemplate[]>('/api/admin/message-templates')) ?? [],
    enabled: useCoachEnabled(),
  })
}

export function useSaveMessageTemplate() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { title: string; body: string }) => request<MessageTemplate>('/api/admin/message-templates', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'message-templates'] }),
  })
}

export function useDeleteMessageTemplate() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/message-templates/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'message-templates'] }),
  })
}

/** Waiting messages, soonest first: one student's, or everyone's. */
export function useScheduledMessages(memberId?: string) {
  const request = useApi()
  return useQuery({
    queryKey: ['coach', 'scheduled', memberId ?? 'all'],
    queryFn: async () => (await request<ScheduledMessage[]>(`/api/admin/messages/scheduled${memberId ? `?memberId=${memberId}` : ''}`)) ?? [],
    enabled: useCoachEnabled(),
  })
}

export function useScheduleMessage() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { memberIds: string[]; body: string; sendAt: string }) => request<ScheduledMessage[]>('/api/admin/messages/scheduled', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'scheduled'] }),
  })
}

export function useCancelScheduled() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/messages/scheduled/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'scheduled'] }),
  })
}

/** The same message to many students now; each gets it in their own thread. */
export function useBroadcast() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { body: string; memberIds: string[] }) => request<{ sent: number }>('/api/admin/messages/broadcast', { method: 'POST', body: input }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] }), queryClient.invalidateQueries({ queryKey: ['thread'] })]),
  })
}

/** What a new student finds in their messages on the first day. */
export function useWelcomeMessage() {
  const request = useApi()
  return useQuery({
    queryKey: ['coach', 'welcome'],
    queryFn: () => request<{ text: string }>('/api/admin/messages/welcome'),
    enabled: useCoachEnabled(),
  })
}

export function useSaveWelcomeMessage() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (text: string) => request<{ text: string }>('/api/admin/messages/welcome', { method: 'PUT', body: { text } }),
    onSuccess: (saved) => queryClient.setQueryData(['coach', 'welcome'], saved),
  })
}
