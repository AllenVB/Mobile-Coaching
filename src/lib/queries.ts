import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { attachmentUploadPath } from '@/lib/chat'
import { appendFile } from '@/lib/photoFile'
import type { CardioPlan } from '@/types/cardio'
import type { Member } from '@/types/member'
import type { MemberNotification } from '@/types/memberNotification'
import type { ConversationSummary, Message, UnreadSummary } from '@/types/message'
import type { NutritionPlan } from '@/types/nutrition'
import type { SaveWorkoutLogInput, TrainingPlan, WorkoutLog } from '@/types/training'

/** The member's active plans; null when the coach has not assigned one yet. */
export function useTrainingPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'training-plan'],
    queryFn: async () => (await request<TrainingPlan | null>('/api/member/training-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

export function useNutritionPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'nutrition-plan'],
    queryFn: async () => (await request<NutritionPlan | null>('/api/member/nutrition-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

export function useCardioPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'cardio-plan'],
    queryFn: async () => (await request<CardioPlan | null>('/api/member/cardio-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

/** The coach's students, newest first as the server sends them. */
export function useStudents() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'members'],
    queryFn: () => request<Member[]>('/api/admin/members'),
    enabled: session?.role === 'coach',
  })
}

/** The member's recorded workouts, newest first. */
export function useWorkoutLogs() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'workout-logs'],
    queryFn: async () =>
      ((await request<WorkoutLog[]>('/api/member/workout-logs')) ?? []).sort((a, b) => b.performedOn.localeCompare(a.performedOn)),
    enabled: session?.role === 'member',
  })
}

/** Saves a whole session; saving again for the same day and date replaces it. */
export function useSaveWorkout() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SaveWorkoutLogInput) => request<WorkoutLog>('/api/member/workout-logs', { method: 'POST', body: input }),
    onSuccess: () => {
      // The plan carries "last performed", so it is refetched with the logs.
      void queryClient.invalidateQueries({ queryKey: ['member', 'workout-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-plan'] })
    },
  })
}

export function useDeleteWorkout() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (workoutLogId: string) => request<void>(`/api/member/workout-logs/${workoutLogId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['member', 'workout-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-plan'] })
    },
  })
}

/** Where a thread lives: the member's own, or one member's thread for the coach. */
export function threadPath(memberId?: string): string {
  return memberId ? `/api/admin/members/${memberId}/messages` : '/api/member/messages'
}

/** The thread, checked every 15 seconds while open. Fetching it marks the other side's messages read. */
export function useThread(memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['thread', memberId ?? 'me'],
    queryFn: async () => (await request<Message[]>(threadPath(memberId))) ?? [],
    enabled: memberId ? session?.role === 'coach' : session?.role === 'member',
    refetchInterval: 15_000,
  })
}

export function useSendMessage(memberId?: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => request<Message>(threadPath(memberId), { method: 'POST', body: { body } }),
    onSuccess: (sent) => {
      queryClient.setQueryData<Message[]>(['thread', memberId ?? 'me'], (old) => [...(old ?? []), sent])
      void queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] })
      void queryClient.invalidateQueries({ queryKey: ['unread'] })
    },
  })
}

/** Unread messages for the tab badge: the member's from the coach, or the coach's from everyone. */
export function useUnread() {
  const request = useApi()
  const { session } = useAuth()
  const path = session?.role === 'coach' ? '/api/admin/messages/unread' : '/api/member/messages/unread'
  return useQuery({
    queryKey: ['unread', session?.role ?? 'none'],
    queryFn: () => request<UnreadSummary>(path),
    enabled: Boolean(session),
    refetchInterval: 60_000,
  })
}

/** The coach's inbox: every member, threads waiting for a reply first. */
export function useConversations() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'threads'],
    queryFn: async () => (await request<ConversationSummary[]>('/api/admin/messages/threads')) ?? [],
    enabled: session?.role === 'coach',
    refetchInterval: 30_000,
  })
}

/**
 * A photo or a voice note into the thread (s2000Coaching → frontend/src/api/messageAttachmentsApi.ts). The server keeps
 * photos as JPEG without their metadata; voice notes may be up to 90 seconds. Members need the health-data consent.
 */
export function useSendAttachment(memberId?: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { kind: 'IMAGE' | 'AUDIO'; uri: string; name: string; type: string; durationSeconds?: number }) => {
      const form = new FormData()
      await appendFile(form, 'file', { uri: input.uri, name: input.name, type: input.type })
      form.append('kind', input.kind)
      if (input.durationSeconds !== undefined) form.append('durationSeconds', String(Math.max(1, Math.round(input.durationSeconds))))
      return request<Message>(attachmentUploadPath(memberId), { method: 'POST', body: form })
    },
    onSuccess: (sent) => {
      queryClient.setQueryData<Message[]>(['thread', memberId ?? 'me'], (old) => [...(old ?? []), sent])
      void queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] })
    },
  })
}

/** The member's notification channel (s2000Coaching → frontend/src/api/memberNotificationApi.ts). */
export function useNotifications() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'notifications'],
    queryFn: async () => (await request<MemberNotification[]>('/api/member/notifications')) ?? [],
    enabled: session?.role === 'member',
  })
}

/** The bell's number; reading it marks nothing. */
export function useNotificationUnread() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'notifications', 'unread'],
    queryFn: () => request<UnreadSummary>('/api/member/notifications/unread'),
    enabled: session?.role === 'member',
    refetchInterval: 60_000,
  })
}

/** `all` marks everything read; an id deletes that one; `clear` deletes them all. */
export function useNotificationChange() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: { kind: 'read' } | { kind: 'delete'; id: string } | { kind: 'clear' }) =>
      change.kind === 'read'
        ? request<unknown>('/api/member/notifications/read', { method: 'POST' })
        : request<void>(change.kind === 'delete' ? `/api/member/notifications/${change.id}` : '/api/member/notifications', { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['member', 'notifications'] }),
  })
}
