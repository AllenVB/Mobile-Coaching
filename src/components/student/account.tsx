import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Muted, Section } from '@/components/student/parts'
import { Text } from '@/components/Text'
import { Body, Button, ErrorText, Field, Row } from '@/components/ui'
import {
  useCompleteRegistration,
  useDeleteMembership,
  useDeleteStudent,
  useGrantMembership,
  useResendCode,
  useSetStudentPassword,
  useStudentMemberships,
  useStudentQuestionnaire,
} from '@/lib/coachQueries'
import { confirmAction } from '@/lib/confirm'
import { PASSWORD_RULES, PASSWORD_RULES_MESSAGE, isStrongPassword } from '@/lib/password'
import { longDate } from '@/lib/profileForm'
import { upper } from '@/lib/text'
import { daysLeftText, mailDeliveryNotice, validateGrant, verificationCode } from '@/lib/studentAdmin'
import { colors, radius, space } from '@/lib/theme'
import type { Member, MailDelivery } from '@/types/member'
import { EQUIPMENT, GOALS } from '@/types/questionnaire'

const TONE = { success: colors.success, warning: colors.warning, error: colors.error }

/** Says whether a mailed code left, and what to do when it did not (website: MailDeliveryNotice). */
export function MailNotice({ delivery }: { delivery: MailDelivery }) {
  const notice = mailDeliveryNotice(delivery)
  return <Text style={[styles.notice, { color: TONE[notice.tone], borderColor: TONE[notice.tone] }]}>{notice.text}</Text>
}

/**
 * Until the student confirms the mailed code (website: PendingVerificationCard). The student can type it in the app
 * themselves; when they pass it on, the coach finishes it here. `firstDelivery` is how the invitation went when the
 * student was just created.
 */
export function PendingVerificationCard({ memberId, firstDelivery }: { memberId: string; firstDelivery: MailDelivery | null }) {
  const [code, setCode] = useState('')
  const complete = useCompleteRegistration(memberId)
  const resend = useResendCode(memberId)
  const delivery = resend.data?.delivery ?? firstDelivery
  const valid = verificationCode(code)
  return (
    <View style={styles.pending}>
      <Text style={styles.heading}>{upper('Üyelik onayı bekleniyor')}</Text>
      <Muted>Öğrenci e-postasındaki 6 haneli kodu kendisi girebilir; kodu sana ilettiyse buradan da tamamlayabilirsin.</Muted>
      {delivery ? <MailNotice delivery={delivery} /> : null}
      <Field label="Onay kodu" keyboardType="number-pad" maxLength={6} placeholder="000000" value={code} onChangeText={(text) => setCode(text.replace(/\D/g, ''))} />
      {complete.isError ? <ErrorText>{complete.error.message}</ErrorText> : null}
      <Button
        label="Üyeliği tamamla"
        disabled={!valid}
        busy={complete.isPending}
        onPress={() => {
          resend.reset()
          if (valid) complete.mutate(valid, { onSuccess: () => setCode('') })
        }}
      />
      <Button
        label="Kodu tekrar gönder"
        variant="ghost"
        busy={resend.isPending}
        onPress={() => {
          complete.reset()
          resend.mutate()
        }}
      />
      {resend.isError ? <ErrorText>{resend.error.message}</ErrorText> : null}
    </View>
  )
}

/**
 * The coach choosing a password for a student who forgot theirs or has none (website: SetPasswordCard). Never shown
 * back, only replaced; the student's open sessions end.
 */
export function SetPasswordCard({ memberId, hasPassword }: { memberId: string; hasPassword: boolean }) {
  const setPassword = useSetStudentPassword(memberId)
  const [value, setValue] = useState('')
  const strong = isStrongPassword(value)
  return (
    <Section title="Şifre">
      <Muted>
        {hasPassword ? 'Öğrencinin şifresi var; göremezsin, yalnızca yenisini belirleyebilirsin.' : 'Öğrencinin henüz şifresi yok; e-posta koduyla giriyor.'} Belirlediğinde
        öğrencinin açık oturumları kapanır; yeni şifreyi ona kendin ilet.
      </Muted>
      <Field label="Yeni şifre" autoCapitalize="none" autoCorrect={false} maxLength={64} value={value} onChangeText={(text) => (setPassword.reset(), setValue(text))} />
      {value.length > 0 && !strong ? (
        <View style={{ gap: 2 }}>
          {PASSWORD_RULES.map((rule) => (
            <Text key={rule.id} style={[styles.rule, { color: rule.test(value) ? colors.success : colors.textMuted }]}>
              {rule.test(value) ? '✓' : '·'} {rule.label}
            </Text>
          ))}
        </View>
      ) : null}
      {setPassword.isError ? <ErrorText>{setPassword.error.message}</ErrorText> : null}
      {setPassword.isSuccess ? <Text style={[styles.rule, { color: colors.success }]}>Şifre belirlendi; öğrencinin oturumları kapandı.</Text> : null}
      <Button
        label="Şifreyi belirle"
        variant="secondary"
        disabled={!strong}
        busy={setPassword.isPending}
        onPress={() => (strong ? setPassword.mutate(value, { onSuccess: () => setValue('') }) : setPassword.reset())}
      />
      {!strong && value.length > 0 ? null : <Muted>{PASSWORD_RULES_MESSAGE}</Muted>}
    </Section>
  )
}

