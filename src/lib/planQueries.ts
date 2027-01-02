import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { appendFile } from '@/lib/photoFile'
import type { CardioPlan, CardioSession } from '@/types/cardio'
import type { Food, SaveFoodInput } from '@/types/food'
import type { NutritionDayType, NutritionPlan, UpsertMealInput, UpsertMealItemInput, UpsertNutritionPlanInput } from '@/types/nutrition'
import type { SaveTrainingSystemInput, TrainingSystem } from '@/types/trainingSystem'
import type { Exercise, MuscleGroup, MuscleSuggestion, TrainingPlan, UpsertExerciseInput, UpsertPlanExerciseInput } from '@/types/training'

/**
 * The coach's plan tools on the phone, with the website's endpoints (s2000Coaching → frontend/src/api/trainingApi.ts,
 * nutritionApi.ts, cardioApi.ts). A plan belongs to a student (`memberId`) or is a template (no member). Every change
 * answers with the whole plan, which replaces the copy in the list it came from.
 */

export type PlanKind = 'antrenman' | 'beslenme' | 'kardiyo'
type AnyPlan = TrainingPlan | NutritionPlan | CardioPlan

const API: Record<PlanKind, { member: string; templates: string; plan: string }> = {
  antrenman: { member: 'training-plans', templates: 'training-plan-templates', plan: 'training-plans' },
  beslenme: { member: 'nutrition-plans', templates: 'nutrition-plan-templates', plan: 'nutrition-plans' },
  kardiyo: { member: 'cardio-plans', templates: 'cardio-plan-templates', plan: 'cardio-plans' },
}

export const PLAN_KIND_LABELS: Record<PlanKind, string> = { antrenman: 'Antrenman', beslenme: 'Beslenme', kardiyo: 'Kardiyo' }

function listKey(kind: PlanKind, memberId?: string) {
  return memberId ? ['coach', 'member', memberId, API[kind].member] : ['coach', 'templates', kind]
}

function listPath(kind: PlanKind, memberId?: string) {
  return memberId ? `/api/admin/members/${memberId}/${API[kind].member}` : `/api/admin/${API[kind].templates}`
}

/** A student's plans of one kind, or the templates of that kind. */
export function usePlans<T extends AnyPlan>(kind: PlanKind, memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: listKey(kind, memberId),
    queryFn: async () => (await request<T[]>(listPath(kind, memberId))) ?? [],
    enabled: session?.role === 'coach',
  })
}

function replaceInList(queryClient: QueryClient, kind: PlanKind, memberId: string | undefined, plan: AnyPlan) {
  queryClient.setQueryData<AnyPlan[]>(listKey(kind, memberId), (old) => (old ?? []).map((entry) => (entry.id === plan.id ? plan : entry)))
}

/** Any change to one plan; the answer (the whole plan) replaces the listed copy. */
export function usePlanChange<TInput, TPlan extends AnyPlan>(kind: PlanKind, memberId: string | undefined, send: (input: TInput) => Promise<TPlan>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: (plan) => {
      if (plan && typeof plan === 'object' && 'id' in plan) replaceInList(queryClient, kind, memberId, plan)
      void queryClient.invalidateQueries({ queryKey: listKey(kind, memberId) })
    },
  })
}

/** Changes that add or remove plans (create, delete, activate): the whole list is read again. */
function useListChange<TInput>(kind: PlanKind, memberId: string | undefined, send: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey(kind, memberId) }),
        memberId ? queryClient.invalidateQueries({ queryKey: ['coach', 'member', memberId] }) : Promise.resolve(),
      ]),
  })
}

/** A new plan: blank, or a copy of a template. */
export function useCreatePlan(kind: PlanKind, memberId?: string) {
  const request = useApi()
  return useListChange(kind, memberId, ({ name, templateId }: { name: string; templateId?: string }) => {
    const query = templateId ? `?templateId=${templateId}` : kind === 'kardiyo' ? '' : '?blank=true'
    return request<AnyPlan>(`${listPath(kind, memberId)}${query}`, { method: 'POST', body: { name } })
  })
}

