import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Icon } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { DISPLAY } from '@/lib/fonts'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/** A page: white canvas, safe from the notch, scrolling when it is long. */
export function Screen({ children, scroll = true, padded = true, underHeader = false }: { children: ReactNode; scroll?: boolean; padded?: boolean; underHeader?: boolean }) {
  const content = <View style={[padded && styles.padded, styles.gap]}>{children}</View>
  return (
    <SafeAreaView style={styles.screen} edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  )
}

/** Small spaced capitals in the brand colour: "ANTRENMAN PROGRAMI". */
export function Eyebrow({ children, muted = false }: { children: string; muted?: boolean }) {
  return <Text style={[styles.eyebrow, muted && { color: colors.textMuted }]}>{upper(children)}</Text>
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>
}

export function Body({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && { color: colors.textSecondary }]}>{children}</Text>
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  disabled = false,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerOutline'
  busy?: boolean
  disabled?: boolean
}) {
  const inactive = busy || disabled
  const labelColor = { primary: colors.onAction, danger: colors.canvas, dangerOutline: colors.error, secondary: colors.textPrimary, ghost: colors.textPrimary }[variant]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'danger' && styles.buttonDanger,
        variant === 'dangerOutline' && styles.buttonDangerOutline,
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
        inactive && { opacity: 0.55 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <Text style={[styles.buttonLabel, { color: labelColor }]}>{upper(label)}</Text>
      )}
    </Pressable>
  )
}

export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        accessibilityLabel={label}
        {...props}
        style={[styles.input, style, error ? { borderColor: colors.error } : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

/** A password box with an eye at its end that shows what is typed, so a second box to repeat it is not needed. */
export function PasswordField({ label, error, style, ...props }: Omit<TextInputProps, 'secureTextEntry'> & { label: string; error?: string | null }) {
  const [shown, setShown] = useState(false)
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View>
        <TextInput
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
          secureTextEntry={!shown}
          style={[styles.input, { paddingRight: 56 }, style, error ? { borderColor: colors.error } : null]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Şifreyi gizle' : 'Şifreyi göster'}
          onPress={() => setShown(!shown)}
          style={styles.eye}
        >
          <Icon name={shown ? 'eyeOff' : 'eye'} size={22} color={shown ? colors.primary : colors.textMuted} />
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

/** Two or three choices side by side, one selected: "Öğrenci | Koç", "Antrenman | Beslenme | Kardiyo". */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (next: T) => void }) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text style={[styles.segmentLabel, selected && { color: colors.canvas }]}>{option.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" style={styles.errorBox}>
      {children}
    </Text>
  )
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
    </View>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'flex-start', gap: space.sm }}>
      <Text style={[styles.body, { fontWeight: '700' }]}>{title}</Text>
      {children ? <Body muted>{children}</Body> : null}
    </Card>
  )
}

export function Pill({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'primary' | 'success' }) {
  const color = tone === 'primary' ? colors.primary : tone === 'success' ? colors.success : colors.textSecondary
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </View>
  )
}

/** A label and its value on one line, in a card. */
export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  rowLabel: { color: colors.textSecondary, fontSize: 15 },
  rowValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  screen: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingBottom: space.xxl },
  padded: { paddingHorizontal: space.lg, paddingTop: space.lg },
  gap: { gap: space.lg },
  eyebrow: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  title: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  body: { color: colors.textPrimary, fontSize: 17, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderColor: colors.outline, borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  button: { minHeight: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  buttonPrimary: { backgroundColor: colors.action },
  buttonSecondary: { backgroundColor: colors.surfaceHigh },
  buttonGhost: { minHeight: 40 },
  buttonDanger: { backgroundColor: colors.error },
  buttonDangerOutline: { borderWidth: 1, borderColor: 'rgba(180, 35, 24, 0.5)' },
  buttonLabel: { fontSize: 17, fontWeight: '800', letterSpacing: 0.3, textAlign: 'center' },
  fieldLabel: { color: colors.textSecondary, fontSize: 15, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.canvas,
    color: colors.textPrimary,
    paddingHorizontal: space.lg,
    fontSize: 17,
  },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
  error: { color: colors.error, fontSize: 15 },
  errorBox: {
    color: colors.error,
    fontSize: 15,
    backgroundColor: 'rgba(180, 35, 24, 0.1)',
    borderColor: 'rgba(180, 35, 24, 0.4)',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    overflow: 'hidden',
  },
  segmented: { flexDirection: 'row', backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.outline },
  segment: { flex: 1, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.textPrimary },
  segmentLabel: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  loading: { paddingVertical: space.xxl, alignItems: 'center' },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillLabel: { fontSize: 13, fontWeight: '700' },
})
