import type { Acquisition, AnalyticsSummary } from '@/types/analytics'
import type { CoachActivity } from '@/types/coachActivity'
import type { SetLog } from '@/types/training'

/**
 * The numbers on the coach's Panel and Site tabs (website: CommunicationCard, CoachActivityBell, LeadsPage,
 * VisitorsPage, AdminMessagesPage): how they are worded, kept apart from the screens so they can be tested.
 */

const DAY_MS = 86_400_000

/** "45 dk", "3 sa 20 dk", "2 gün 4 sa". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} dk`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} sa ${minutes % 60} dk` : `${hours} sa`
  const days = Math.floor(hours / 24)
  return hours % 24 ? `${days} gün ${hours % 24} sa` : `${days} gün`
}

/** "%40", or a dash when there is nothing to divide by. */
export function percentText(part: number, whole: number): string {
  return whole === 0 ? '—' : `%${Math.round((part * 100) / whole)}`
}

/** Whole days since `iso`, for "12 gün". */
export function daysSince(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY_MS))
}

/** Coarse on purpose: the exact minute does not matter, "2 saat önce" does. */
export function relativeTime(iso: string, now: number): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'şimdi'
  if (minutes < 60) return `${minutes} dk önce`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} saat önce`
  const days = Math.round(hours / 24)
  return days === 1 ? 'dün' : `${days} gün önce`
}

/** "Bench Press 3×10×80 kg · Squat 4×8×100 kg": each exercise's set count and its heaviest set. */
export function summariseSets(sets: readonly SetLog[]): string {
  if (sets.length === 0) return 'Set girilmemiş'
  const byExercise = new Map<string, SetLog[]>()
  for (const set of sets) {
    const name = set.exerciseName || 'Hareket'
    const list = byExercise.get(name)
    if (list) list.push(set)
    else byExercise.set(name, [set])
  }
  return [...byExercise.entries()]
    .map(([name, rows]) => {
      const heaviest = rows.reduce((top, row) => ((row.weightKg ?? 0) > (top.weightKg ?? 0) ? row : top), rows[0]!)
      const load = heaviest.weightKg === null ? 'vücut ağırlığı' : `${String(heaviest.weightKg).replace('.', ',')} kg`
      return `${name} ${rows.length}×${heaviest.reps}×${load}`
    })
    .join(' · ')
}

/** The workouts saved since the coach last opened the list; everything when it was never opened on this phone. */
export function unreadCount(entries: readonly CoachActivity[], seenAt: string | null): number {
  return seenAt ? entries.filter((entry) => entry.recordedAt > seenAt).length : entries.length
}

/** Entries the coach cleared from the list on this phone: the newest {@link limit} are kept. */
export function withHidden(hidden: readonly string[], ids: readonly string[], limit = 300): string[] {
  return [...hidden, ...ids.filter((id) => !hidden.includes(id))].slice(-limit)
}

/** A WhatsApp chat with the number as written ("0555 111 22 33" → 905551112233). */
export function whatsappUrl(phone: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, '').replace(/^0/, '90')}`
}

/** A phone call to the number as written, keeping only what a dialler reads. */
export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, '')}`
}

let regionNames: Intl.DisplayNames | null = null
/** "Türkiye" for "TR"; the code itself where the phone cannot name it. */
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(['tr'], { type: 'region' })
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

export const DEVICE_LABELS: Record<string, string> = { MOBILE: 'Telefon', TABLET: 'Tablet', DESKTOP: 'Bilgisayar' }

/**
 * From a visit to a student: who came, who asked for the free assessment, who signed up. The site's own funnel also
 * counts the package and payment steps; selling stays on the site (Apple's rule), so the app leaves those out. A step
 * larger than the visitors (people who signed up without a counted visit) gets no share rather than "%300".
 */
export function reachSteps(funnel: AnalyticsSummary['funnel']): { label: string; value: number; note: string; share: string }[] {
  const steps = [
    { label: 'Siteye gelen', value: funnel.visitors, note: 'ziyaretçi' },
    { label: 'Ön değerlendirme isteyen', value: funnel.leads, note: 'başvuru' },
    { label: 'Kayıt olan', value: funnel.registrations, note: 'üye' },
  ]
  return steps.map((step) => ({
    ...step,
    share: funnel.visitors > 0 && step.value <= funnel.visitors ? `%${String(Math.round((step.value / funnel.visitors) * 1000) / 10).replace('.', ',')}` : '',
  }))
}

/** "İstanbul, Türkiye", or that it is not known. */
export function placeOf(person: Pick<Acquisition, 'city' | 'region' | 'country'>): string {
  const city = person.city ?? person.region
  const country = person.country ? countryName(person.country) : null
  return [city, country].filter(Boolean).join(', ') || 'Konum bilinmiyor'
}

/** "19 Aralık 2026 · 14:05", Istanbul time like the rest of the coach's dates. */
export function dateTimeText(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
  const time = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Istanbul' })
  return `${day} · ${time}`
}

/** What the test e-mail did, in the coach's words (website: AccountSection's MailSection). */
export function testMailText(result: { delivery: 'SENT' | 'NOT_CONFIGURED' | 'FAILED'; to: string; detail: string | null }): { tone: 'success' | 'warning' | 'error'; text: string } {
  if (result.delivery === 'SENT') {
    return { tone: 'success', text: `E-posta sunucuya iletildi: ${result.to}. Gelen kutuna (ve spam klasörüne) bak; ulaştıysa ayarlar çalışıyor.` }
  }
  if (result.delivery === 'NOT_CONFIGURED') {
    return { tone: 'warning', text: 'Sunucuda e-posta tanımlı değil (MAIL_HOST boş); hiçbir e-posta gönderilmiyor, kodlar yalnızca sunucu günlüğüne yazılıyor.' }
  }
  return {
    tone: 'error',
    text: `Gönderilemedi.${result.detail ? ` Sunucunun yanıtı: ${result.detail}.` : ''} Kullanıcı adı/parola, sunucu adı, port (MAIL_PORT) ve gerekiyorsa MAIL_STARTTLS / MAIL_SSL ayarlarını kontrol et.`,
  }
}
