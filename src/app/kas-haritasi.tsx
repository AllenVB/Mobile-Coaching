import { useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { MuscleInsights } from '@/components/muscle/MuscleInsights'
import { colors, space } from '@/lib/theme'

/**
 * "Kas haritam": a 3D figure to turn, its muscles coloured by where a week's effective sets fall against each muscle's
 * target range (or, in "Isı", by relative load), with a tapped muscle's detail, a summary, balance and the method.
 */
export default function MuscleMap() {
  const [turning, setTurning] = useState(false)
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} scrollEnabled={!turning}>
        <MuscleInsights onTurning={setTurning} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
})
