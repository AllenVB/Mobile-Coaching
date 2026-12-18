import { useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { exerciseImagePath, exerciseVideoUrl } from '@/lib/exerciseMedia'
import { colors, radius, space } from '@/lib/theme'
import type { Exercise } from '@/types/training'

/**
 * The coach's demonstration of an exercise: its picture and "Nasıl yapılır?" (website: MemberExerciseImage,
 * ExerciseVideo). On the workout day the picture is shown; on the log, where room is short, it opens on a tap.
 * Nothing when the exercise has neither.
 */
export function ExerciseMedia({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  const [showImage, setShowImage] = useState(!compact)
  const video = exerciseVideoUrl(exercise)
  if (!exercise.hasImage && !video) return null
  return (
    <View style={{ gap: space.sm }}>
      {exercise.hasImage && showImage ? (
        <AuthedImage path={exerciseImagePath(exercise)} style={styles.image} contentFit="contain" />
      ) : null}
      <View style={styles.links}>
        {compact && exercise.hasImage ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showImage }} onPress={() => setShowImage((open) => !open)} style={styles.link}>
            <Icon name="image" size={14} color={colors.primary} />
            <Text style={styles.linkText}>{showImage ? 'Görseli kapat' : 'Görsel'}</Text>
          </Pressable>
        ) : null}
        {video ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${exercise.name}: nasıl yapılır, videoyu aç`}
            onPress={() => void Linking.openURL(video)}
            style={styles.link}
          >
            <Icon name="play" size={14} color={colors.primary} />
            <Text style={styles.linkText}>{compact ? 'Video' : 'Nasıl yapılır? Videoyu izle'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 220, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.canvas },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  linkText: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
})
