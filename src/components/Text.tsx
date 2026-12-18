import type { ComponentProps } from 'react'
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput } from 'react-native'

import { fontOf } from '@/lib/fonts'

/**
 * React Native's Text and TextInput in the website's typefaces. Every screen imports these instead of the ones in
 * react-native, so a style's fontWeight (and `fontFamily: DISPLAY` for headings) picks the right file; see
 * lib/fonts.ts. A ref is an ordinary prop in React 19 and goes through with the rest.
 */
export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  const font = fontOf(StyleSheet.flatten(style) ?? {})
  return <NativeText {...props} style={font ? [style, font] : style} />
}

export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  const font = fontOf(StyleSheet.flatten(style) ?? {})
  return <NativeTextInput {...props} style={font ? [style, font] : style} />
}
