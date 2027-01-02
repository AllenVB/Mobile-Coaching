import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Body, Card, Field, Segmented } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import {
  ACTIVITY_LEVELS,
  BODY_LIMITS,
  GOALS,
  ONE_REP_MAX_LIMITS,
  PERCENT_TABLE,
  PROTEIN_GOALS,
  bodyMassIndex,
  estimateCalories,
  oneRepMaxFormulas,
  plateWeight,
  proteinRange,
  readInRange,
  type Sex,
} from '@/lib/calculators'
import { DISPLAY } from '@/lib/fonts'
import { amountText } from '@/lib/home'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

const SECTIONS = [
  { value: 'kalori', label: 'Kalori' },
  { value: 'protein', label: 'Protein' },
  { value: '1rm', label: '1RM' },
] as const

type Section = (typeof SECTIONS)[number]['value']

const SEXES: { value: Sex; label: string }[] = [
  { value: 'MALE', label: 'Erkek' },
  { value: 'FEMALE', label: 'Kadın' },
]

/** What a typed figure gives, and the line under the box when it is out of bounds. */
function useFigure(initial: string, min: number, max: number, unit: string) {
  const [text, setText] = useState(initial)
  const value = readInRange(text, min, max)
  return {
    text,
    setText,
    value: typeof value === 'number' ? value : null,
    error: value === 'invalid' ? `${amountText(min)}–${amountText(max)}${unit} arası bir sayı yaz.` : null,
  }
}

/**
 * "Hesapla" (from Ana Menü): the website's calculators with the member's own figures filled in. Daily calories and
 * body-mass index, daily protein, and a one-rep max with its training percentages. Nothing typed here is saved.
 */
