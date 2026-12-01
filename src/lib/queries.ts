import { useQuery } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { CardioPlan } from '@/types/cardio'
import type { Member } from '@/types/member'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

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
