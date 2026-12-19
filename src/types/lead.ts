/** A free pre-assessment request from the site's home page (s2000Coaching → frontend/src/api/leadsApi.ts). */
export type LeadStatus = 'NEW' | 'CONTACTED'

export interface Lead {
  id: string
  fullName: string
  phone: string
  email: string | null
  goal: string
  level: string | null
  heightCm: number | null
  weightKg: number | null
  note: string | null
  status: LeadStatus
  createdAt: string
}
