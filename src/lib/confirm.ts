import { Alert, Platform } from 'react-native'

/**
 * "Are you sure?" before something that cannot be undone. The phone shows its own dialog; the web preview, where
 * React Native's Alert has no buttons, uses the browser's.
 */
export function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm()
    return
  }
  Alert.alert(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ])
}

/** A short notice with a single OK. */
export function inform(title: string, message: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(`${title}\n\n${message}`)
    return
  }
  Alert.alert(title, message)
}
