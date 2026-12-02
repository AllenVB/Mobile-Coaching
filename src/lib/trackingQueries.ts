import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { appendFile } from '@/lib/photoFile'
import type { CheckIn, UpsertCheckInInput } from '@/types/checkIn'
import type { MealPhoto, MealSlot } from '@/types/mealPhoto'
import type { Measurement, UpsertMeasurementInput } from '@/types/measurement'
import type { PhotoPose, ProgressPhoto } from '@/types/member'
import type { MonthlyRecord, MonthlyRecordInput } from '@/types/monthlyRecord'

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

export const useMeasurements = () =>
  useMemberList<Measurement>('measurements', '/api/member/measurements', (list) => [...list].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn)))

export const useMonthlyRecords = () =>
  useMemberList<MonthlyRecord>('monthly-records', '/api/member/monthly-records', (list) => [...list].sort((a, b) => b.period.localeCompare(a.period)))

export const useProgressPhotos = () =>
  useMemberList<ProgressPhoto>('photos', '/api/member/photos', (list) => [...list].sort((a, b) => b.takenOn.localeCompare(a.takenOn)))

export const useMealPhotos = () => useMemberList<MealPhoto>('meal-photos', '/api/member/meal-photos')

function useInvalidating<TInput, TResult>(keys: string[], send: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: ['member', key] }))),
  })
}

/** The weekly form: the week's weight goes in as a measurement, the rest as the week's check-in. */
export function useSaveWeeklyCheck() {
  const request = useApi()
  return useInvalidating(['check-ins', 'measurements'], async (input: { measurement: UpsertMeasurementInput; checkIn: UpsertCheckInInput }) => {
    await request<Measurement>('/api/member/measurements', { method: 'POST', body: input.measurement })
    return request<CheckIn>('/api/member/check-ins', { method: 'POST', body: input.checkIn })
  })
}

export function useSaveMeasurement() {
  const request = useApi()
  return useInvalidating(['measurements'], (body: UpsertMeasurementInput) => request<Measurement>('/api/member/measurements', { method: 'POST', body }))
}

export function useDeleteMeasurement() {
  const request = useApi()
  return useInvalidating(['measurements'], (id: string) => request<void>(`/api/member/measurements/${id}`, { method: 'DELETE' }))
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
