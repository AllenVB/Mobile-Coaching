import * as SplashScreen from 'expo-splash-screen'
import { useCallback, useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native'

import { Logo } from '@/components/Logo'
import { Text } from '@/components/Text'
import { DISPLAY } from '@/lib/fonts'
import { tapLight } from '@/lib/haptics'
import { colors, space } from '@/lib/theme'

/** The start-up picture's width in app.json (`expo-splash-screen` → imageWidth): ours begins exactly on top of it. */
const LOGO_SIZE = 200
const useNativeDriver = Platform.OS !== 'web'

/**
 * The opening effect. The phone shows a still dumbbell while the app loads; this one starts as the same picture, dips
 * and swings once like a lift, lands with a ring and a light tap, the name comes in under it, and the whole thing
 * opens into the app. About a second and a half, over the app while it loads its first screen, and only on a cold start.
 * With "Reduce motion" on it just fades.
 */
export function StartUp() {
  const [done, setDone] = useState(false)
  const [values] = useState(() => ({
    lift: new Animated.Value(0),
    ring: new Animated.Value(0),
    name: new Animated.Value(0),
    leave: new Animated.Value(0),
  }))
  const [reduced, setReduced] = useState<boolean | null>(null)

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => setReduced(false))
    // Whatever happens to the animation, the app must not stay covered.
    const safety = setTimeout(() => setDone(true), 4000)
    return () => clearTimeout(safety)
  }, [])

  // Drawn: now the still picture underneath can go without a flash.
  const drawn = useCallback(() => void SplashScreen.hideAsync().catch(() => undefined), [])

  useEffect(() => {
    if (reduced === null) return
    const { lift, ring, name, leave } = values
    const leaving = Animated.timing(leave, { toValue: 1, duration: reduced ? 250 : 320, easing: Easing.in(Easing.cubic), useNativeDriver })
    const effect = reduced
      ? Animated.sequence([Animated.delay(350), leaving])
      : Animated.sequence([
          Animated.delay(120),
          Animated.timing(lift, { toValue: 1, duration: 620, easing: Easing.linear, useNativeDriver }),
          Animated.parallel([
            Animated.timing(ring, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver }),
            Animated.timing(name, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver }),
          ]),
          leaving,
        ])
    const landing = reduced ? null : setTimeout(tapLight, 740)
    effect.start(({ finished }) => finished && setDone(true))
    return () => {
      if (landing) clearTimeout(landing)
      effect.stop()
    }
  }, [reduced, values])

  if (done) return null
  const { lift, ring, name, leave } = values
  return (
    <Animated.View
      onLayout={drawn}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.cover, { opacity: leave.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0.9, 0] }) }]}
    >
      <Animated.View
        style={[
          styles.ring,
          { opacity: ring.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 2.2] }) }] },
        ]}
      />
      <Animated.View
        style={{
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 0.25, 0.65, 0.85, 1], outputRange: [0, 22, -46, 6, 0] }) },
            { rotate: lift.interpolate({ inputRange: [0, 0.25, 0.65, 0.85, 1], outputRange: ['0deg', '-16deg', '24deg', '-4deg', '0deg'] }) },
            { scale: Animated.add(lift.interpolate({ inputRange: [0, 0.25, 0.65, 0.85, 1], outputRange: [1, 0.92, 1.12, 0.97, 1] }), leave.interpolate({ inputRange: [0, 1], outputRange: [0, 1.6] })) },
          ],
        }}
      >
        <Logo size={LOGO_SIZE} />
      </Animated.View>
      {/* Hung under the logo so that the logo itself stays in the exact middle, where the still picture has it. */}
      <Animated.View style={[styles.name, { opacity: name, transform: [{ translateY: name.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
        <Text style={styles.wordmark}>KoçHub</Text>
        <View style={styles.line} />
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', zIndex: 20, elevation: 20 },
  ring: { position: 'absolute', width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_SIZE / 2, borderWidth: 3, borderColor: colors.primary },
  name: { position: 'absolute', top: '50%', marginTop: LOGO_SIZE / 2 + space.lg, alignItems: 'center', gap: space.sm },
  wordmark: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 40, fontWeight: '900', letterSpacing: -1, lineHeight: 46 },
  line: { width: 44, height: 4, borderRadius: 2, backgroundColor: colors.primary },
})