export default function Calculators() {
  const member = useMemberSession()?.member
  const [section, setSection] = useState<Section>('kalori')
  const [sex, setSex] = useState<Sex>(member?.gender === 'FEMALE' ? 'FEMALE' : 'MALE')
  const age = useFigure(member?.age ? String(member.age) : '', BODY_LIMITS.age.min, BODY_LIMITS.age.max, '')
  const height = useFigure(member?.heightCm ? String(member.heightCm) : '', BODY_LIMITS.height.min, BODY_LIMITS.height.max, ' cm')
  const weight = useFigure(member?.weightKg ? amountText(member.weightKg) : '', BODY_LIMITS.weight.min, BODY_LIMITS.weight.max, ' kg')

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Segmented options={[...SECTIONS]} value={section} onChange={setSection} />
        {section !== '1rm' ? (
          <Card style={{ gap: space.md }}>
            <Text style={styles.heading}>{upper('Bilgilerin')}</Text>
            {section === 'kalori' ? (
              <>
                <Segmented options={SEXES} value={sex} onChange={setSex} />
                <View style={styles.row}>
                  <View style={styles.cell}>
                    <Field label="Yaş" value={age.text} onChangeText={age.setText} error={age.error} keyboardType="number-pad" maxLength={3} placeholder="28" />
                  </View>
                  <View style={styles.cell}>
                    <Field label="Boy (cm)" value={height.text} onChangeText={height.setText} error={height.error} keyboardType="decimal-pad" maxLength={5} placeholder="178" />
                  </View>
                </View>
              </>
            ) : null}
            <Field label="Kilo (kg)" value={weight.text} onChangeText={weight.setText} error={weight.error} keyboardType="decimal-pad" maxLength={5} placeholder="78,5" />
            <Text style={styles.small}>Profilindeki bilgilerle dolduruldu; değiştirmen kaydedilmez.</Text>
          </Card>
        ) : null}

        {section === 'kalori' ? <CaloriesSection sex={sex} age={age.value} heightCm={height.value} weightKg={weight.value} /> : null}
        {section === 'protein' ? <ProteinSection weightKg={weight.value} /> : null}
        {section === '1rm' ? <OneRepMaxSection /> : null}

        <Text style={styles.small}>
          Sonuçlar genel formüllere dayanan tahminlerdir; tıbbi tavsiye değildir. Planın koçunun önerisine göre kalır; bir sağlık sorunun varsa
          değişiklikten önce doktoruna danış.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function CaloriesSection({ sex, age, heightCm, weightKg }: { sex: Sex; age: number | null; heightCm: number | null; weightKg: number | null }) {
  const [activityValue, setActivity] = useState('moderate')
  const [goalValue, setGoal] = useState('maintain')
  const activity = ACTIVITY_LEVELS.find((level) => level.value === activityValue) ?? ACTIVITY_LEVELS[2]
  const goal = GOALS.find((entry) => entry.value === goalValue) ?? GOALS[1]
  const body = age !== null && heightCm !== null && weightKg !== null ? { sex, ageYears: age, heightCm, weightKg } : null
  const calories = body ? estimateCalories(body, activity, goal) : null
  const bmi = body ? bodyMassIndex(body.heightCm, body.weightKg) : null
  // The formulas and the BMI bands are for adults; a growing body needs age-and-sex percentiles.
  const minor = body !== null && body.ageYears < 18

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Günlük kalori ihtiyacı')}</Text>
        <Text style={styles.small}>Dinlenme metabolizman Mifflin–St Jeor formülüyle hesaplanır, aktivite çarpanıyla günlük harcamana çevrilir.</Text>
        <Chips label="Aktivite düzeyi" options={ACTIVITY_LEVELS} value={activityValue} onChange={setActivity} />
        <Text style={styles.small}>{activity.hint}</Text>
        <Chips label="Hedefin" options={GOALS} value={goalValue} onChange={setGoal} />
        <Text style={styles.small}>{goal.hint}</Text>
        {calories ? (
          <>
            <View style={styles.results}>
              <Result label="Dinlenme" value={`${amountText(calories.bmr)}`} unit="kcal" />
              <Result label="Harcama" value={`${amountText(calories.maintenance)}`} unit="kcal" />
              <Result label="Hedef" value={`${amountText(calories.target)}`} unit="kcal" highlight />
            </View>
            {minor ? <Text style={styles.small}>18 yaşın altında bu formül yalnızca kaba bir fikir verir; kalori hedefi için doktora ya da diyetisyene danış.</Text> : null}
            {calories.heldAtBmr ? <Text style={styles.small}>Bu hedef dinlenme metabolizmanın altına inecekti; kalori ona sabitlendi.</Text> : null}
          </>
        ) : (
          <Hint />
        )}
      </Card>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Vücut kitle indeksi (VKİ)')}</Text>
        {bmi ? (
          <>
            <View style={styles.results}>
              <Result label="VKİ" value={amountText(Math.round(bmi.value * 10) / 10)} highlight />
              <Result label="Sınıf" value={minor ? '—' : bmi.category} />
            </View>
            {!minor ? (
              <Text style={styles.body}>
                Boyuna göre normal aralık: {amountText(Math.round(bmi.healthyRangeKg[0] * 10) / 10)} – {amountText(Math.round(bmi.healthyRangeKg[1] * 10) / 10)} kg
              </Text>
            ) : null}
            <Text style={styles.small}>
              {minor
                ? '18 yaşın altında VKİ yaş ve cinsiyete göre persentil eğrileriyle yorumlanır; bunu doktorun yapar.'
                : 'VKİ yalnızca boy ve kiloya bakar; kas ile yağı ayıramaz. Antrenmanlıysan "fazla kilolu" çıkabilirsin; bel çevresi ve yağ oranıyla birlikte değerlendir.'}
            </Text>
          </>
        ) : (
          <Hint />
        )}
      </Card>
    </>
  )
}

function ProteinSection({ weightKg }: { weightKg: number | null }) {
  const [goalValue, setGoal] = useState('muscle')
  const goal = PROTEIN_GOALS.find((entry) => entry.value === goalValue) ?? PROTEIN_GOALS[2]
  const range = weightKg !== null ? proteinRange(weightKg, goal) : null
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.heading}>{upper('Günlük protein')}</Text>
      <Chips label="Amacın" options={PROTEIN_GOALS} value={goalValue} onChange={setGoal} />
      {range ? (
        <View style={styles.results}>
          <Result label="Günde" value={`${range.lowG}–${range.highG}`} unit="g" highlight />
          <Result label="Kilo başına" value={`${amountText(goal.low)}–${amountText(goal.high)}`} unit="g/kg" />
        </View>
      ) : (
        <Hint />
      )}
      <Text style={styles.small}>{goal.note} Kaynak: ISSN (Uluslararası Spor Beslenmesi Derneği) görüş bildirgesi.</Text>
      {range ? <Text style={styles.small}>Gün içine 3–5 öğünde, öğün başı yaklaşık 0,4 g/kg olarak yaymak kas için en verimli yol.</Text> : null}
    </Card>
  )
}

