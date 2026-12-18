import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { CoachSlot, MyAppointments } from '@/lib/appointments'
import { useApi, useAuth } from '@/lib/auth'

/** The website's appointment endpoints (s2000Coaching → frontend/src/api/appointmentsApi.ts). */
const MEMBER_KEY = ['member', 'appointments']
const COACH_KEY = ['coach', 'appointments']

/** The coach's open times and the times students have taken, soonest first. */
export function useMyAppointments() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: MEMBER_KEY,
    queryFn: async () => (await request<MyAppointments>('/api/member/appointments')) ?? { open: [], mine: [] },
    enabled: session?.role === 'member',
  })
}

function useBookingChange(method: 'POST' | 'DELETE') {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<unknown>(`/api/member/appointments/${id}/booking`, { method }),
    // Taken or not (someone may have been quicker), the list has moved on: show what is open now.
    onSettled: () => queryClient.invalidateQueries({ queryKey: MEMBER_KEY }),
  })
}

export const useBookSlot = () => useBookingChange('POST')
export const useCancelBooking = () => useBookingChange('DELETE')

/** Every time the coach opened, booked or not. */
export function useCoachAppointments() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: COACH_KEY,
    queryFn: async () => (await request<CoachSlot[]>('/api/admin/appointments')) ?? [],
    enabled: session?.role === 'coach',
  })
}

function useCoachChange<T, R>(run: (input: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: COACH_KEY })
      // A booking without a place to meet shows in "Dikkat".
      void queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] })
    },
  })
}

/** Opens the given start times; the answer is the times that were new (already open ones are skipped). */
export function useOpenSlots() {
  const request = useApi()
  return useCoachChange(async (input: { startsAt: string[]; durationMinutes: number }) => (await request<CoachSlot[]>('/api/admin/appointments', { method: 'POST', body: input })) ?? [])
}

/** Where they meet; the student is told. */
export function useSetMeetingLink() {
  const request = useApi()
  return useCoachChange((input: { id: string; meetingLink: string }) =>
    request<CoachSlot>(`/api/admin/appointments/${input.id}/link`, { method: 'PUT', body: { meetingLink: input.meetingLink } }),
  )
}

/** Removes a time; a student who had taken it is told it was called off. */
export function useRemoveSlot() {
  const request = useApi()
  return useCoachChange((id: string) => request<void>(`/api/admin/appointments/${id}`, { method: 'DELETE' }))
}