export function useActivatePlan(kind: PlanKind, memberId?: string) {
  const request = useApi()
  return useListChange(kind, memberId, (planId: string) => request<AnyPlan>(`/api/admin/${API[kind].plan}/${planId}/activation`, { method: 'POST' }))
}

export function useDeletePlan(kind: PlanKind, memberId?: string) {
  const request = useApi()
  return useListChange(kind, memberId, (planId: string) => request<void>(`/api/admin/${API[kind].plan}/${planId}`, { method: 'DELETE' }))
}

/** A template given to students: each gets their own copy. */
export function useAssignTemplate(kind: PlanKind) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ planId, memberIds }: { planId: string; memberIds: string[] }) =>
      request<{ assigned: number }>(`/api/admin/${API[kind].plan}/${planId}/assignments`, { method: 'POST', body: { memberIds } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'member'] }),
  })
}

/* ---------- training ---------- */

export function useTrainingPlanEdits(planId: string, memberId?: string) {
  const request = useApi()
  const send = <T,>(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => request<T>(path, { method, body })
  return {
    rename: usePlanChange('antrenman', memberId, (input: { name: string; note: string | null }) => send<TrainingPlan>(`/api/admin/training-plans/${planId}`, 'PUT', input)),
    addDay: usePlanChange('antrenman', memberId, (name: string) => send<TrainingPlan>(`/api/admin/training-plans/${planId}/days`, 'POST', { name })),
    renameDay: usePlanChange('antrenman', memberId, ({ dayId, name, note }: { dayId: string; name: string; note: string | null }) =>
      send<TrainingPlan>(`/api/admin/training-plan-days/${dayId}`, 'PUT', { name, note }),
    ),
    deleteDay: usePlanChange('antrenman', memberId, (dayId: string) => send<TrainingPlan>(`/api/admin/training-plan-days/${dayId}`, 'DELETE')),
    addExercise: usePlanChange('antrenman', memberId, ({ dayId, input }: { dayId: string; input: UpsertPlanExerciseInput }) =>
      send<TrainingPlan>(`/api/admin/training-plan-days/${dayId}/exercises`, 'POST', input),
    ),
    updateExercise: usePlanChange('antrenman', memberId, ({ id, input }: { id: string; input: UpsertPlanExerciseInput }) =>
      send<TrainingPlan>(`/api/admin/training-plan-exercises/${id}`, 'PUT', input),
    ),
    deleteExercise: usePlanChange('antrenman', memberId, (id: string) => send<TrainingPlan>(`/api/admin/training-plan-exercises/${id}`, 'DELETE')),
    /** The whole plan's order: every day with its exercise ids. */
    layout: usePlanChange('antrenman', memberId, (days: { dayId: string; exerciseIds: string[] }[]) =>
      send<TrainingPlan>(`/api/admin/training-plans/${planId}/layout`, 'PUT', { days }),
    ),
  }
}

/* ---------- nutrition ---------- */

export function useNutritionPlanEdits(planId: string, memberId?: string) {
  const request = useApi()
  const send = <T,>(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => request<T>(path, { method, body })
  return {
    update: usePlanChange('beslenme', memberId, (input: UpsertNutritionPlanInput) => send<NutritionPlan>(`/api/admin/nutrition-plans/${planId}`, 'PUT', input)),
    addMeal: usePlanChange('beslenme', memberId, (input: UpsertMealInput) => send<NutritionPlan>(`/api/admin/nutrition-plans/${planId}/meals`, 'POST', input)),
    updateMeal: usePlanChange('beslenme', memberId, ({ mealId, input }: { mealId: string; input: UpsertMealInput }) =>
      send<NutritionPlan>(`/api/admin/meals/${mealId}`, 'PUT', input),
    ),
    copyMeal: usePlanChange('beslenme', memberId, ({ mealId, dayType }: { mealId: string; dayType: NutritionDayType }) =>
      send<NutritionPlan>(`/api/admin/meals/${mealId}/copies?dayType=${dayType}`, 'POST'),
    ),
    deleteMeal: usePlanChange('beslenme', memberId, (mealId: string) => send<NutritionPlan>(`/api/admin/meals/${mealId}`, 'DELETE')),
    addItem: usePlanChange('beslenme', memberId, ({ mealId, input }: { mealId: string; input: UpsertMealItemInput }) =>
      send<NutritionPlan>(`/api/admin/meals/${mealId}/items`, 'POST', input),
    ),
    updateItem: usePlanChange('beslenme', memberId, ({ itemId, input }: { itemId: string; input: UpsertMealItemInput }) =>
      send<NutritionPlan>(`/api/admin/meal-items/${itemId}`, 'PUT', input),
    ),
    deleteItem: usePlanChange('beslenme', memberId, (itemId: string) => send<NutritionPlan>(`/api/admin/meal-items/${itemId}`, 'DELETE')),
  }
}

const FOODS_KEY = ['coach', 'foods']

/** The coach's food list (website: foodApi `useFoods`). It changes only when the coach changes it. */
export function useFoods() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: FOODS_KEY,
    queryFn: async () => (await request<Food[]>('/api/admin/foods')) ?? [],
    enabled: session?.role === 'coach',
    staleTime: 60 * 60 * 1000,
  })
}

