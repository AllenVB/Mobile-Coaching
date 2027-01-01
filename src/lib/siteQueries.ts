import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { phoneStore } from '@/lib/phoneStore'
import type { AnalyticsSummary, Acquisition } from '@/types/analytics'
import type { CoachActivity } from '@/types/coachActivity'
import type { CommunicationMetrics, ReplyStats } from '@/types/communication'
import type { ExperienceCategory } from '@/types/experience'
import type { Lead, LeadStatus } from '@/types/lead'
import type { MailTestResponse } from '@/types/member'
import type { AdminSiteSettings, SiteAppLinks, SiteSocial } from '@/types/site'

/**
 * The coach's Panel extras and Site tab, with the website's endpoints (s2000Coaching → frontend/src/api/
 * communicationApi.ts, coachActivityApi.ts, messagesApi.ts, leadsApi.ts, analyticsApi.ts, siteApi.ts, coachAuthApi.ts).
 */

function useCoachRead<T>(key: unknown[], path: string, options: { refetchInterval?: number; staleTime?: number } = {}) {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', ...key],
    queryFn: () => request<T>(path),
    enabled: session?.role === 'coach',
    ...options,
  })
}

/** Last 7 days of messages, reply time, last week's check-ins and who has gone quiet. */
export function useCommunicationMetrics() {
  return useCoachRead<CommunicationMetrics>(['communication'], '/api/admin/communication/metrics')
}

export function useReplyStats() {
  return useCoachRead<ReplyStats>(['message-stats'], '/api/admin/messages/stats', { staleTime: 5 * 60 * 1000 })
}

/** The workouts students saved, newest first; asked again every 20 seconds while a screen shows them. */
export function useCoachActivity(limit = 25) {
  return useCoachRead<CoachActivity[]>(['activity', limit], `/api/admin/activity?limit=${limit}`, { refetchInterval: 20_000 })
}

/* ---------- leads ---------- */

export function useLeads() {
  return useCoachRead<Lead[]>(['leads'], '/api/admin/leads')
}

export function useSetLeadStatus() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeadStatus }) => request<Lead>(`/api/admin/leads/${id}/status?status=${status}`, { method: 'PUT' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'leads'] }),
  })
}

export function useDeleteLead() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/leads/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'leads'] }),
  })
}

/* ---------- visitors ---------- */

export function useAnalyticsSummary(days: number) {
  return useCoachRead<AnalyticsSummary>(['analytics', days], `/api/admin/analytics?days=${days}`, { refetchInterval: 60_000 })
}

export function useAcquisitions() {
  return useCoachRead<Acquisition[]>(['analytics-people'], '/api/admin/analytics/people?limit=50', { refetchInterval: 60_000 })
}

/* ---------- site content ---------- */

const SITE_KEY = ['coach', 'site-settings']

export function useAdminSiteSettings() {
  return useCoachRead<AdminSiteSettings>(['site-settings'], '/api/admin/site-settings')
}

function useSiteUpdate<Input>(path: (input: Input) => string, body: (input: Input) => unknown) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Input) => request<AdminSiteSettings>(path(input), { method: 'PUT', body: body(input) }),
    onSuccess: (saved) => {
      if (saved) queryClient.setQueryData(SITE_KEY, saved)
    },
  })
}

/** An empty link hides it on the site. */
export function useUpdateSocial() {
  return useSiteUpdate<SiteSocial>(
    () => '/api/admin/site-settings/social',
    (input) => ({ instagram: input.instagram ?? '', youtube: input.youtube ?? '', whatsapp: input.whatsapp ?? '' }),
  )
}

/** The store links behind the site's "Uygulamayı indir"; an empty one takes its button away. */
export function useUpdateAppLinks() {
  return useSiteUpdate<SiteAppLinks>(
    () => '/api/admin/site-settings/app-links',
    (input) => ({ ios: input.ios ?? '', android: input.android ?? '' }),
  )
}

/** An empty text takes the page off the site. */
export function useUpdateLegal() {
  return useSiteUpdate<{ slug: string; content: string }>(
    (input) => `/api/admin/site-settings/legal/${input.slug}`,
    (input) => ({ content: input.content }),
  )
}

/** "Tecrübelerim": the coach's notes by category and topic, read only (the site's public endpoint). */
export function useExperienceCategories() {
  return useCoachRead<ExperienceCategory[]>(['experience'], '/api/experience-categories')
}

/** A test e-mail to the coach's own address, to see whether the server's mail settings work. */
export function useSendTestMail() {
  const request = useApi()
  return useMutation({ mutationFn: () => request<MailTestResponse>('/api/admin/mail/test', { method: 'POST' }) })
}

/* ---------- kept on this phone ---------- */

/**
 * A value kept on this phone as JSON (not secret, not synced): the moment the coach last opened "Son girilenler", the
 * entries cleared from it, the details the legal templates are filled with. Shared through the query cache, so the Panel
 * bell and the list agree at once. Undefined until it has been read.
 */
export function useStoredJson<T>(key: string, fallback: T): [T | undefined, (next: T) => void] {
  const queryClient = useQueryClient()
  const stored = useQuery({
    queryKey: ['phone', key],
    queryFn: async () => {
      const raw = await phoneStore.getItem(key).catch(() => null)
      try {
        return raw ? merged(fallback, JSON.parse(raw) as unknown) : fallback
      } catch {
        return fallback
      }
    },
    staleTime: Infinity,
  })
  const save = (next: T) => {
    queryClient.setQueryData(['phone', key], next)
    void phoneStore.setItem(key, JSON.stringify(next)).catch(() => undefined)
  }
  return [stored.data, save]
}

/** Plain objects are merged over their fallback, so a field added later gets its default; anything else is taken whole. */
function merged<T>(fallback: T, stored: unknown): T {
  const plain = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  if (plain(fallback)) return (plain(stored) ? { ...fallback, ...stored } : fallback) as T
  if (Array.isArray(fallback)) return (Array.isArray(stored) ? stored : fallback) as T
  return (typeof stored === typeof fallback || (fallback === null && typeof stored === 'string') ? stored : fallback) as T
}
