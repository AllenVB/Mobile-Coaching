import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Card, ErrorText, Loading } from '@/components/ui'
import { countryName, dateTimeText, DEVICE_LABELS, placeOf, reachSteps } from '@/lib/coachInsights'
import { DISPLAY } from '@/lib/fonts'
import { useAcquisitions, useAnalyticsSummary } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { Acquisition, AnalyticsSummary, Count } from '@/types/analytics'

const PERIODS = [
  { value: '7', label: 'Son 7 gün' },
  { value: '30', label: 'Son 30 gün' },
  { value: '90', label: 'Son 90 gün' },
] as const
const numberText = (value: number) => value.toLocaleString('tr-TR')

/**
 * "Ziyaretçiler" (website: VisitorsPage): who comes to the public site and from where, anonymously counted, and the
 * people who left their own details. The site's sales steps (packages, checkout, payments) are left out of the app.
 */
export function Visitors() {
  const [days, setDays] = useState<(typeof PERIODS)[number]['value']>('30')
  const summary = useAnalyticsSummary(Number(days))
  const people = useAcquisitions()
  const data = summary.data
  return (
    <View style={{ gap: space.md }}>
      <Chips label="Dönem" options={PERIODS} value={days} onChange={setDays} />
      {summary.isLoading ? <Loading /> : null}
      {summary.isError ? <ErrorText>Yüklenemedi: {summary.error.message}</ErrorText> : null}
      {data ? (
        <>
          <View style={styles.totals}>
            <Total label="Ziyaretçi" value={data.totals.visitors} hint="Günde bir kez" />
            <Total label="Ziyaret" value={data.totals.visits} hint="Her geliş" />
            <Total label="Sayfa" value={data.totals.pageViews} hint="Açılan sayfa" />
          </View>
          <DailyChart data={data} />
          <Reach data={data} />
          <CountList title="En çok bakılan sayfalar" rows={data.pages} />
          <CountList title="Nereden geliyorlar" rows={data.sources} empty="Henüz ziyaret yok." />
          <CountList
            title="Ülkeler"
            rows={data.countries.map((row) => ({ ...row, label: countryName(row.label) }))}
            empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı (aşağıdaki nota bak).'}
          />
          <CountList title="Şehirler" rows={data.cities} empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı.'} />
          <CountList title="Cihaz" rows={data.devices.map((row) => ({ ...row, label: DEVICE_LABELS[row.label] ?? row.label }))} />
          <CountList title="Tarayıcı" rows={data.browsers} />
          <People people={people.data} loading={people.isLoading} />
          <PrivacyNote geoAvailable={data.geoAvailable} geoSource={data.geoSource ?? null} />
        </>
      ) : null}
    </View>
  )
}

function Total({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.label}>{upper(label)}</Text>
      <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
        {numberText(value)}
      </Text>
      <Text style={styles.small}>{hint}</Text>
    </View>
  )
}

