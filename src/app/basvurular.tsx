import { Linking, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading, Pill } from '@/components/ui'
import { dateTimeText, telUrl, whatsappUrl } from '@/lib/coachInsights'
import { confirmAction } from '@/lib/confirm'
import { useDeleteLead, useLeads, useSetLeadStatus } from '@/lib/siteQueries'
import { colors, space } from '@/lib/theme'
import type { Lead } from '@/types/lead'

/**
 * "Başvurular" (website: LeadsPage): free pre-assessment requests from the site's home page: who to call back, what they
 * want, and who is done. No prices or payments here; those stay on the site.
 */
export default function Leads() {
  const leads = useLeads()
  const open = (leads.data ?? []).filter((lead) => lead.status === 'NEW').length
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Body muted>
        Sitedeki ücretsiz ön değerlendirme formundan gelenler. {open > 0 ? `${open} yeni başvuru dönüş bekliyor.` : 'Dönüş bekleyen başvuru yok.'}
      </Body>
      {leads.isLoading ? <Loading /> : null}
      {leads.isError ? <ErrorText>Yüklenemedi: {leads.error.message}</ErrorText> : null}
      {leads.data && leads.data.length === 0 ? <Empty title="Henüz başvuru yok" /> : null}
      {leads.data?.map((lead) => (
        <LeadCard key={lead.id} lead={lead} />
      ))}
    </ScrollView>
  )
}

function LeadCard({ lead }: { lead: Lead }) {
  const setStatus = useSetLeadStatus()
  const remove = useDeleteLead()
  const fresh = lead.status === 'NEW'
  return (
    <Card style={{ gap: space.md, borderColor: fresh ? colors.primary : colors.border }}>
      <View style={styles.top}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <Text style={styles.name}>{lead.fullName}</Text>
          <Text style={styles.small}>{dateTimeText(lead.createdAt)}</Text>
        </View>
        {fresh ? <Pill label="Yeni" tone="primary" /> : null}
      </View>
      <View style={styles.facts}>
        <Info label="Telefon" value={lead.phone} />
        <Info label="E-posta" value={lead.email} wide />
        <Info label="Hedef" value={lead.goal} />
        <Info label="Spor geçmişi" value={lead.level} />
        <Info label="Boy" value={lead.heightCm ? `${lead.heightCm} cm` : null} />
        <Info label="Kilo" value={lead.weightKg ? `${lead.weightKg} kg` : null} />
      </View>
      {lead.note ? <Text style={styles.note}>{lead.note}</Text> : null}
      <View style={styles.actions}>
        <View style={styles.half}>
          <Button label="Ara" variant="secondary" onPress={() => void Linking.openURL(telUrl(lead.phone))} />
        </View>
        <View style={styles.half}>
          <Button label="WhatsApp" variant="secondary" onPress={() => void Linking.openURL(whatsappUrl(lead.phone))} />
        </View>
      </View>
      <Button
        label={fresh ? 'Dönüş yapıldı' : 'Yeniye çevir'}
        variant={fresh ? 'primary' : 'ghost'}
        busy={setStatus.isPending}
        onPress={() => setStatus.mutate({ id: lead.id, status: fresh ? 'CONTACTED' : 'NEW' })}
      />
      <Button
        label="Sil"
        variant="ghost"
        busy={remove.isPending}
        onPress={() => confirmAction('Başvuru silinsin mi?', `${lead.fullName} adlı kişinin başvurusu ve iletişim bilgileri kalıcı olarak silinir.`, 'Sil', () => remove.mutate(lead.id))}
      />
      {setStatus.isError ? <ErrorText>{setStatus.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
    </Card>
  )
}

function Info({ label, value, wide = false }: { label: string; value: string | null; wide?: boolean }) {
  return (
    <View style={[styles.info, wide && { width: '100%' }]}>
      <Text style={styles.small}>{label}</Text>
      <Text style={styles.value}>{value ?? '—'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  small: { color: colors.textMuted, fontSize: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  info: { width: '50%', paddingRight: space.sm, gap: 1 },
  value: { color: colors.textPrimary, fontSize: 14 },
  note: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
})
