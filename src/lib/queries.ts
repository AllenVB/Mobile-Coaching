import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'

import { ApiError } from '@/lib/api'
import { useApi, useAuth } from '@/lib/auth'
import { attachmentUploadPath } from '@/lib/chat'
import { cacheLogs, cachePlan, enqueueWorkoutLog, flushPendingLogs, isNetworkError, pendingLogsOf, readCachedLogs, readCachedPlan } from '@/lib/offline'
import { newestAt, stillOutgoing, type Outgoing } from '@/lib/outbox'
import { phoneStore } from '@/lib/phoneStore'
import { appendFile } from '@/lib/photoFile'
import { suggestedDayId, todayIso } from '@/lib/workout'
import type { CardioPlan } from '@/types/cardio'
import type { Member } from '@/types/member'
import type { MemberNotification } from '@/types/memberNotification'
import type { MuscleLoad, MuscleWeeks } from '@/types/muscleLoad'
import type { ConversationSummary, Message, MessageSender, UnreadSummary } from '@/types/message'
import type { NutritionPlan } from '@/types/nutrition'
import type { SaveWorkoutLogInput, TrainingPlan, TrainingStats, WorkoutLog } from '@/types/training'

/**
 * The member's active plans; null when the coach has not assigned one yet. The training plan is kept on the phone, so
 * it stays readable without a connection (a gym basement) and workouts can still be logged.
 */
export function useTrainingPlan() {
  const request = useApi()
  const { session } = useAuth()
  const memberId = session?.role === 'member' ? session.member.id : null
  return useQuery({
    queryKey: ['member', 'training-plan'],
    queryFn: async () => {
      try {
        const plan = (await request<TrainingPlan | null>('/api/member/training-plan')) ?? null
        if (memberId) await cachePlan(phoneStore, memberId, plan)
        return plan
      } catch (error) {
        const cached = memberId && isNetworkError(error) ? await readCachedPlan(phoneStore, memberId) : null
        if (cached) return cached
        throw error
      }
    },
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
    queryFn: async () => {
      const memberId = session?.role === 'member' ? session.member.id : null
      try {
        const logs = ((await request<WorkoutLog[]>('/api/member/workout-logs')) ?? []).sort((a, b) => b.performedOn.localeCompare(a.performedOn))
        if (memberId) await cacheLogs(phoneStore, memberId, logs)
        return logs
      } catch (error) {
        // Offline: the copy from last time, so a workout can still be logged with last time's numbers beside it.
        const cached = memberId && isNetworkError(error) ? await readCachedLogs<WorkoutLog>(phoneStore, memberId) : null
        if (cached) return cached
        throw error
      }
    },
    enabled: session?.role === 'member',
  })
}

/**
 * The muscle map: how hard each muscle was worked over the last `days` days. Null while the server does not have the
 * muscle map yet (404), so the screen can say it is on its way instead of showing an error.
 */
/**
 * The muscle map over the last `days` days: the member's own, or with `memberId` a student's for the coach. Null when
 * the server has no muscle map yet (404).
 */
export function useMuscleLoad(days: number, memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  const path = memberId ? `/api/admin/members/${memberId}/muscle-load` : '/api/member/muscle-load'
  return useQuery({
    queryKey: memberId ? ['coach', 'muscle-load', memberId, days] : ['member', 'muscle-load', days],
    queryFn: async () => {
      try {
        return (await request<MuscleLoad>(`${path}?days=${days}`)) ?? null
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
    enabled: session?.role === (memberId ? 'coach' : 'member'),
  })
}

/** Effective sets per muscle for the last `weeks` weeks (member's own, or a student's); null before the server has it. */
export function useMuscleWeeks(weeks: number, memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  const path = memberId ? `/api/admin/members/${memberId}/muscle-load/weekly` : '/api/member/muscle-load/weekly'
  return useQuery({
    queryKey: memberId ? ['coach', 'muscle-weeks', memberId, weeks] : ['member', 'muscle-weeks', weeks],
    queryFn: async () => {
      try {
        return (await request<MuscleWeeks>(`${path}?weeks=${weeks}`)) ?? null
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
    enabled: session?.role === (memberId ? 'coach' : 'member'),
  })
}

/** Records per exercise (estimated 1RM, Epley) and each session's best set, from the server's training statistics. */
export function useTrainingStats() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'training-stats'],
    queryFn: async () => (await request<TrainingStats>('/api/member/training-stats')) ?? { exercises: [], weeklyVolume: [] },
    enabled: session?.role === 'member',
  })
}

/**
 * Saves a whole session; saving again for the same day and date replaces it. Without a connection the workout waits on
 * the phone (`queued: true`) and goes when the connection is back.
 */
export function useSaveWorkout() {
  const request = useApi()
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: async (input: SaveWorkoutLogInput): Promise<{ queued: boolean }> => {
      try {
        await request<WorkoutLog>('/api/member/workout-logs', { method: 'POST', body: input })
        return { queued: false }
      } catch (error) {
        if (!isNetworkError(error) || session?.role !== 'member') throw error
        await enqueueWorkoutLog(phoneStore, session.member.id, input)
        void queryClient.invalidateQueries({ queryKey: ['member', 'pending-logs'] })
        return { queued: true }
      }
    },
    onSuccess: () => {
      // The plan carries "last performed", so it is refetched with the logs.
      void queryClient.invalidateQueries({ queryKey: ['member', 'workout-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-plan'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-load'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-weeks'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'own-plans'] })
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
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-load'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-weeks'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'own-plans'] })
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
      queryClient.setQueryData<Message[]>(['thread', memberId ?? 'me'], (old) => (old ? [...old, sent] : undefined))
      void queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] })
      void queryClient.invalidateQueries({ queryKey: ['unread'] })
    },
  })
}

