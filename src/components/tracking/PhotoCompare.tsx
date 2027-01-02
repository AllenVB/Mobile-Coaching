import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { firstAndLast } from '@/lib/checks'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { longDate } from '@/lib/profileForm'
import { PHOTO_POSES, type PhotoPose, type ProgressPhoto } from '@/types/member'

/**
 * "Önce ve şimdi": the first and the newest photo of one pose side by side. Nothing until a pose has been photographed on
 * two days. `pathOf` is where the photo's bytes are (the member's own address, or the coach's).
 */
export function PhotoCompare({ photos, pathOf }: { photos: readonly ProgressPhoto[]; pathOf: (id: string) => string }) {
  const poses = PHOTO_POSES.filter((pose) => firstAndLast(photos, pose.value) !== null)
  const [chosen, setChosen] = useState<PhotoPose | null>(null)
  const pose = poses.find((entry) => entry.value === chosen) ?? poses[0]
  const pair = pose ? firstAndLast(photos, pose.value) : null
  if (!pair) return null
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.title}>{upper('Önce ve şimdi')}</Text>
      {poses.length > 1 ? <Chips label="Poz" options={poses} value={pose.value} onChange={setChosen} /> : null}
      <View style={styles.pair}>
        {[pair.first, pair.last].map((photo, index) => (
          <View key={photo.id} style={styles.side}>
            <AuthedImage path={pathOf(photo.id)} style={styles.image} />
            <Text style={styles.when}>{index === 0 ? 'İlk' : 'Son'}</Text>
            <Text style={styles.date}>{longDate(photo.takenOn)}</Text>
          </View>
        ))}
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  pair: { flexDirection: 'row', gap: space.sm },
  side: { flex: 1, flexBasis: 0, minWidth: 0, gap: 2 },
  image: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md },
  when: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', marginTop: space.xs },
  date: { color: colors.textMuted, fontSize: 13 },
})
