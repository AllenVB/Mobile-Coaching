import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ApiError } from '@/lib/api'
import { useApi, useAuth } from '@/lib/auth'
import { appendFile } from '@/lib/photoFile'
import type { Activity } from '@/types/activity'
import type { AdminDashboard, Attention, CoachNote, UpdateMemberInput } from '@/types/admin'
import type { BodyAnalysis } from '@/types/caseStudy'
import type { CardioPlan } from '@/types/cardio'
import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { Intake } from '@/types/intake'
import type { MealPhoto } from '@/types/mealPhoto'
import type { Measurement } from '@/types/measurement'
import type { CreateMemberInput, CreateMemberResponse, Member, ProgressPhoto, ResendCodeResponse } from '@/types/member'
import { seenUntil } from '@/lib/replyQueue'
import type { ReplyQueueItem } from '@/types/replyQueue'
import type { Membership } from '@/types/membership'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { NutritionPlan } from '@/types/nutrition'
import type { ClientError, MemberOverview, StrengthReport } from '@/types/overview'
import type { Questionnaire } from '@/types/questionnaire'
import type { CreateStoryInput, Story, UpdateStoryInput } from '@/types/story'
import type { TrainingPlan, TrainingStats, WorkoutLog } from '@/types/training'
import type { WeeklyNutrition } from '@/types/weeklyNutrition'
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

/** A read the server may not have yet (404): null then, so the screen can go on without it. */
function useNewerCoachQuery<T>(key: unknown[], path: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', ...key],
    queryFn: async () => {
      try {
        return (await request<T>(path)) as T
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
    enabled: session?.role === 'coach',
  })
}

/** Each student's last workout, membership end and plans, for the student list. */
export const useMemberOverview = () => useNewerCoachQuery<MemberOverview[]>(['member-overview'], '/api/admin/member-overview')
/** Every active student's 1RMs of the last `days` days against the `days` before. */
export const useStrengthReport = (days: string) => useNewerCoachQuery<StrengthReport>(['strength', days], `/api/admin/reports/strength?days=${days}`)
export const useClientErrors = () => useNewerCoachQuery<ClientError[]>(['client-errors'], '/api/admin/client-errors')

/** Everything waiting for the coach's answer, longest first; reading it marks nothing as read. */
export const useReplyQueue = () => useNewerCoachQuery<ReplyQueueItem[]>(['reply-queue'], '/api/admin/reply-queue')

/**
 * One answer from the queue. An empty one is for messages only: read, no answer needed. Messages are marked as read up to
 * the newest one that was on the screen, so one that arrives meanwhile stays waiting.
 */
export function useAnswerQueueItem() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ item, reply }: { item: ReplyQueueItem; reply: string }) =>
      item.kind === 'MESSAGE'
        ? request<void>(`/api/admin/reply-queue/messages/${item.memberId}`, { method: 'POST', body: { ...(reply ? { reply } : {}), seenUntil: seenUntil(item) } })
        : request<unknown>(`/api/admin/${item.kind === 'CHECK_IN' ? 'check-ins' : 'form-checks'}/${item.id}/reply`, { method: 'POST', body: { reply } }),
    // Every list an answer shows up in: the queue, the inbox and its badge, the panel, the student's file.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach'] }),
  })
}

export function useDeleteClientError() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/client-errors/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'client-errors'] }),
  })
}

export const useStudent = (id: string) => useCoachQuery<Member>(['member', id], `/api/admin/members/${id}`)

const memberPath = (id: string, what: string) => `/api/admin/members/${id}/${what}`

export const useStudentTrainingPlans = (id: string) => useCoachQuery<TrainingPlan[]>(['member', id, 'training-plans'], memberPath(id, 'training-plans'))
export const useStudentNutritionPlans = (id: string) => useCoachQuery<NutritionPlan[]>(['member', id, 'nutrition-plans'], memberPath(id, 'nutrition-plans'))
export const useStudentCardioPlans = (id: string) => useCoachQuery<CardioPlan[]>(['member', id, 'cardio-plans'], memberPath(id, 'cardio-plans'))
export const useStudentWorkouts = (id: string) => useCoachQuery<WorkoutLog[]>(['member', id, 'workout-logs'], memberPath(id, 'workout-logs'))
export const useStudentTrainingStats = (id: string) => useCoachQuery<TrainingStats>(['member', id, 'training-stats'], memberPath(id, 'training-stats'))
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

// --- A student's food and activity log, the analysis, and the starting questionnaire (read-only for the coach) ---