/**
 * The conversation's messages on their way (`outbox.ts`): written ones appear at once, a failed one waits for "tekrar
 * dene". Sends go one after another, so two quick messages arrive in the order they were written.
 */
export function useOutbox(memberId?: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  const id = memberId ?? 'me'
  const me: MessageSender = memberId ? 'COACH' : 'MEMBER'
  const outbox = useQuery<Outgoing[]>({ queryKey: ['outbox', id], queryFn: skipToken, initialData: [], staleTime: Infinity, gcTime: Infinity })
  const messages = useThread(memberId).data

  // Only an existing list is changed: an answer that comes after signing out must not put anything back.
  const patch = (change: (rows: Outgoing[]) => Outgoing[]) => queryClient.setQueryData<Outgoing[]>(['outbox', id], (rows) => (rows ? change(rows) : undefined))

  const deliver = (entry: Outgoing) => {
    const send = async () => {
      try {
        const sent = await request<Message>(threadPath(memberId), { method: 'POST', body: { body: entry.body } })
        queryClient.setQueryData<Message[]>(['thread', id], (old) => (old && !old.some((message) => message.id === sent.id) ? [...old, sent] : old))
        patch((rows) => rows.filter((row) => row.key !== entry.key))
        void queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] })
        void queryClient.invalidateQueries({ queryKey: ['unread'] })
      } catch (failure) {
        const error = failure instanceof Error ? failure.message : undefined
        patch((rows) => rows.map((row) => (row.key === entry.key ? { ...row, status: 'failed', error } : row)))
      }
    }
    // A send that hangs on a bad line holds the next ones back only for a while.
    sendQueue = sendQueue.then(() => Promise.race([send(), new Promise<void>((resolve) => setTimeout(resolve, SEND_WAIT_MS))]))
  }

  return {
    outgoing: useMemo(() => stillOutgoing(outbox.data ?? [], messages, me), [outbox.data, messages, me]),
    send: (body: string) => {
      const known = queryClient.getQueryData<Message[]>(['thread', id])
      const entry: Outgoing = { key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, body, at: new Date().toISOString(), after: newestAt(known), status: 'sending' }
      // What has arrived after all is cleared here, so the list does not grow.
      patch((rows) => [...stillOutgoing(rows, known, me), entry])
      deliver(entry)
    },
    retry: (entry: Outgoing) => {
      const again: Outgoing = { ...entry, status: 'sending', error: undefined }
      patch((rows) => rows.map((row) => (row.key === entry.key ? again : row)))
      deliver(again)
    },
    discard: (entry: Outgoing) => void patch((rows) => rows.filter((row) => row.key !== entry.key)),
  }
}

const SEND_WAIT_MS = 20_000
let sendQueue: Promise<void> = Promise.resolve()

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
      queryClient.setQueryData<Message[]>(['thread', memberId ?? 'me'], (old) => (old ? [...old, sent] : undefined))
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

/** Workouts saved without a connection, still waiting on this phone. */
export function usePendingLogs() {
  const { session } = useAuth()
  const memberId = session?.role === 'member' ? session.member.id : null
  return useQuery({
    queryKey: ['member', 'pending-logs', memberId],
    queryFn: () => pendingLogsOf(phoneStore, memberId!),
    enabled: Boolean(memberId),
  })
}

/** Sends the waiting workouts; called when the app opens, comes back to the front, or the connection returns. */
export function useFlushPendingLogs() {
  const request = useApi()
  const queryClient = useQueryClient()
  const { session } = useAuth()
  const memberId = session?.role === 'member' ? session.member.id : null
  return useCallback(async () => {
    if (!memberId) return 0
    const sent = await flushPendingLogs(phoneStore, memberId, (input) => request<WorkoutLog>('/api/member/workout-logs', { method: 'POST', body: input }))
    if (sent > 0) {
      void queryClient.invalidateQueries({ queryKey: ['member', 'workout-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-plan'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-load'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'muscle-weeks'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'training-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['member', 'own-plans'] })
    }
    void queryClient.invalidateQueries({ queryKey: ['member', 'pending-logs'] })
    return sent
  }, [memberId, request, queryClient])
}

/**
 * Today's workout for Ana Menü and Planlarım's "+": the day the website would suggest (`suggestedDayId`) and whether it
 * is already logged today. Null while there is no plan or no day.
 */
export function useTodayWorkout() {
  const training = useTrainingPlan()
  const logs = useWorkoutLogs()
  const days = [...(training.data?.days ?? [])].sort((a, b) => a.dayOrder - b.dayOrder)
  const today = todayIso()
  const dayId = suggestedDayId(days.map((day) => day.id), logs.data ?? [], today)
  const day = days.find((entry) => entry.id === dayId) ?? null
  const loggedToday = day ? (logs.data ?? []).some((log) => log.dayId === day.id && log.performedOn === today) : false
  return { plan: training.data ?? null, loading: training.isLoading, error: training.isError ? training.error : null, day, loggedToday, today, logs: logs.data ?? [] }
}
