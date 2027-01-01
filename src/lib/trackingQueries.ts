import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { appendFile } from '@/lib/photoFile'
import type { Activity, UpsertActivityInput } from '@/types/activity'
import type { CheckIn, UpsertCheckInInput } from '@/types/checkIn'
import type { Intake, UpsertIntakeInput } from '@/types/intake'
import type { MealPhoto, MealSlot } from '@/types/mealPhoto'
import type { Membership } from '@/types/membership'
import type { Measurement, UpsertMeasurementInput } from '@/types/measurement'
import type { PhotoPose, ProgressPhoto } from '@/types/member'
import type { MonthlyRecord, MonthlyRecordInput } from '@/types/monthlyRecord'
import type { SaveWeeklyNutritionInput, WeeklyNutrition } from '@/types/weeklyNutrition'

/**
 * The member's tracking: weekly check-ins, measurements, the monthly table, progress photos and meal photos — the same
 * endpoints as the website (s2000Coaching → frontend/src/api/{checkIn,measurements,monthlyRecord,photos,mealPhoto}Api.ts).
 * All of them need the health-data consent first; the server answers 400 until it is given.
 */

function useMemberList<T>(key: string, path: string, sort?: (list: T[]) => T[]) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', key],
    queryFn: async () => {
      const list = (await request<T[]>(path)) ?? []
      return sort ? sort(list) : list
    },
    enabled: session?.role === 'member',
  })
}

export const useCheckIns = () =>
  useMemberList<CheckIn>('check-ins', '/api/member/check-ins', (list) => [...list].sort((a, b) => b.weekStart.localeCompare(a.weekStart)))

export const useMeasurements = () => useMemberList<Measurement>('measurements', '/api/member/measurements')

export const useMonthlyRecords = () =>
  useMemberList<MonthlyRecord>('monthly-records', '/api/member/monthly-records', (list) => [...list].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn)))

export const useProgressPhotos = () =>
  useMemberList<ProgressPhoto>('photos', '/api/member/photos', (list) => [...list].sort((a, b) => b.takenOn.localeCompare(a.takenOn)))

export const useMealPhotos = () => useMemberList<MealPhoto>('meal-photos', '/api/member/meal-photos')

/** The member's daily calorie and water entries (website: intakeApi). */
export const useIntake = () => useMemberList<Intake>('intake', '/api/member/intake')

/** Steps and cardio minutes per day (website: activityApi). */
export const useActivity = () => useMemberList<Activity>('activity', '/api/member/activity')

/** The weekly food album, newest week first (website: weeklyNutritionApi). */
export const useWeeklyNutrition = () =>
  useMemberList<WeeklyNutrition>('weekly-nutrition', '/api/member/weekly-nutrition', (list) => [...list].sort((a, b) => b.weekStart.localeCompare(a.weekStart)))

/** The periods the member has had, newest first; these need no health-data consent. */
export const useMemberships = () => useMemberList<Membership>('memberships', '/api/member/memberships')

function useInvalidating<TInput, TResult>(keys: string[], send: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: ['member', key] }))),
  })
}

/** The week's scores and note; the same week again replaces it. */
export function useSaveCheckIn() {
  const request = useApi()
  return useInvalidating(['check-ins'], (body: UpsertCheckInInput) => request<CheckIn>('/api/member/check-ins', { method: 'POST', body }))
}

/** The weight of a day; the same day again replaces it. The server answers 409 when the month has no check left. */
export function useSaveWeight() {
  const request = useApi()
  return useInvalidating(['measurements'], (body: UpsertMeasurementInput) => request<Measurement>('/api/member/measurements', { method: 'POST', body }))
}

/** A saved month cannot be changed or removed by the member; the server answers 409 for a second one. */
export function useCreateMonthlyRecord() {
  const request = useApi()
  return useInvalidating(['monthly-records'], (body: MonthlyRecordInput) => request<MonthlyRecord>('/api/member/monthly-records', { method: 'POST', body }))
}

export function useUploadProgressPhoto() {
  const request = useApi()
  return useInvalidating(['photos'], async (input: { uri: string; takenOn: string; pose: PhotoPose }) => {
    const form = new FormData()
    await appendFile(form, 'file', { uri: input.uri, name: `${input.pose.toLowerCase()}.jpg`, type: 'image/jpeg' })
    form.append('takenOn', input.takenOn)
    form.append('pose', input.pose)
    return request<ProgressPhoto>('/api/member/photos', { method: 'POST', body: form })
  })
}

export function useUploadMealPhoto() {
  const request = useApi()
  return useInvalidating(['meal-photos'], async (input: { uri: string; eatenOn: string; slot: MealSlot; note: string }) => {
    const form = new FormData()
    await appendFile(form, 'file', { uri: input.uri, name: 'ogun.jpg', type: 'image/jpeg' })
    form.append('eatenOn', input.eatenOn)
    form.append('slot', input.slot)
    if (input.note.trim()) form.append('note', input.note.trim())
    return request<MealPhoto>('/api/member/meal-photos', { method: 'POST', body: form })
  })
}

export function useDeleteMealPhoto() {
  const request = useApi()
  return useInvalidating(['meal-photos'], (id: string) => request<void>(`/api/member/meal-photos/${id}`, { method: 'DELETE' }))
}

/** A day's calories, macros and water; the same day again replaces it. */
export function useSaveIntake() {
  const request = useApi()
  return useInvalidating(['intake'], (body: UpsertIntakeInput) => request<Intake>('/api/member/intake', { method: 'POST', body }))
}

export function useDeleteIntake() {
  const request = useApi()
  return useInvalidating(['intake'], (id: string) => request<void>(`/api/member/intake/${id}`, { method: 'DELETE' }))
}

/** A day's steps and cardio minutes; the same day again replaces it. */
export function useSaveActivity() {
  const request = useApi()
  return useInvalidating(['activity'], (body: UpsertActivityInput) => request<Activity>('/api/member/activity', { method: 'POST', body }))
}

export function useDeleteActivity() {
  const request = useApi()
  return useInvalidating(['activity'], (id: string) => request<void>(`/api/member/activity/${id}`, { method: 'DELETE' }))
}

/** A week of the food album, with at most one photo (sent as the website does: a 1600 px JPEG). */
export function useSaveWeeklyNutrition() {
  const request = useApi()
  return useInvalidating(['weekly-nutrition'], async (input: SaveWeeklyNutritionInput) => {
    const form = new FormData()
    form.append('weekStart', input.weekStart)
    form.append('calories', String(input.calories))
    form.append('carbsPercent', String(input.carbsPercent))
    form.append('fatPercent', String(input.fatPercent))
    form.append('proteinPercent', String(input.proteinPercent))
    if (input.photoUri) await appendFile(form, 'photo', { uri: input.photoUri, name: 'haftalik.jpg', type: 'image/jpeg' })
    if (input.removePhoto) form.append('removePhoto', 'true')
    return request<WeeklyNutrition>('/api/member/weekly-nutrition', { method: 'PUT', body: form })
  })
}

export function useDeleteWeeklyNutrition() {
  const request = useApi()
  return useInvalidating(['weekly-nutrition'], (id: string) => request<void>(`/api/member/weekly-nutrition/${id}`, { method: 'DELETE' }))
}
