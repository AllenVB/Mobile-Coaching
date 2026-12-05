import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { Exercise, TrainingPlan, UpsertPlanExerciseInput } from '@/types/training'

/**
 * The member's own programmes and the catalogue they are written from (s2000Coaching `MemberOwnPlanController`). Every
 * change answers with the whole programme; the list is read again so "last time" stays right.
 */

const OWN_PLANS = ['member', 'own-plans'] as const

export function useOwnPlans() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: OWN_PLANS,
    queryFn: async () => (await request<TrainingPlan[]>('/api/member/own-training-plans')) ?? [],
    enabled: session?.role === 'member',
  })
}

/** The coach's exercise catalogue, to pick from. */
export function useCatalogue() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'exercises'],
    queryFn: async () => (await request<Exercise[]>('/api/member/exercises')) ?? [],
    enabled: session?.role === 'member',
    staleTime: 5 * 60_000,
  })
}

function useOwnChange<TInput, TResult>(send: (input: TInput) => Promise<TResult>, alsoLogs = false) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: OWN_PLANS })
      // Deleting a day or a programme takes its logged workouts with it.
      if (alsoLogs) {
        for (const key of ['workout-logs', 'training-stats', 'muscle-load', 'muscle-weeks']) void queryClient.invalidateQueries({ queryKey: ['member', key] })
      }
    },
  })
}

export function useCreateOwnPlan() {
  const request = useApi()
  return useOwnChange((name: string) => request<TrainingPlan>('/api/member/own-training-plans', { method: 'POST', body: { name } }))
}

export function useOwnPlanEdits(planId: string) {
  const request = useApi()
  const send = <T,>(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => request<T>(path, { method, body })
  return {
    rename: useOwnChange((name: string) => send<TrainingPlan>(`/api/member/own-training-plans/${planId}`, 'PUT', { name })),
    remove: useOwnChange(() => send<void>(`/api/member/own-training-plans/${planId}`, 'DELETE'), true),
    addDay: useOwnChange((name: string) => send<TrainingPlan>(`/api/member/own-training-plans/${planId}/days`, 'POST', { name })),
    renameDay: useOwnChange(({ dayId, name }: { dayId: string; name: string }) => send<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}`, 'PUT', { name })),
    deleteDay: useOwnChange((dayId: string) => send<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}`, 'DELETE'), true),
    addExercise: useOwnChange(({ dayId, input }: { dayId: string; input: UpsertPlanExerciseInput }) =>
      send<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}/exercises`, 'POST', input),
    ),
    updateExercise: useOwnChange(({ id, input }: { id: string; input: UpsertPlanExerciseInput }) =>
      send<TrainingPlan>(`/api/member/own-training-plan-exercises/${id}`, 'PUT', input),
    ),
    deleteExercise: useOwnChange((id: string) => send<TrainingPlan>(`/api/member/own-training-plan-exercises/${id}`, 'DELETE'), true),
  }
}

/** A student's own programmes, read only, for the coach. */
export function useStudentOwnPlans(memberId: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'member', memberId, 'own-training-plans'],
    queryFn: async () => (await request<TrainingPlan[]>(`/api/admin/members/${memberId}/own-training-plans`)) ?? [],
    enabled: session?.role === 'coach',
  })
}
