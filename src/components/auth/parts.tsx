import { useEffect, useState, type ReactNode } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { API_BASE_URL } from '@/lib/client'
import { PASSWORD_RULES } from '@/lib/password'
import { RESEND_SECONDS } from '@/lib/signIn'
import { colors, radius, space } from '@/lib/theme'

/** The password rules, each ticked off while the password is typed. */
export function PasswordChecklist({ value }: { value: string }) {
  return (
    <View accessibilityLabel="Şifre gereksinimleri" style={{ gap: 3 }}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value)
        return (
          <Text key={rule.id} accessibilityLabel={`${rule.label}${met ? ' (sağlandı)' : ' (eksik)'}`} style={[styles.rule, met && { color: colors.success }]}>
            {met ? '✓' : '•'} {rule.label}
          </Text>
        )
      })}
    </View>
  )
}

/** A box to tick with its text beside it; the text may hold links of its own. */
export function CheckRow({ checked, onChange, label, children, error }: { checked: boolean; onChange: (next: boolean) => void; label: string; children: ReactNode; error?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <View style={styles.checkRow}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={label}
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={10}
          style={[styles.box, checked && styles.boxOn, error ? { borderColor: colors.error } : null]}
        >
          {checked ? <Icon name="check" size={16} color={colors.canvas} /> : null}
        </Pressable>
        <Text style={styles.checkText} onPress={() => onChange(!checked)}>
          {children}
        </Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

/** One of the coach's published legal texts, opened in the browser. */
export function LegalLink({ slug, children }: { slug: string; children: string }) {
  return (
    <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(`${API_BASE_URL}/yasal/${slug}`)}>
      {children}
    </Text>
  )
}

/** "Hesabın yok mu? Kayıt ol": the other way in, under a form. */
export function SwitchLine({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${text} ${action}`} onPress={onPress} style={styles.switch}>
      <Text style={styles.switchText}>
        {text} <Text style={styles.link}>{action}</Text>
      </Text>
    </Pressable>
  )
}

/** "Kodu tekrar gönder", counting down the server's wait between two codes first; `justSent` when one has just gone out. */
export function ResendCode({ justSent, onResend }: { justSent: boolean; onResend: () => Promise<void> }) {
  const [until, setUntil] = useState(() => (justSent ? Date.now() + RESEND_SECONDS * 1000 : 0))
  const [now, setNow] = useState(() => Date.now())
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null)
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  const waiting = left > 0

  useEffect(() => {
    if (!waiting) return
    const tick = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(tick)
  }, [waiting])

  const resend = async () => {
    setNote(null)
    // The countdown starts at once, so an impatient second tap cannot ask twice.
    setNow(Date.now())
    setUntil(Date.now() + RESEND_SECONDS * 1000)
    try {
      await onResend()
      setNote({ text: 'Yeni kod gönderildi; en son gelen kodu yaz.', ok: true })
    } catch (failure) {
      setNote({ text: failure instanceof Error ? failure.message : 'Kod gönderilemedi.', ok: false })
    }
  }

  return (
    <View style={{ gap: space.xs, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: waiting }} disabled={waiting} onPress={() => void resend()} style={styles.switch}>
        <Text style={waiting ? styles.switchText : styles.link}>{waiting ? `Kodu tekrar gönder (${left} sn)` : 'Kodu tekrar gönder'}</Text>
      </Pressable>
      {note ? <Text accessibilityRole="alert" style={[styles.rule, { color: note.ok ? colors.success : colors.error, textAlign: 'center' }]}>{note.text}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  rule: { color: colors.textMuted, fontSize: 15, lineHeight: 19 },
  checkRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  box: { width: 26, height: 26, borderRadius: radius.sm - 2, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  checkText: { flex: 1, color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  error: { color: colors.error, fontSize: 15 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  switch: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  switchText: { color: colors.textSecondary, fontSize: 15 },
})
