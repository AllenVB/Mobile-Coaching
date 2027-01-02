import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { AddFood, ItemForm } from '@/components/plans/FoodEntry'
import { Text } from '@/components/Text'
import { Button, Card, Field } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { isCounted, macroText, sumOf } from '@/lib/foods'
import type { useNutritionPlanEdits } from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import type { Meal } from '@/types/nutrition'

/** One meal or supplement block. Touch a food to change it, the pencil for the name, the time and the note. */
export function MealEditor({ meal, edits }: { meal: Meal; edits: ReturnType<typeof useNutritionPlanEdits> }) {
  /** What is open: the block's own fields, a new food, or the food with this id. */
  const [open, setOpen] = useState<string | 'meal' | 'add' | null>(null)
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  const isFood = meal.kind !== 'SUPPLEMENT'
  const total = sumOf(items)
  const otherDay = meal.dayType === 'TRAINING' ? 'REST' : 'TRAINING'
  const close = () => setOpen(null)

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <View style={styles.grow}>
          <Text style={styles.mealName}>{upper(meal.name)}</Text>
          {meal.timeHint || total ? <Text style={styles.muted}>{[meal.timeHint, total ? macroText(total) : null].filter(Boolean).join(' · ')}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${meal.name} adını, saatini ve notunu düzenle`} onPress={() => setOpen(open === 'meal' ? null : 'meal')} style={styles.iconButton}>
          <Icon name="pencil" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>
      {open === 'meal' ? <MealFields key={meal.id} meal={meal} edits={edits} onClose={close} /> : null}

      {items.map((item) =>
        open === item.id ? (
          <ItemForm
            key={item.id}
            item={item}
            isFood={isFood}
            busy={edits.updateItem.isPending}
            onSubmit={(input) => edits.updateItem.mutate({ itemId: item.id, input }, { onSuccess: close })}
            onClose={close}
            onDelete={() => edits.deleteItem.mutate(item.id, { onSuccess: close })}
          />
        ) : (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name} düzenle`} onPress={() => setOpen(item.id)} style={styles.item}>
            <View style={styles.grow}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.muted}>{[isFood ? (isCounted(item) ? macroText(item) : 'Makro yok') : null, item.note].filter(Boolean).join(' · ') || 'Düzenlemek için dokun'}</Text>
            </View>
            <Text style={[styles.amount, !item.amount && { color: colors.primary }]}>{item.amount || 'Miktar?'}</Text>
          </Pressable>
        ),
      )}
      {meal.note && open !== 'meal' ? <Text style={styles.note}>{meal.note}</Text> : null}

      {open === 'add' ? (
        <AddFood isFood={isFood} busy={edits.addItem.isPending} onAdd={(input, done) => edits.addItem.mutate({ mealId: meal.id, input }, { onSuccess: done })} onClose={close} />
      ) : (
        <>
          <Button label={isFood ? 'Besin ekle' : 'Supplement ekle'} variant="secondary" onPress={() => setOpen('add')} />
          <View style={styles.links}>
            <Link label="Kopyala" disabled={edits.copyMeal.isPending} onPress={() => edits.copyMeal.mutate({ mealId: meal.id, dayType: meal.dayType })} />
            <Link
              label={otherDay === 'REST' ? 'Dinlenme gününe kopyala' : 'Antrenman gününe kopyala'}
              disabled={edits.copyMeal.isPending}
              onPress={() => edits.copyMeal.mutate({ mealId: meal.id, dayType: otherDay })}
            />
          </View>
          {edits.copyMeal.isSuccess && edits.copyMeal.variables.mealId === meal.id ? (
            <Text accessibilityLiveRegion="polite" style={styles.done}>
              {edits.copyMeal.variables.dayType === meal.dayType ? 'Kopyası listenin sonuna eklendi.' : 'Diğer günün sonuna eklendi.'}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  )
}

function MealFields({ meal, edits, onClose }: { meal: Meal; edits: ReturnType<typeof useNutritionPlanEdits>; onClose: () => void }) {
  const [name, setName] = useState(meal.name)
  const [time, setTime] = useState(meal.timeHint ?? '')
  const [note, setNote] = useState(meal.note ?? '')
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.pair}>
        <View style={{ flex: 2, flexBasis: 0, minWidth: 0 }}>
          <Field label="Ad" value={name} onChangeText={setName} maxLength={120} />
        </View>
        <View style={styles.half}>
          <Field label="Saat" placeholder="08:00" value={time} onChangeText={setTime} maxLength={60} />
        </View>
      </View>
      <Field label="Not (öğrenci görür)" multiline value={note} onChangeText={setNote} maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
      <Button
        label="Kaydet"
        busy={edits.updateMeal.isPending}
        disabled={!name.trim()}
        onPress={() =>
          edits.updateMeal.mutate({ mealId: meal.id, input: { name: name.trim(), timeHint: time.trim() || null, note: note.trim() || null, kind: meal.kind } }, { onSuccess: onClose })
        }
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Button label="Vazgeç" variant="ghost" onPress={onClose} />
        </View>
        <View style={styles.half}>
          <Button
            label="Öğünü sil"
            variant="dangerOutline"
            onPress={() => confirmAction('Öğün silinsin mi?', `"${meal.name}" ve içindeki besinler silinecek.`, 'Evet, sil', () => edits.deleteMeal.mutate(meal.id))}
          />
        </View>
      </View>
    </View>
  )
}

function Link({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.link, disabled && { opacity: 0.5 }]}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1, flexBasis: 0, minWidth: 0 },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  mealName: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, borderTopColor: colors.border, minHeight: 56, paddingVertical: space.sm },
  itemName: { color: colors.textPrimary, fontSize: 17, lineHeight: 22 },
  amount: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', maxWidth: '40%', textAlign: 'right' },
  note: { color: colors.textSecondary, fontSize: 15, lineHeight: 20, backgroundColor: colors.surfaceElevated, padding: space.md, borderRadius: 10, overflow: 'hidden' },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  done: { color: colors.success, fontSize: 13 },
})