export const useStudentIntake = (id: string) => useCoachQuery<Intake[]>(['member', id, 'intake'], memberPath(id, 'intake'))
export const useStudentWeeklyNutrition = (id: string) => useCoachQuery<WeeklyNutrition[]>(['member', id, 'weekly-nutrition'], memberPath(id, 'weekly-nutrition'))
export const useStudentActivity = (id: string) => useCoachQuery<Activity[]>(['member', id, 'activity'], memberPath(id, 'activity'))
export const useStudentAnalysis = (id: string) => useCoachQuery<BodyAnalysis>(['member', id, 'analysis'], memberPath(id, 'analysis'))
export const useStudentQuestionnaire = (id: string) => useCoachQuery<Questionnaire>(['member', id, 'questionnaire'], memberPath(id, 'questionnaire'))
export const useStudentMemberships = (id: string) => useCoachQuery<Membership[]>(['member', id, 'memberships'], memberPath(id, 'memberships'))

// --- The student's account (website: adminMembersApi, membershipApi) ---

/** Creates the student and mails them a six-digit code; the account is complete once the code is confirmed. */
export function useCreateStudent() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateMemberInput) => request<CreateMemberResponse>('/api/admin/members', { method: 'POST', body }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: ['coach', 'members'] }), queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] })]),
  })
}

export function useResendCode(memberId: string) {
  const request = useApi()
  return useMutation({ mutationFn: () => request<ResendCodeResponse>(memberPath(memberId, 'verification-code'), { method: 'POST' }) })
}

/** The coach types the code the student passed on. */
export function useCompleteRegistration(memberId: string) {
  const request = useApi()
  return useCoachChange(memberId, (code: string) => request<Member>(memberPath(memberId, 'verification'), { method: 'POST', body: { code } }))
}

/** The coach sets a password for the student; the student's sessions end. Never shown back. */
export function useSetStudentPassword(memberId: string) {
  const request = useApi()
  return useMutation({ mutationFn: (newPassword: string) => request<void>(memberPath(memberId, 'password'), { method: 'PUT', body: { newPassword } }) })
}

export function useDeleteStudent(memberId: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => request<void>(`/api/admin/members/${memberId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['coach', 'member', memberId] })
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['coach', 'members'] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] }),
      ])
    },
  })
}

export function useGrantMembership(memberId: string) {
  const request = useApi()
  return useCoachChange(memberId, (body: { label: string; months: number }) => request<Membership>(memberPath(memberId, 'memberships'), { method: 'POST', body }))
}

export function useDeleteMembership(memberId: string) {
  const request = useApi()
  return useCoachChange(memberId, (membershipId: string) => request<void>(`/api/admin/memberships/${membershipId}`, { method: 'DELETE' }))
}

// --- Success stories (website: storyApi; "Değişimlerim") ---

/** Every story; the student file keeps its own student's. */
export const useCoachStories = () => useCoachQuery<Story[]>(['stories'], '/api/admin/success-stories')

function useStoryChange<TInput>(send: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: send, onSettled: () => queryClient.invalidateQueries({ queryKey: ['coach', 'stories'] }) })
}

export function useCreateStory() {
  const request = useApi()
  return useStoryChange((body: CreateStoryInput) => request<Story>('/api/admin/success-stories', { method: 'POST', body }))
}

export function useUpdateStory() {
  const request = useApi()
  return useStoryChange(({ id, body }: { id: string; body: UpdateStoryInput }) => request<Story>(`/api/admin/success-stories/${id}`, { method: 'PUT', body }))
}

/** Draft → the student's consent → published, and back off the site. */
export function useStoryAction() {
  const request = useApi()
  return useStoryChange(({ id, action }: { id: string; action: 'send-for-consent' | 'publish' | 'unpublish' }) =>
    request<Story>(`/api/admin/success-stories/${id}/${action}`, { method: 'POST' }),
  )
}

export function useDeleteStory() {
  const request = useApi()
  return useStoryChange((id: string) => request<void>(`/api/admin/success-stories/${id}`, { method: 'DELETE' }))
}

export function useAddStoryPhoto() {
  const request = useApi()
  return useStoryChange(({ id, progressPhotoId, caption }: { id: string; progressPhotoId: string; caption: string }) =>
    request<Story>(`/api/admin/success-stories/${id}/photos`, { method: 'POST', body: { progressPhotoId, caption } }),
  )
}

/** A photo from the coach's own phone, straight into a story. */
export function useUploadStoryPhoto() {
  const request = useApi()
  return useStoryChange(async ({ id, uri, takenOn, caption }: { id: string; uri: string; takenOn: string; caption: string }) => {
    const form = new FormData()
    await appendFile(form, 'file', { uri, name: 'hikaye.jpg', type: 'image/jpeg' })
    form.append('takenOn', takenOn)
    form.append('caption', caption)
    return request<Story>(`/api/admin/success-stories/${id}/photo-uploads`, { method: 'POST', body: form })
  })
}

export function useRemoveStoryPhoto() {
  const request = useApi()
  return useStoryChange((photoId: string) => request<void>(`/api/admin/success-story-photos/${photoId}`, { method: 'DELETE' }))
}
