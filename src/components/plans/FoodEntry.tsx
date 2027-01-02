import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Button, ErrorText, Field, Segmented } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { afterEdit, foodNamed, isCounted, macrosOf, macroText, readAmount, searchFoods } from '@/lib/foods'
import { foodDraftOf, foodInput, itemDraftOf, itemInput, macroDraft, type FoodDraft, type ItemDraft } from '@/lib/planDrafts'
import { useDeleteFood, useFoods, useSaveFood } from '@/lib/planQueries'
import { colors, radius, space } from '@/lib/theme'
import type { Food } from '@/types/food'
import type { MealItem, UpsertMealItemInput } from '@/types/nutrition'

const row = (name: string): MealItem => ({ id: '', displayOrder: 0, name, amount: null, calories: null, proteinG: null, carbsG: null, fatG: null, note: null })

/** Adding to a meal: find the food in the coach's list, then write how much. Stays open for the next one. */
export function AddFood({ isFood, busy, onAdd, onClose }: { isFood: boolean; busy: boolean; onAdd: (input: UpsertMealItemInput, done: () => void) => void; onClose: () => void }) {
  const { data: foods = [] } = useFoods()
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<MealItem | null>(null)
  const [form, setForm] = useState<Food | 'new' | null>(null)
  const results = isFood ? searchFoods(foods, query) : []
  const typed = query.trim()
  const choose = (name: string) => setChosen(row(name))

  if (form) {
    return (
      <FoodForm
        food={form === 'new' ? null : form}
        initialName={typed}
        onClose={() => setForm(null)}
        onSaved={(name) => {
          setForm(null)
          choose(name)
        }}
      />
    )
  }
  if (chosen) {
    return (
      <ItemForm
        item={chosen}
        isFood={isFood}
        isNew
        busy={busy}
        onSubmit={(input) =>
          onAdd(input, () => {
            setQuery('')
            setChosen(null)
          })
        }
        onClose={() => setChosen(null)}
      />
    )
  }
  return (
    <View style={styles.box}>
      <Field
        label={isFood ? 'Besin ara' : 'Supplement'}
        placeholder={isFood ? 'tavuk, yulaf…' : 'örn. Kreatin'}
        value={query}
        onChangeText={setQuery}
        maxLength={160}
        autoFocus
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => {
          const name = results[0]?.name ?? typed
          if (name) choose(name)
        }}
      />
      {results.map((food) => (
        <View key={food.id} style={styles.result}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${food.name} seç`} onPress={() => choose(food.name)} style={styles.resultText}>
            <Text style={styles.name}>{food.name}</Text>
            <Text style={styles.muted}>{`100 ${food.baseUnit}: ${macroText(macrosOf(food, 100))}`}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${food.name} değerlerini düzelt`} onPress={() => setForm(food)} style={styles.iconButton}>
            <Icon name="pencil" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {typed.length >= 2 && !foodNamed(foods, typed) ? (
        <>
          {isFood ? <Button label="Listeye yeni besin ekle" variant="secondary" onPress={() => setForm('new')} /> : null}
          <Button label={isFood ? 'Listeye eklemeden yaz' : 'Devam'} variant="ghost" onPress={() => choose(typed)} />
        </>
      ) : null}
      <Button label="Kapat" variant="ghost" onPress={onClose} />
    </View>
  )
}

/**
 * One row of a meal. For a food of the list the macros follow the amount while it is typed; figures the coach writes by
 * hand stay as written.
 */
export function ItemForm({
  item,
  isFood,
  isNew = false,
  busy,
  onSubmit,
  onClose,
  onDelete,
}: {
  item: MealItem
  isFood: boolean
  isNew?: boolean
  busy: boolean
  onSubmit: (input: UpsertMealItemInput) => void
  onClose: () => void
  onDelete?: () => void
}) {
  const { data: foods = [] } = useFoods()
  const [draft, setDraft] = useState<ItemDraft>(() => itemDraftOf(item))
  const [byHand, setByHand] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const food = isFood ? foodNamed(foods, draft.name) : undefined
  const counted = afterEdit(item, { name: draft.name.trim(), amount: draft.amount.trim() }, isFood ? foods : [])

  const write = (change: Partial<ItemDraft>) => {
    const next = { ...draft, ...change }
    const edited = afterEdit(item, { name: next.name.trim(), amount: next.amount.trim() }, isFood ? foods : [])
    setDraft(byHand ? next : { ...next, ...macroDraft(edited) })
  }
  const writeMacro = (key: 'calories' | 'protein' | 'carbs' | 'fat') => (value: string) => {
    setByHand(true)
    setDraft({ ...draft, [key]: value })
  }

  const submit = () => {
    const result = itemInput({ ...draft, amount: counted.amount })
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    onSubmit(result.input)
  }

  const hint = !food
    ? null
    : draft.amount.trim() === ''
      ? `100 ${food.baseUnit}: ${macroText(macrosOf(food, 100))}${food.unitLabel ? ` · 1 ${food.unitLabel} ${String(food.unitWeight).replace('.', ',')} ${food.baseUnit}` : ''}`
      : readAmount(draft.amount, food)
        ? `${counted.amount}${isCounted(counted) ? ` = ${macroText(counted)}` : ''}`
        : `Bu miktar hesaplanamıyor; gram yaz${food.unitLabel ? ` ya da "2 ${food.unitLabel}"` : ''}.`

  return (
    <View style={styles.box}>
      <View style={styles.pair}>
        <View style={{ flex: 2, flexBasis: 0, minWidth: 0 }}>
          <Field label={isFood ? 'Besin' : 'Supplement'} value={draft.name} onChangeText={(name) => write({ name })} maxLength={160} />
        </View>
        <View style={styles.half}>
          <Field
            label="Miktar"
            placeholder={food?.unitLabel ? `3 ${food.unitLabel}` : isFood ? '100 g' : '5 g'}
            value={draft.amount}
            onChangeText={(amount) => write({ amount })}
            maxLength={60}
            autoFocus={isNew}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        </View>
      </View>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
      {isFood ? <MacroRow values={[draft.calories, draft.protein, draft.carbs, draft.fat]} onChange={[writeMacro('calories'), writeMacro('protein'), writeMacro('carbs'), writeMacro('fat')]} /> : null}
      <Field label="Not (isteğe bağlı)" placeholder={isFood ? 'örn. yağsız pişir' : 'örn. her gün'} value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} maxLength={2000} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={isNew ? 'Öğüne ekle' : 'Kaydet'} busy={busy} onPress={submit} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Button label="Vazgeç" variant="ghost" onPress={onClose} />
        </View>
        {onDelete ? (
          <View style={styles.half}>
            <Button label="Sil" variant="dangerOutline" onPress={onDelete} />
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** A food of the coach's list: what 100 g of it holds, and what one piece weighs if it is counted in pieces. */
function FoodForm({ food, initialName, onSaved, onClose }: { food: Food | null; initialName: string; onSaved: (name: string) => void; onClose: () => void }) {
  const save = useSaveFood()
  const remove = useDeleteFood()
  const [draft, setDraft] = useState<FoodDraft>(() => foodDraftOf(food, initialName))
  const [error, setError] = useState<string | null>(null)
  const set = (key: keyof FoodDraft) => (value: string) => setDraft({ ...draft, [key]: value })

  const submit = () => {
    const result = foodInput(draft)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    save.mutate({ id: food?.id, input: result.input }, { onSuccess: () => onSaved(result.input.name) })
  }

  return (
    <View style={styles.box}>
      <Text style={styles.heading}>{food ? 'Besini düzelt' : 'Listeye yeni besin'}</Text>
      <Field label="Besin adı" value={draft.name} onChangeText={set('name')} maxLength={120} />
      <Segmented
        options={[
          { value: 'g', label: 'Gram' },
          { value: 'ml', label: 'Mililitre' },
        ]}
        value={draft.baseUnit}
        onChange={(baseUnit) => setDraft({ ...draft, baseUnit })}
      />
      <Text style={styles.muted}>{`100 ${draft.baseUnit} içinde`}</Text>
      <MacroRow decimal values={[draft.calories, draft.protein, draft.carbs, draft.fat]} onChange={[set('calories'), set('protein'), set('carbs'), set('fat')]} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Field label="Birim (isteğe bağlı)" placeholder="adet, dilim…" value={draft.unitLabel} onChangeText={set('unitLabel')} maxLength={20} />
        </View>
        <View style={styles.half}>
          <Field label={`1 birim kaç ${draft.baseUnit}`} keyboardType="decimal-pad" value={draft.unitWeight} onChangeText={set('unitWeight')} />
        </View>
      </View>
      {food ? <Text style={styles.muted}>Değişiklik yazılmış planları etkilemez.</Text> : null}
      {error ?? save.error?.message ?? remove.error?.message ? <ErrorText>{error ?? save.error?.message ?? remove.error?.message}</ErrorText> : null}
      <Button label="Listeye kaydet" busy={save.isPending} onPress={submit} />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Button label="Vazgeç" variant="ghost" onPress={onClose} />
        </View>
        {food ? (
          <View style={styles.half}>
            <Button
              label="Listeden sil"
              variant="dangerOutline"
              busy={remove.isPending}
              onPress={() => confirmAction('Besin silinsin mi?', `"${food.name}" besin listenden silinecek. Yazılmış planlar değişmez.`, 'Evet, sil', () => remove.mutate(food.id, { onSuccess: onClose }))}
            />
          </View>
        ) : null}
      </View>
    </View>
  )
}

export function MacroRow({ values, onChange, decimal = false }: { values: string[]; onChange: ((value: string) => void)[]; decimal?: boolean }) {
  const labels = ['kcal', 'P (g)', 'K (g)', 'Y (g)']
  return (
    <View style={styles.pair}>
      {labels.map((label, index) => (
        <View key={label} style={styles.half}>
          <Field label={label} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} value={values[index]} onChangeText={onChange[index]} />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  heading: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  result: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  resultText: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 52, justifyContent: 'center', paddingVertical: space.sm },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
