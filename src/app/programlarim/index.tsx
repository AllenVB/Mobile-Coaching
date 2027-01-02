import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { MAX_OWN_PLANS, ownPlanSummary } from '@/lib/ownPlan'
import { useCreateOwnPlan, useOwnPlans } from '@/lib/ownPlanQueries'
import { colors, radius, space } from '@/lib/theme'

/**
 * "Kendi programlarım" (Planlarım → Antrenman): programmes the member writes for themself, next to the coach's plan.
 * Logged like the coach's, so they count on the muscle map and in the progress records; the coach can read them.
 */
export default function MyPrograms() {
  const plans = useOwnPlans()
  const create = useCreateOwnPlan()
  const [name, setName] = useState('')
  const full = (plans.data?.length ?? 0) >= MAX_OWN_PLANS

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    create.mutate(trimmed, {
      onSuccess: (plan) => {
        setName('')
        router.push({ pathname: '/programlarim/[planId]', params: { planId: plan.id } })
      },
    })
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={plans.isRefetching} onRefresh={() => void plans.refetch()} />}
      >
        <Body muted>
          Koçunun programının yanında kendi programlarını da yazabilirsin. Kaydettiğin antrenmanlar kas haritanda ve gelişim
          kayıtlarında görünür; koçun da bu programları görebilir.
        </Body>

        <Card style={{ gap: space.md }}>
          <Field label="Yeni program" placeholder="örn. Evde tüm vücut" value={name} onChangeText={setName} maxLength={120} returnKeyType="done" onSubmitEditing={submit} />
          {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
          {full ? <Body muted>En fazla {MAX_OWN_PLANS} programın olabilir; yenisi için birini sil.</Body> : null}
          <Button label="Programı oluştur" onPress={submit} busy={create.isPending} disabled={!name.trim() || full} />
        </Card>

        {plans.isLoading ? <Loading /> : null}
        {plans.isError ? <ErrorText>{plans.error.message}</ErrorText> : null}
        {plans.data?.length === 0 ? <Empty title="Henüz kendi programın yok">Bir ad yazıp oluştur; günlerini ve hareketlerini sonra eklersin.</Empty> : null}
        {plans.data?.map((plan) => (
          <Pressable
            key={plan.id}
            accessibilityRole="button"
            accessibilityLabel={`${plan.name} programını aç`}
            onPress={() => router.push({ pathname: '/programlarim/[planId]', params: { planId: plan.id } })}
            style={({ pressed }) => [styles.plan, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.icon}>
              <Icon name="pencil" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
              <Text style={styles.name} numberOfLines={2}>
                {plan.name}
              </Text>
              <Text style={styles.muted}>{ownPlanSummary(plan)}</Text>
            </View>
            <Icon name="chevronRight" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderColor: colors.outline, borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 15 },
})