function DailyChart({ data }: { data: AnalyticsSummary }) {
  const max = Math.max(1, ...data.daily.map((day) => day.visitors))
  const first = data.daily[0]?.date
  const last = data.daily[data.daily.length - 1]?.date
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('Günlük ziyaretçi')}</Text>
      <View style={styles.bars} accessibilityLabel={`Günlük ziyaretçi sayısı, ${first ?? ''} ile ${last ?? ''} arası. En yüksek gün ${max} ziyaretçi.`}>
        {data.daily.map((day) => (
          <View key={day.date} style={styles.barSlot}>
            <View style={[styles.bar, { height: `${Math.max(2, (day.visitors / max) * 100)}%` }]} />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        <Text style={styles.small}>{first}</Text>
        <Text style={styles.small}>{last}</Text>
      </View>
    </Card>
  )
}

function Reach({ data }: { data: AnalyticsSummary }) {
  const top = Math.max(1, data.funnel.visitors)
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={styles.title}>{upper('Ziyaretten öğrenciye')}</Text>
        <Text style={styles.small}>İlki ölçülen ziyaretçi, sonrakiler kendi kayıtların (aynı dönemde); oranlar yaklaşıktır. Paket ve ödeme adımları sitede.</Text>
      </View>
      {reachSteps(data.funnel).map((step) => (
        <View key={step.label} style={{ gap: 4 }}>
          <View style={styles.rowLine}>
            <Text style={styles.rowLabel}>{step.label}</Text>
            <Text style={styles.rowValue}>
              {numberText(step.value)} {step.note}
              {step.share ? ` · ${step.share}` : ''}
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(100, (step.value / top) * 100)}%` }]} />
          </View>
        </View>
      ))}
    </Card>
  )
}

function CountList({ title, rows, empty = 'Veri yok.' }: { title: string; rows: Count[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((row) => row.count))
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper(title)}</Text>
      {rows.length === 0 ? <Text style={styles.small}>{empty}</Text> : null}
      {rows.map((row) => (
        <View key={row.label} style={{ gap: 3 }}>
          <View style={styles.rowLine}>
            <Text style={styles.rowLabel} numberOfLines={1}>
              {row.label}
            </Text>
            <Text style={styles.rowValue}>{numberText(row.count)}</Text>
          </View>
          <View style={[styles.track, { height: 4 }]}>
            <View style={[styles.fill, { width: `${(row.count / max) * 100}%`, opacity: 0.7 }]} />
          </View>
        </View>
      ))}
    </Card>
  )
}

function People({ people, loading }: { people: Acquisition[] | undefined; loading: boolean }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{upper('Son başvuranlar ve kayıt olanlar')}</Text>
      <Text style={styles.small}>Formu doldurup ya da hesap açıp kendi bilgisini verenler ve hangi bağlantıdan geldikleri.</Text>
      {loading ? <Loading /> : null}
      {!loading && (people ?? []).length === 0 ? <Text style={styles.small}>Henüz kaynağı kaydedilmiş başvuru ya da kayıt yok.</Text> : null}
      {(people ?? []).map((person) => (
        <Pressable
          key={person.id}
          accessibilityRole="link"
          accessibilityLabel={person.name ?? 'Silinmiş kayıt'}
          onPress={() => router.push(person.kind === 'MEMBER' ? `/ogrenci/${person.subjectId}` : '/basvurular')}
          style={styles.person}
        >
          <Text style={styles.rowLabel}>{person.name ?? 'Silinmiş kayıt'}</Text>
          <Text style={styles.small}>{dateTimeText(person.createdAt)}</Text>
          <Text style={styles.contact}>{[person.email, person.phone].filter(Boolean).join(' · ') || '—'}</Text>
          <View style={styles.chips}>
            <Tag>{person.kind === 'MEMBER' ? 'Üye' : 'Başvuru'}</Tag>
            <Tag>Kaynak: {person.source}</Tag>
            <Tag>{placeOf(person)}</Tag>
          </View>
        </Pressable>
      ))}
    </Card>
  )
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{children}</Text>
    </View>
  )
}

function PrivacyNote({ geoAvailable, geoSource }: { geoAvailable: boolean; geoSource: 'DB-IP' | 'MaxMind' | null }) {
  const lines = [
    'Ziyaretçi bir kimlik değil; her gün değişen, geri çözülemeyen bir değer. Çerez yok, IP adresi saklanmıyor.',
    'Sadece herkese açık sayfalar sayılır; üye ve yönetim alanı ve bu uygulama hiç ölçülmez. İzlenmek istemeyenler ve botlar sayılmaz.',
    'İsim yalnızca formu kendisi dolduranlar için görünür; onlar için hangi bağlantıdan geldikleri ve yaklaşık şehirleri saklanır.',
    geoAvailable || geoSource
      ? 'Konum sunucudaki IP-şehir dosyasından okunuyor; IP adresi hiçbir yere gönderilmiyor ve saklanmıyor.'
      : 'Konum şu an kapalı: sunucuda IP-şehir dosyası kurulu değil (docs/yayin-rehberi.md, "Ziyaretçi istatistikleri").',
    'Ölçümler 400 gün sonra silinir.',
    geoSource === 'DB-IP' ? 'IP Geolocation by DB-IP (CC BY 4.0).' : geoSource === 'MaxMind' ? 'Bu ürün, MaxMind tarafından oluşturulan GeoLite2 verisini içerir.' : null,
  ].filter((line): line is string => line !== null)
  return (
    <View style={styles.note}>
      <Text style={styles.title}>{upper('Neyi sayıyoruz')}</Text>
      {lines.map((line) => (
        <Text key={line} style={styles.noteLine}>
          • {line}
        </Text>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', gap: space.sm },
  total: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md, gap: 2 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  big: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 24, fontWeight: '900' },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 1 },
  barSlot: { flex: 1, flexBasis: 0, minWidth: 0, height: '100%', justifyContent: 'flex-end' },
  bar: { backgroundColor: colors.action, opacity: 0.8, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  rowLabel: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 15 },
  rowValue: { color: colors.textSecondary, fontSize: 15, flexShrink: 0 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.action },
  person: { gap: 3, borderWidth: 1, borderColor: colors.outline, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surfaceElevated },
  contact: { color: colors.textSecondary, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, maxWidth: '100%' },
  tagText: { color: colors.textSecondary, fontSize: 13 },
  note: { gap: space.xs, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: radius.md, padding: space.md },
  noteLine: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
})
