import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { TodayAgendaCard } from '@/components/appointments'
import { ActivityBell, CommunicationCard } from '@/components/coachPanel'
import { Icon, type IconName } from '@/components/icons'
import { Text } from '@/components/Text'
import { Empty, ErrorText, Eyebrow, Loading, Title } from '@/components/ui'
import { attentionRoute, severityTone, studentRoute } from '@/lib/attentionLinks'
import { useAttention, useDashboard, useReplyQueue } from '@/lib/coachQueries'
import { DISPLAY } from '@/lib/fonts'
import { longDate } from '@/lib/profileForm'
import { useStudents } from '@/lib/queries'
import { useRefreshAll } from '@/lib/refresh'
import { useLeads } from '@/lib/siteQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { Member } from '@/types/member'

/** More than this pushes everything else off the screen. */
const ATTENTION_SHOWN = 6

const TONES = { error: colors.error, warning: colors.warning, muted: colors.textSecondary } as const

/**
 * The coach's panel: first "Dikkat", the students ranked by what needs the coach today, and the reply queue; then the
 * numbers, today's appointments, the tools, and who asked for their account to be deleted or waits for approval.
 */
export default function Panel() {
  const dashboard = useDashboard()
  const attention = useAttention()
  const students = useStudents()
  const leads = useLeads()
  const newLeads = (leads.data ?? []).filter((lead) => lead.status === 'NEW').length
  const deletions = (students.data ?? []).filter((member) => member.deletionRequestedAt)
  const { refreshing, refresh } = useRefreshAll()
  const attentionItems = attention.data?.items ?? []
  const [allAttention, setAllAttention] = useState(false)
  // Null on a server from before the queue: the panel then lists who waits for a message, as it used to.
  const queue = useReplyQueue()
  const waiting = queue.data ? queue.data.length : null

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl tintColor={colors.primary} refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: space.xs }}>
            <Eyebrow>Koç</Eyebrow>
            <Title>Panel</Title>
          </View>
          <ActivityBell />
        </View>

        <Section title="Dikkat">
          {attention.isLoading ? <Loading /> : null}
          {attention.isError ? <ErrorText>{attention.error.message}</ErrorText> : null}
          {attention.data?.items.length === 0 ? <Empty title="Her şey yolunda">Bugün ilgilenmen gereken bir öğrenci yok.</Empty> : null}
          {(allAttention ? attentionItems : attentionItems.slice(0, ATTENTION_SHOWN)).map((item) => (
            <View key={item.memberId} style={styles.attention}>
              <Pressable accessibilityRole="link" onPress={() => router.push(studentRoute(item.memberId))}>
                <Text style={styles.name}>{item.fullName}</Text>
              </Pressable>
              <View style={styles.reasons}>
                {[...item.reasons]
                  .sort((a, b) => b.severity - a.severity)
                  .map((reason) => {
                    const color = TONES[severityTone(reason.severity)]
                    return (
                      <Pressable
                        key={reason.code}
                        accessibilityRole="link"
                        accessibilityLabel={`${item.fullName}: ${reason.label}`}
                        onPress={() => router.push(attentionRoute(reason.code, item.memberId))}
                        style={[styles.reason, { borderColor: color }]}
                      >
                        <Text style={[styles.reasonText, { color }]}>{reason.label}</Text>
                      </Pressable>
                    )
                  })}
              </View>
            </View>
          ))}
          {attentionItems.length > ATTENTION_SHOWN ? (
            <Pressable accessibilityRole="button" onPress={() => setAllAttention(!allAttention)} hitSlop={6}>
              <Text style={styles.more}>{allAttention ? 'Daha az göster' : `Tümünü göster (${attentionItems.length})`}</Text>
            </Pressable>
          ) : null}
        </Section>

        {waiting !== null && waiting > 0 ? (
          <LinkCard icon="chat" title={`Yanıt sırası (${waiting})`} detail="Mesaj, haftalık not ve form videoları: yanıtla, sıradakine geç" onPress={() => router.push('/yanit-sirasi')} />
        ) : null}

        {dashboard.isLoading ? <Loading /> : null}
        {dashboard.isError ? <ErrorText>{dashboard.error.message}</ErrorText> : null}
        {dashboard.data ? (
          <View style={styles.stats}>
            <Stat value={dashboard.data.activeMembers} label="Aktif öğrenci" />
            <Stat value={dashboard.data.totalMembers} label="Toplam" />
            <Stat value={waiting ?? dashboard.data.awaitingReply.length} label="Yanıt bekleyen" highlight={(waiting ?? dashboard.data.awaitingReply.length) > 0} />
          </View>
        ) : null}

        <TodayAgendaCard />
        <CommunicationCard />

        <LinkCard icon="chart" title="Haftalık rapor" detail="Her öğrencinin haftası: antrenman, takip, kilo, rekorlar" onPress={() => router.push('/rapor')} />
        <LinkCard icon="trendingUp" title="1RM takibi" detail="Kim güçleniyor, kim geriliyor: her öğrencinin hareketleri grafikle" onPress={() => router.push('/guc')} />
        <LinkCard icon="calendar" title="Randevular" detail="Görüşme saati aç, alınan saatlere bağlantı ekle" onPress={() => router.push('/randevular')} />
        <LinkCard
          icon="users"
          title={newLeads > 0 ? `Başvurular (${newLeads} yeni)` : 'Başvurular'}
          detail="Sitedeki ön değerlendirme formundan gelenler: ara, WhatsApp, dönüş yapıldı"
          onPress={() => router.push('/basvurular')}
        />

        {deletions.length > 0 ? (
          <Section title="Hesap silme talepleri">
            {deletions.map((member) => (
              <Row
                key={member.id}
                title={member.fullName}
                detail={`${longDate(member.deletionRequestedAt!)} tarihinde istedi. Dosyasından (Bilgiler → Üyeliği sil) silebilirsin.`}
                tone="error"
                onPress={() => router.push(studentRoute(member.id, 'bilgiler'))}
              />
            ))}
          </Section>
        ) : null}

        {waiting === null && dashboard.data && dashboard.data.awaitingReply.length > 0 ? (
          <Section title="Mesajına yanıt bekleyenler">
            {dashboard.data.awaitingReply.map((member) => (
              <MemberRow key={member.id} member={member} onPress={() => router.push(`/sohbet/${member.id}`)} />
            ))}
          </Section>
        ) : null}

        {dashboard.data && dashboard.data.pendingMembers.length > 0 ? (
          <Section title="Onay bekleyenler">
            {dashboard.data.pendingMembers.map((member) => (
              <MemberRow key={member.id} member={member} onPress={() => router.push(studentRoute(member.id))} />
            ))}
          </Section>
        ) : null}

        {dashboard.data && dashboard.data.staleMembers.length > 0 ? (
          <Section title={`${dashboard.data.staleAfterDays} gündür kilo ya da ölçü girmeyenler`}>
            {dashboard.data.staleMembers.map((member) => (
              <MemberRow key={member.id} member={member} onPress={() => router.push(studentRoute(member.id, 'olcum'))} />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

/** A row that opens another screen: an icon in a soft square, a title and a line under it. */
function LinkCard({ icon, title, detail, onPress }: { icon: IconName; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.report, pressed && { opacity: 0.85 }]}>
      <View style={styles.reportIcon}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
        <Text style={styles.name}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <Icon name="chevronRight" size={18} color={colors.textMuted} />
    </Pressable>
  )
}

function Stat({ value, label, highlight = false }: { value: number; label: string; highlight?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, highlight && { color: colors.primary }]}>{value}</Text>
      <Text style={styles.statLabel}>{upper(label)}</Text>
    </View>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section}>{upper(title)}</Text>
      {children}
    </View>
  )
}

function Row({ title, detail, tone, onPress }: { title: string; detail: string; tone: 'error' | 'muted'; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={title} onPress={onPress} style={[styles.row, tone === 'error' && { borderColor: 'rgba(180, 35, 24, 0.45)' }]}>
      <Text style={styles.name}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
    </Pressable>
  )
}

function MemberRow({ member, onPress }: { member: Member; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={member.fullName} onPress={onPress} style={styles.row}>
      <Text style={styles.name}>{member.fullName}</Text>
      <Text style={styles.detail}>{member.email}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md, gap: 2 },
  statValue: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 24, fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  section: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  attention: { gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  reason: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 5, maxWidth: '100%' },
  reasonText: { fontSize: 13, fontWeight: '700' },
  row: { gap: 2, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  detail: { color: colors.textSecondary, fontSize: 15 },
  more: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  report: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  reportIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
})
