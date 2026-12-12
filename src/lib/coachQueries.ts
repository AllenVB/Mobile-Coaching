import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { AdminDashboard, Attention, CoachNote, UpdateMemberInput } from '@/types/admin'
import type { CardioPlan } from '@/types/cardio'
import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { MealPhoto } from '@/types/mealPhoto'
import type { Measurement } from '@/types/measurement'
import type { Member, ProgressPhoto } from '@/types/member'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan, WorkoutLog } from '@/types/training'
import type { WeeklyReport } from '@/types/weeklyReport'

/**
 * The coach's panel and a student's file, from the same endpoints as the website's /yonetim
 * (s2000Coaching → frontend/src/api/adminMembersApi.ts and the per-tab APIs).
 */

function useCoachQuery<T>(key: unknown[], path: string, enabled = true) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', ...key],
    queryFn: async () => (await request<T>(path)) as T,
    enabled: session?.role === 'coach' && enabled,
  })
}

export const useDashboard = () => useCoachQuery<AdminDashboard>(['dashboard'], '/api/admin/dashboard')
export const useAttention = () => useCoachQuery<Attention>(['attention'], '/api/admin/attention')
/** The weekly report of every active student for the week starting `monday`. */
export const useWeeklyReport = (monday: string) => useCoachQuery<WeeklyReport>(['weekly-report', monday], `/api/admin/reports/weekly?week=${monday}`)
export const useStudent = (id: string) => useCoachQuery<Member>(['member', id], `/api/admin/members/${id}`)

const memberPath = (id: string, what: string) => `/api/admin/members/${id}/${what}`

export const useStudentTrainingPlans = (id: string) => useCoachQuery<TrainingPlan[]>(['member', id, 'training-plans'], memberPath(id, 'training-plans'))
export const useStudentNutritionPlans = (id: string) => useCoachQuery<NutritionPlan[]>(['member', id, 'nutrition-plans'], memberPath(id, 'nutrition-plans'))
export const useStudentCardioPlans = (id: string) => useCoachQuery<CardioPlan[]>(['member', id, 'cardio-plans'], memberPath(id, 'cardio-plans'))
export const useStudentWorkouts = (id: string) => useCoachQuery<WorkoutLog[]>(['member', id, 'workout-logs'], memberPath(id, 'workout-logs'))
export const useStudentCheckIns = (id: string) => useCoachQuery<CheckIn[]>(['member', id, 'check-ins'], memberPath(id, 'check-ins'))
export const useStudentMeasurements = (id: string) => useCoachQuery<Measurement[]>(['member', id, 'measurements'], memberPath(id, 'measurements'))
export const useStudentMonthly = (id: string) => useCoachQuery<MonthlyRecord[]>(['member', id, 'monthly-records'], memberPath(id, 'monthly-records'))
export const useStudentPhotos = (id: string) => useCoachQuery<ProgressPhoto[]>(['member', id, 'photos'], memberPath(id, 'photos'))
export const useStudentMealPhotos = (id: string) => useCoachQuery<MealPhoto[]>(['member', id, 'meal-photos'], memberPath(id, 'meal-photos'))
export const useStudentFormChecks = (id: string) => useCoachQuery<FormCheck[]>(['member', id, 'form-checks'], memberPath(id, 'form-checks'))
export const useStudentNotes = (id: string) => useCoachQuery<CoachNote[]>(['member', id, 'notes'], memberPath(id, 'notes'))

function useCoachChange<TInput>(memberId: string, send: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['coach', 'member', memberId] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] }),
      ]),
  })
}

/** The coach's answer under a weekly check-in or a form video; the member is notified. */
export function useReply(memberId: string, kind: 'check-ins' | 'form-checks') {
  const request = useApi()
  return useCoachChange(memberId, ({ id, reply }: { id: string; reply: string }) =>
    request<unknown>(`/api/admin/${kind}/${id}/reply`, { method: 'POST', body: { reply } }),
  )
}

export function useUpdateStudent(memberId: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateMemberInput) => request<Member>(`/api/admin/members/${memberId}`, { method: 'PUT', body }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['coach', 'member', memberId] }), queryClient.invalidateQueries({ queryKey: ['coach', 'members'] })]),
  })
}

export function useAddNote(memberId: string) {
  const request = useApi()
  return useCoachChange(memberId, (body: string) => request<CoachNote>(memberPath(memberId, 'notes'), { method: 'POST', body: { body } }))
}

export function useDeleteNote(memberId: string) {
  const request = useApi()
  return useCoachChange(memberId, (noteId: string) => request<void>(`/api/admin/notes/${noteId}`, { method: 'DELETE' }))
}
