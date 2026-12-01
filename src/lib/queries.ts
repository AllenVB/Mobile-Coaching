import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { CardioPlan } from '@/types/cardio'
import type { Member } from '@/types/member'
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
