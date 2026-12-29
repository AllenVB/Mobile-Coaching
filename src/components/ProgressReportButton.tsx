import { useState } from 'react'
import { View } from 'react-native'

import { Button, ErrorText } from '@/components/ui'
import { useApi } from '@/lib/auth'
import { pdfFileName } from '@/lib/planHtml'
import { buildProgressReport } from '@/lib/progressReport'
import { shareProgressPdf } from '@/lib/sharePlan'
import { space } from '@/lib/theme'
import { todayIso } from '@/lib/workout'
import type { CheckIn } from '@/types/checkIn'
import type { Measurement } from '@/types/measurement'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { TrainingStats, WorkoutLog } from '@/types/training'

/**
 * "İlerleme raporu (PDF)": the last thirty days as a page to share. Everything is read when it is asked for, so the
 * report is up to date and the screen it sits on loads nothing extra. With a `memberId` it is the coach's copy.
 */
export function ProgressReportButton({ memberName, memberId }: { memberName: string; memberId?: string }) {
  const request = useApi()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const base = memberId ? `/api/admin/members/${memberId}` : '/api/member'

  const share = async () => {
    setBusy(true)
    setError(null)
    try {
      const [measurements, monthly, workouts, stats, checkIns] = await Promise.all([
        request<Measurement[]>(`${base}/measurements`),
        request<MonthlyRecord[]>(`${base}/monthly-records`),
        request<WorkoutLog[]>(`${base}/workout-logs`),
        request<TrainingStats>(`${base}/training-stats`),
        request<CheckIn[]>(`${base}/check-ins`),
      ])
      const report = buildProgressReport({
        memberName,
        today: todayIso(),
        measurements: measurements ?? [],
        monthly: monthly ?? [],
        workouts: workouts ?? [],
        stats: stats ?? null,
        checkIns: checkIns ?? [],
      })
      await shareProgressPdf(report, { coach: memberId !== undefined }, pdfFileName('ilerleme', memberName, 'rapor'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Rapor hazırlanamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <Button label="İlerleme raporu (PDF)" variant="secondary" busy={busy} onPress={() => void share()} />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  )
}