/** The starting questionnaire, with any "yes" health answers spelled out (website: MemberQuestionnaireCard). */
export function QuestionnaireCard({ memberId }: { memberId: string }) {
  const { data } = useStudentQuestionnaire(memberId)
  if (!data) return null
  const answers = data.answers
  if (!answers) {
    return (
      <Section title="Sağlık anketi">
        <Muted>Öğrenci başlangıç anketini henüz doldurmadı.</Muted>
      </Section>
    )
  }
  const flagged = data.questions.filter((_question, index) => answers.parq[index])
  return (
    <Section title="Sağlık anketi">
      <Muted>{longDate(answers.completedAt)} tarihinde dolduruldu.</Muted>
      {answers.needsMedicalClearance ? (
        <View style={styles.flagged}>
          <Text style={[styles.rule, { color: colors.error, fontWeight: '800' }]}>Doktor onayı önerilir — "evet" yanıtlanan sorular:</Text>
          {flagged.map((question) => (
            <Text key={question} style={styles.bullet}>
              • {question}
            </Text>
          ))}
        </View>
      ) : (
        <Text style={[styles.rule, { color: colors.success }]}>Tüm sağlık sorularına "hayır" yanıtı verildi.</Text>
      )}
      <Row label="Hedef" value={GOALS.find((goal) => goal.value === answers.goal)?.label ?? answers.goal} />
      <Row label="Haftada" value={`${answers.trainingDaysPerWeek} gün`} />
      <Row label="Ortam" value={EQUIPMENT.find((item) => item.value === answers.equipment)?.label ?? answers.equipment} />
      {answers.injuries ? <Body muted>Not: {answers.injuries}</Body> : null}
    </Section>
  )
}

/**
 * The periods the student has paid for (website: MemberMembershipsCard). A confirmed order on the site adds one by
 * itself; this is for money that came some other way. Prices and orders stay on the site.
 */
export function MembershipsCard({ memberId }: { memberId: string }) {
  const memberships = useStudentMemberships(memberId)
  const grant = useGrantMembership(memberId)
  const remove = useDeleteMembership(memberId)
  const [label, setLabel] = useState('')
  const [months, setMonths] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const list = memberships.data ?? []
  return (
    <Section title="Üyelik süresi">
      {memberships.isSuccess && list.length === 0 ? <Muted>Henüz bir üyelik yok. Sitede onaylanan bir sipariş otomatik ekler.</Muted> : null}
      {list.map((membership) => {
        const left = daysLeftText(membership.daysLeft)
        return (
          <View key={membership.id} style={styles.membership}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
              <Text style={styles.title}>{membership.label}</Text>
              <Text style={styles.rule}>
                {longDate(membership.startsOn)} – {longDate(membership.endsOn)}
                {membership.orderNumber ? ` · ${membership.orderNumber}` : ' · elle eklendi'}
              </Text>
              <Text style={[styles.rule, { color: TONE[left.tone], fontWeight: '700' }]}>{left.text}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${membership.label} kaydını sil`}
              hitSlop={8}
              onPress={() => confirmAction('Üyelik kaydı silinsin mi?', `${membership.label} kaydı silinir.`, 'Sil', () => remove.mutate(membership.id))}
            >
              <Icon name="trash" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        )
      })}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <Field label="Elle ekle (nakit vb.)" placeholder="Örn: 3 aylık koçluk — nakit" maxLength={200} value={label} onChangeText={setLabel} />
      <Field label="Süre (ay)" keyboardType="number-pad" maxLength={2} value={months} onChangeText={setMonths} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {grant.isError ? <ErrorText>{grant.error.message}</ErrorText> : null}
      <Button
        label="Ekle"
        variant="secondary"
        busy={grant.isPending}
        onPress={() => {
          const result = validateGrant(label, months)
          setError(result.error)
          if (result.body) grant.mutate(result.body, { onSuccess: () => setLabel('') })
        }}
      />
      <Muted>Yeni dönem, öncekinin bitmemişse bitiminden başlar; erken yenileme gün kaybettirmez.</Muted>
    </Section>
  )
}

/** Deleting the student's account, after a confirmation that names them (website: "Üyeliği Sil"). */
export function DeleteStudentCard({ member }: { member: Member }) {
  const remove = useDeleteStudent(member.id)
  return (
    <View style={styles.danger}>
      <Text style={styles.heading}>{upper('Üyeliği sil')}</Text>
      <Muted>Öğrencinin oturumları, bekleyen onay kodları ve koç notları da silinir. Bu işlem geri alınamaz.</Muted>
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <Button
        label="Öğrenciyi sil"
        variant="dangerOutline"
        busy={remove.isPending}
        onPress={() =>
          confirmAction('Öğrenci silinsin mi?', `${member.fullName} (${member.email}) silinir. Bu işlem geri alınamaz.`, 'Evet, sil', () =>
            remove.mutate(undefined, { onSuccess: () => router.replace('/koc/ogrenciler') }),
          )
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  title: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  rule: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  bullet: { color: colors.textPrimary, fontSize: 13, lineHeight: 18 },
  notice: { fontSize: 12, lineHeight: 17, borderWidth: 1, borderRadius: radius.md, padding: space.md },
  pending: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(246, 182, 60, 0.4)', backgroundColor: 'rgba(246, 182, 60, 0.05)', borderRadius: radius.lg, padding: space.lg },
  flagged: { gap: 4, borderWidth: 1, borderColor: 'rgba(255, 90, 90, 0.4)', borderRadius: radius.md, padding: space.md },
  membership: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: space.sm },
  danger: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(255, 90, 90, 0.3)', borderRadius: radius.lg, padding: space.lg, backgroundColor: colors.surface },
})