/** Without an id it is a new food. */
export function useSaveFood() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: SaveFoodInput }) =>
      request<Food>(id ? `/api/admin/foods/${id}` : '/api/admin/foods', { method: id ? 'PUT' : 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FOODS_KEY }),
  })
}

export function useDeleteFood() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/foods/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FOODS_KEY }),
  })
}

/* ---------- cardio ---------- */

/** A cardio plan is saved whole: name, note and every session. */
export function useSaveCardioPlan(planId: string, memberId?: string) {
  const request = useApi()
  return usePlanChange('kardiyo', memberId, (input: { name: string; note: string | null; sessions: CardioSession[] }) =>
    request<CardioPlan>(`/api/admin/cardio-plans/${planId}`, { method: 'PUT', body: input }),
  )
}

/* ---------- exercise catalogue ---------- */

const CATALOGUE_KEY = ['coach', 'catalogue']

/** The catalogue every plan draws from (website: trainingApi `useExercises`). */
export function useCatalogue() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: CATALOGUE_KEY,
    queryFn: async () => (await request<Exercise[]>('/api/admin/exercises')) ?? [],
    enabled: session?.role === 'coach',
  })
}

/** Plans embed the exercise, so a new video, image or split has to reach the plan lists too. */
function useCatalogueChange<TInput, TResult>(send: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CATALOGUE_KEY }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'templates'] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'member'] }),
      ]),
  })
}

export function useCreateExercise() {
  const request = useApi()
  return useCatalogueChange((input: UpsertExerciseInput) => request<Exercise>('/api/admin/exercises', { method: 'POST', body: input }))
}

/** The server replaces the whole exercise, so every call sends name, group, note and video along with the change. */
export function useUpdateExercise() {
  const request = useApi()
  return useCatalogueChange(({ exerciseId, input }: { exerciseId: string; input: UpsertExerciseInput }) =>
    request<Exercise>(`/api/admin/exercises/${exerciseId}`, { method: 'PUT', body: input }),
  )
}

/** Refused (with the server's message) while a plan still uses the exercise. */
export function useDeleteExercise() {
  const request = useApi()
  return useCatalogueChange((exerciseId: string) => request<void>(`/api/admin/exercises/${exerciseId}`, { method: 'DELETE' }))
}

/** A demonstration image (JPEG; the server re-encodes it), shown to the student at the start of the exercise. */
export function useSetExerciseImage() {
  const request = useApi()
  return useCatalogueChange(async ({ exerciseId, uri }: { exerciseId: string; uri: string }) => {
    const form = new FormData()
    await appendFile(form, 'file', { uri, name: 'hareket.jpg', type: 'image/jpeg' })
    return request<Exercise>(`/api/admin/exercises/${exerciseId}/image`, { method: 'PUT', body: form })
  })
}