function OneRepMaxSection() {
  const weight = useFigure('', ONE_REP_MAX_LIMITS.weight.min, ONE_REP_MAX_LIMITS.weight.max, ' kg')
  const reps = useFigure('', ONE_REP_MAX_LIMITS.reps.min, ONE_REP_MAX_LIMITS.reps.max, ' tekrar')
  const repsWhole = reps.value !== null && Number.isInteger(reps.value) ? reps.value : null
  const result = weight.value !== null && repsWhole !== null ? oneRepMaxFormulas(weight.value, repsWhole) : null
  return (
    <>
      <Card style={{ gap: space.md }}>
        <Text style={styles.heading}>{upper('Setin')}</Text>
        <View style={styles.row}>
          <View style={styles.cell}>
            <Field label="Ağırlık (kg)" value={weight.text} onChangeText={weight.setText} error={weight.error} keyboardType="decimal-pad" maxLength={5} placeholder="100" />
          </View>
          <View style={styles.cell}>
            <Field
              label="Tekrar"
              value={reps.text}
              onChangeText={reps.setText}
              error={reps.error ?? (reps.value !== null && repsWhole === null ? 'Tam sayı yaz.' : null)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="5"
            />
          </View>
        </View>
        <Text style={styles.small}>Tükenişe yakın bitirdiğin bir seti yaz; formüller 12 tekrara kadar güvenilir.</Text>
        {result ? (
          <>
            <View style={styles.results}>
              <Result label="Tahmini 1RM" value={amountText(Math.round(result.estimate * 10) / 10)} unit="kg" highlight />
            </View>
            <Text style={styles.small}>
              Epley {amountText(Math.round(result.epley * 10) / 10)} · Brzycki {amountText(Math.round(result.brzycki * 10) / 10)} · Lombardi{' '}
              {amountText(Math.round(result.lombardi * 10) / 10)} kg; tahmin üçünün ortalaması.
            </Text>
          </>
        ) : null}
      </Card>
      {result ? (
        <Card style={{ gap: space.sm }}>
          <Text style={styles.heading}>{upper('Yüzde tablosu')}</Text>
          {PERCENT_TABLE.map((row) => (
            <View key={row.percent} style={styles.percentRow}>
              <Text style={[styles.body, { width: 52 }]}>%{row.percent}</Text>
              <Text style={[styles.body, { flex: 1, flexBasis: 0, minWidth: 0, fontWeight: '800' }]}>{amountText(plateWeight((result.estimate * row.percent) / 100))} kg</Text>
              <Text style={styles.small}>{row.reps} tekrar</Text>
            </View>
          ))}
          <Text style={styles.small}>Ağırlıklar yüklenebilsin diye 2,5 kg'a yuvarlandı.</Text>
        </Card>
      ) : null}
    </>
  )
}

function Result({ label, value, unit, highlight = false }: { label: string; value: string; unit?: string; highlight?: boolean }) {
  return (
    <View style={[styles.result, highlight && styles.resultOn]}>
      <Text style={styles.resultLabel}>{upper(label)}</Text>
      <Text style={[styles.resultValue, highlight && { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {unit ? <Text style={styles.resultUnit}>{unit}</Text> : null}
    </View>
  )
}

function Hint() {
  return <Body muted>Sonucu görmek için bilgilerini yaz.</Body>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  row: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  body: { color: colors.textPrimary, fontSize: 15 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  results: { flexDirection: 'row', gap: space.sm },
  result: { flex: 1, flexBasis: 0, minWidth: 0, gap: 4, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  resultOn: { borderColor: 'rgba(255, 107, 44, 0.5)' },
  resultLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  resultValue: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 20, fontWeight: '800' },
  resultUnit: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  percentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
})
