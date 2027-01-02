import { useEffect, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field } from '@/components/ui'
import { useSetReminders } from '@/lib/accountQueries'
import { useApi, useAuth, useMemberSession } from '@/lib/auth'
import { biometricEnabled, biometricName, forgetBiometricLogin } from '@/lib/biometric'
import { api } from '@/lib/client'
import { applyReminders, phoneFeaturesAvailable, pushSupported, pushTokenOnThisPhone, readReminderSettings, turnOffPush, turnOnPush } from '@/lib/phone'
import { readStepsSetting, requestStepsAccess, setStepsEnabled, stepsAvailable, syncSteps } from '@/lib/stepsSync'
import { DEFAULT_REMINDERS, WEEKDAYS, isTime, type ReminderSettings } from '@/lib/reminders'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/**
 * "Bildirimler ve hatırlatmalar" (Profil): notifications on this phone, the reminders it gives by itself, step import,
 * Face ID / fingerprint sign-in, and for members the reminder e-mails the server sends. All optional.
 */
export default function ThisPhone() {
  const { session } = useAuth()
  if (!session) return null
  const isMember = session.role === 'member'
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {phoneFeaturesAvailable ? (
        <>
          <PushCard token={session.token} role={session.role} />
          {isMember ? <RemindersCard /> : null}
          {isMember ? <StepsCard token={session.token} /> : null}
          <BiometricCard />
        </>
      ) : (
        <Card>
          <Body muted>Telefon bildirimleri, hatırlatmalar, adım aktarımı ve Face ID yalnızca telefondaki uygulamada çalışır.</Body>
        </Card>
      )}
      {isMember ? <EmailReminders /> : null}
    </ScrollView>
  )
}

function Heading({ children }: { children: string }) {
  return <Text style={styles.heading}>{upper(children)}</Text>
}

function ToggleRow({ title, text, value, onChange, disabled }: { title: string; text: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
        <Heading>{title}</Heading>
        <Body muted>{text}</Body>
      </View>
      <Switch accessibilityLabel={title} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: colors.action, false: colors.surfaceHigh }} thumbColor={colors.textPrimary} />
    </View>
  )
}

function PushCard({ token, role }: { token: string; role: 'member' | 'coach' }) {
  const request = useApi()
  const [supported, setSupported] = useState<boolean | null>(null)
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    pushSupported(api, token, role)
      .then(setSupported)
      .catch(() => setSupported(false))
    pushTokenOnThisPhone().then((saved) => setOn(Boolean(saved)))
  }, [token, role])

  const toggle = async (next: boolean) => {
    setBusy(true)
    setError(null)
    try {
      if (next) await turnOnPush(request, token, role)
      else await turnOffPush(request, token, role)
      setOn(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ayar değiştirilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space.md }}>
      <ToggleRow
        title="Bildirimler"
        text={
          supported === false
            ? 'Bu telefon için bildirimler henüz açılmadı.'
            : role === 'coach'
              ? 'Öğrenci yazınca, takip gönderince, form videosu yollayınca ya da randevu alınca telefonuna bildirim gelir.'
              : 'Koçun yazınca, programın gelince ve takip yanıtlanınca telefonuna bildirim gelir.'
        }
        value={on}
        disabled={busy || supported !== true}
        onChange={(next) => void toggle(next)}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}

