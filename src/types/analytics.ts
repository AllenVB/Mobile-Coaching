/**
 * The public site's visitor counts and the people who left their details (s2000Coaching → frontend/src/api/analyticsApi.ts,
 * which defines these beside its hooks). Anonymous counting: no names, no addresses.
 */
export interface Count {
  label: string
  count: number
}

export interface AnalyticsSummary {
  days: number
  from: string
  to: string
  geoAvailable: boolean
  /** Whose IP-to-city data is in use, for the attribution its licence asks for; null without a database. */
  geoSource?: 'DB-IP' | 'MaxMind' | null
  totals: { visitors: number; visits: number; pageViews: number }
  daily: { date: string; visitors: number; pageViews: number }[]
  pages: Count[]
  sources: Count[]
  countries: Count[]
  cities: Count[]
  devices: Count[]
  browsers: Count[]
  funnel: {
    visitors: number
    viewedPackages: number
    addedPackage: number
    openedCheckout: number
    leads: number
    registrations: number
    paidOrders: number
  }
}

export interface Acquisition {
  id: string
  kind: 'LEAD' | 'MEMBER'
  subjectId: string
  name: string | null
  email: string | null
  phone: string | null
  status: string | null
  paid: boolean
  source: string
  landingPath: string | null
  country: string | null
  region: string | null
  city: string | null
  createdAt: string
}
