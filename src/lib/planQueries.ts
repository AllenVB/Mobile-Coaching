import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { CardioPlan, CardioSession } from '@/types/cardio'
import type { NutritionPlan, UpsertMealInput, UpsertMealItemInput, UpsertNutritionPlanInput } from '@/types/nutrition'
import type { TrainingPlan, UpsertPlanExerciseInput } from '@/types/training'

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

/* ---------- cardio ---------- */

/** A cardio plan is saved whole: name, note and every session. */
export function useSaveCardioPlan(planId: string, memberId?: string) {
  const request = useApi()
  return usePlanChange('kardiyo', memberId, (input: { name: string; note: string | null; sessions: CardioSession[] }) =>
    request<CardioPlan>(`/api/admin/cardio-plans/${planId}`, { method: 'PUT', body: input }),
  )
}