export function useRemoveExerciseImage() {
  const request = useApi()
  return useCatalogueChange((exerciseId: string) => request<Exercise>(`/api/admin/exercises/${exerciseId}/image`, { method: 'DELETE' }))
}

/** What the exercise's name (failing that, its group) says its muscle split is: the catalogue's "Ada göre öner". */
export function useMuscleSuggestion() {
  const request = useApi()
  return useMutation({
    mutationFn: ({ name, muscleGroup }: { name: string; muscleGroup: MuscleGroup | null }) => {
      const query = `name=${encodeURIComponent(name)}${muscleGroup ? `&group=${muscleGroup}` : ''}`
      return request<MuscleSuggestion>(`/api/admin/exercises/muscle-suggestion?${query}`)
    },
  })
}

/* ---------- plan history and change notice ---------- */

/** A day the plan was changed; its snapshot is the plan as it stood at the end of that day (website: planHistoryApi). */
export interface PlanHistoryEntry {
  id: string
  takenOn: string
  updatedAt: string
  name: string
}

export interface PlanSnapshot {
  id: string
  kind: 'TRAINING' | 'NUTRITION' | 'CARDIO'
  planId: string
  takenOn: string
  name: string
  /** The plan as the API returned it that day. */
  content: unknown
}

export function usePlanHistory(planId: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'plan-history', planId],
    queryFn: async () => (await request<PlanHistoryEntry[]>(`/api/admin/plans/${planId}/history`)) ?? [],
    enabled: session?.role === 'coach',
  })
}

export function usePlanSnapshot(snapshotId: string | null) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'plan-snapshot', snapshotId],
    queryFn: () => request<PlanSnapshot>(`/api/admin/plan-history/${snapshotId}`),
    enabled: session?.role === 'coach' && snapshotId !== null,
    staleTime: Infinity,
  })
}

/**
 * Brings a day of the history back as a new plan beside the current one ("<name> · dd.mm.yyyy"); the plan the student
 * sees stays active until the coach chooses otherwise.
 */
export function useRestorePlanSnapshot() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (snapshotId: string) => request<{ id: string; name: string }>(`/api/admin/plan-history/${snapshotId}/restore`, { method: 'POST' }),
    onSuccess: () =>
      Promise.all([queryClient.invalidateQueries({ queryKey: ['coach', 'templates'] }), queryClient.invalidateQueries({ queryKey: ['coach', 'member'] })]),
  })
}

/** What changed in the plan since its previous day ("Bench 80 → 82,5 kg"), written by the server for "Öğrenciye bildir". */
export function useChangeSummary(planId: string) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'plan-change-summary', planId],
    queryFn: () => request<{ text: string }>(`/api/admin/plans/${planId}/change-summary`),
    enabled: session?.role === 'coach',
    staleTime: 0,
    gcTime: 0,
  })
}

/* ---------- training systems ---------- */

const SYSTEMS_KEY = ['coach', 'systems']

/** The coach's library of training systems (website: trainingSystemsApi), picked when writing a plan exercise. */
export function useTrainingSystems() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: SYSTEMS_KEY,
    queryFn: async () => (await request<TrainingSystem[]>('/api/admin/training-systems')) ?? [],
    enabled: session?.role === 'coach',
  })
}

/** Plans carry a copy of the system's text, so the plan lists are read again after the library changes. */
function useSystemChange<TInput, TResult>(send: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SYSTEMS_KEY }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'templates'] }),
        queryClient.invalidateQueries({ queryKey: ['coach', 'member'] }),
      ]),
  })
}

export function useSaveTrainingSystem() {
  const request = useApi()
  return useSystemChange(({ id, input }: { id?: string; input: SaveTrainingSystemInput }) =>
    request<TrainingSystem>(id ? `/api/admin/training-systems/${id}` : '/api/admin/training-systems', { method: id ? 'PUT' : 'POST', body: input }),
  )
}

export function useDeleteTrainingSystem() {
  const request = useApi()
  return useSystemChange((id: string) => request<void>(`/api/admin/training-systems/${id}`, { method: 'DELETE' }))
}
