import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { exerciseImagePath, exerciseVideoUrl } from '@/lib/exerciseMedia'
import { colors, radius, space } from '@/lib/theme'
import type { Exercise } from '@/types/training'

/**
 * The coach's demonstration of an exercise: its picture and "Nasıl yapılır?" (website: MemberExerciseImage,
 * ExerciseVideo). On the log (`compact`) the picture is lower, lower still on a small phone, to leave room for the sets. Nothing when the exercise has
 * neither.
 */
export function ExerciseMedia({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  const { height } = useWindowDimensions()
  const video = exerciseVideoUrl(exercise)
  if (!exercise.hasImage && !video) return null
  return (
    <View style={{ gap: space.sm }}>
      {exercise.hasImage ? <AuthedImage path={exerciseImagePath(exercise)} style={[styles.image, compact && { height: height < 720 ? 110 : 168 }]} contentFit="contain" /> : null}
      {video ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`${exercise.name}: nasıl yapılır, videoyu aç`} onPress={() => void Linking.openURL(video)} hitSlop={6} style={styles.link}>
          <Icon name="play" size={14} color={colors.primary} />
          <Text style={styles.linkText}>Nasıl yapılır?</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.surface },
  link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 32 },
  linkText: { color: colors.primary, fontSize: 15, fontWeight: '800' },
})