function StepsCard({ token }: { token: string }) {
  const request = useApi()
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    readStepsSetting().then((setting) => setOn(setting.enabled)).catch(() => undefined)
  }, [])

  const toggle = async (next: boolean) => {
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      if (!next) {
        await setStepsEnabled(false)
        setOn(false)
        return
      }
      const { available, reason } = await stepsAvailable()
      if (!available) throw new Error(reason)
      if (!(await requestStepsAccess())) throw new Error('Adımlarını okumak için izin verilmedi.')
      await setStepsEnabled(true)
      setOn(true)
      const changed = await syncSteps(request, token, true)
      setNote(changed === null ? null : `Son 7 günün adımları aktarıldı (${changed} gün güncellendi).`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Adımlar okunamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card style={{ gap: space.md }}>
      <ToggleRow
        title="Adımlarımı telefondan al"
        text={`${Platform.OS === 'ios' ? 'Apple Sağlık' : 'Health Connect'}'ten yalnızca günlük adım sayın okunur; uygulama her açıldığında (en fazla yarım saatte bir) son 7 gün kaydına yazılır. Elle yazdığın kardiyo dakikalarına dokunulmaz.`}
        value={on}
        disabled={busy}
        onChange={(next) => void toggle(next)}
      />
      {note ? <Text style={styles.success}>{note}</Text> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}

function BiometricCard() {
  const [state, setState] = useState<{ name: string; enabled: boolean } | null>(null)
  useEffect(() => {
    Promise.all([biometricName(), biometricEnabled()])
      .then(([name, enabled]) => setState({ name, enabled }))
      .catch(() => setState(null))
  }, [])
  if (!state) return null
  return (
    <Card style={{ gap: space.md }}>
      <Heading>{`${state.name} ile giriş`}</Heading>
      {state.enabled ? (
        <>
          <Body muted>Açık. Giriş ekranında şifre yerine {state.name} istenir.</Body>
          <Button
            label="Kapat"
            variant="secondary"
            onPress={() => void forgetBiometricLogin().then(() => setState({ ...state, enabled: false }))}
          />
        </>
      ) : (
        <Body muted>Kapalı. Bir dahaki şifreli girişinde açmak isteyip istemediğin sorulur.</Body>
      )}
    </Card>
  )
}

function RemindersCard() {
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_REMINDERS)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    readReminderSettings().then(setSettings).catch(() => undefined)
  }, [])

  const save = async () => {
    setError(null)
    setSaved(false)
    if (![settings.workout.time, settings.meal.time, settings.water.time].every(isTime)) {
      setError('Saatleri SS:DD olarak yaz (örn. 07:30).')
      return
    }
    if (settings.workout.enabled && settings.workout.days.length === 0) {
      setError('Antrenman hatırlatması için en az bir gün seç.')
      return
    }
    setBusy(true)
    try {
      await applyReminders(settings)
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Hatırlatmalar kaydedilemedi.')
    } finally {
      setBusy(false)
    }
  }

  const toggleDay = (day: number) => {
    const days = settings.workout.days.includes(day) ? settings.workout.days.filter((d) => d !== day) : [...settings.workout.days, day].sort()
    setSettings({ ...settings, workout: { ...settings.workout, days } })
  }

  return (
    <Card style={{ gap: space.lg }}>
      <Heading>Hatırlatmalar</Heading>
      <Body muted>Bunları sunucu değil telefonun kendisi verir; dokununca ilgili sayfa açılır.</Body>

      <ToggleRow title="Antrenman" text="Seçtiğin günlerde, seçtiğin saatte." value={settings.workout.enabled} onChange={(enabled) => setSettings({ ...settings, workout: { ...settings.workout, enabled } })} />
      {settings.workout.enabled ? (
        <View style={{ gap: space.md }}>
          <View style={styles.days}>
            {WEEKDAYS.map((day) => (
              <Text
                key={day.value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: settings.workout.days.includes(day.value) }}
                onPress={() => toggleDay(day.value)}
                style={[styles.day, settings.workout.days.includes(day.value) && styles.daySelected]}
              >
                {day.label}
              </Text>
            ))}
          </View>
          <Field label="Saat" value={settings.workout.time} maxLength={5} keyboardType="numbers-and-punctuation" onChangeText={(time) => setSettings({ ...settings, workout: { ...settings.workout, time } })} />
        </View>
      ) : null}

      <ToggleRow title="Öğünler" text="Her gün, öğün fotoğraflarını eklemen için." value={settings.meal.enabled} onChange={(enabled) => setSettings({ ...settings, meal: { ...settings.meal, enabled } })} />
      {settings.meal.enabled ? (
        <Field label="Saat" value={settings.meal.time} maxLength={5} keyboardType="numbers-and-punctuation" onChangeText={(time) => setSettings({ ...settings, meal: { ...settings.meal, time } })} />
      ) : null}

      <ToggleRow title="Su" text="Her gün, seçtiğin saatte." value={settings.water.enabled} onChange={(enabled) => setSettings({ ...settings, water: { ...settings.water, enabled } })} />
      {settings.water.enabled ? (
        <Field label="Saat" value={settings.water.time} maxLength={5} keyboardType="numbers-and-punctuation" onChangeText={(time) => setSettings({ ...settings, water: { ...settings.water, time } })} />
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}
      {saved ? <Text style={styles.success}>Hatırlatmalar kaydedildi.</Text> : null}
      <Button label="Kaydet" busy={busy} onPress={() => void save()} />
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  day: {
    minWidth: 44,
    textAlign: 'center',
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.outline, backgroundColor: colors.surfaceElevated,
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    overflow: 'hidden',
  },
  daySelected: { borderColor: colors.textPrimary, color: colors.canvas, backgroundColor: colors.textPrimary },
  success: { color: colors.success, fontSize: 15 },
})

/** The reminder e-mails the server sends (renewal, weekly check-in, measurement day); kept with the member, not the phone. */
function EmailReminders() {
  const session = useMemberSession()
  const reminders = useSetReminders()
  if (!session) return null
  const enabled = reminders.isPending ? reminders.variables : session.member.remindersEnabled
  return (
    <Card style={{ gap: space.md }}>
      <ToggleRow
        title="E-posta hatırlatmaları"
        text="Üyelik yenileme, haftalık takip ve ölçüm günü için e-posta."
        value={enabled}
        disabled={reminders.isPending}
        onChange={(next) => reminders.mutate(next)}
      />
      {reminders.isError ? <ErrorText>{reminders.error.message}</ErrorText> : null}
    </Card>
  )
}
