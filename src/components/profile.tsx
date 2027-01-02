import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AuthedImage } from '@/components/AuthedImage'
import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Button, Card, ErrorText } from '@/components/ui'
import { useMyStories, useStoryDecision } from '@/lib/accountQueries'
import { currentMembership, membershipStatus, renewalTone } from '@/lib/home'
import { longDate } from '@/lib/profileForm'
import { memberStoryStatus, storiesForMember, storyAction } from '@/lib/story'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { useMemberships } from '@/lib/trackingQueries'
import type { Story } from '@/types/story'

/**
 * "Paketim" on Profil (website: MembershipCard): the period the member is in, when it ends and how many days are left.
 * Nothing about renewing or paying: the store apps point nowhere to pay (Apple 3.1.1, Google Play payments policy).
 */
export function MembershipCard() {
  const membership = currentMembership(useMemberships().data)
  if (!membership) return null
  const tone = renewalTone(membership)
  return (
    <Card style={{ gap: space.xs }}>
      <View style={styles.top}>
        <Text style={styles.heading}>{upper('Paketim')}</Text>
        <Text style={styles.small} numberOfLines={1}>
          {membership.label}
        </Text>
      </View>
      <Text style={styles.body}>
        {longDate(membership.startsOn)} – <Text style={{ fontWeight: '800' }}>{longDate(membership.endsOn)}</Text>
      </Text>
      <Text style={[styles.small, { color: tone === 'ended' ? colors.error : tone === 'ending' ? colors.warning : colors.textSecondary }]}>
        {membershipStatus(membership)}
      </Text>
    </Card>
  )
}

/**
 * "Başarı hikâyem" (website: StoryConsentPanel): where the member answers "may the coach show your story on the site?"
 * — the only place that can say yes. Nothing until the coach has proposed one.
 */
export function StoryConsentPanel() {
  const stories = storiesForMember(useMyStories().data ?? [])
  if (stories.length === 0) return null
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={styles.heading}>{upper('Başarı hikâyem')}</Text>
        <Text style={styles.small}>Koçun hikâyeni sitede paylaşmak istiyor. Onay vermek tamamen senin kararın.</Text>
      </View>
      {stories.map((story) => (
        <StoryCard key={story.id} story={story} />
      ))}
    </View>
  )
}

function StoryCard({ story }: { story: Story }) {
  const decide = useStoryDecision()
  const [agreed, setAgreed] = useState(false)
  const action = storyAction(story)
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.top}>
        <Text style={[styles.title, { flex: 1, flexBasis: 0, minWidth: 0 }]}>{story.title}</Text>
        <Text style={styles.small}>{memberStoryStatus(story)}</Text>
      </View>
      {story.photos.length > 0 ? (
        <View style={styles.photos}>
          {story.photos.map((photo) => (
            <View key={photo.id} style={styles.photo}>
              <AuthedImage path={`/api/member/success-story-photos/${photo.id}/content`} style={styles.photoImage} />
              <Text style={styles.small} numberOfLines={2}>
                {photo.caption}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={styles.small}>
        Sitede şu adla görünür: <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{story.displayName}</Text>
      </Text>
      {story.quote ? <Text style={[styles.body, { fontStyle: 'italic' }]}>“{story.quote}”</Text> : null}
      <Text style={styles.muted}>{story.body}</Text>

      {action === 'answer' ? (
        <View style={styles.consent}>
          {story.consentText ? <Text style={styles.body}>{story.consentText}</Text> : null}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} onPress={() => setAgreed((value) => !value)} style={styles.check}>
            <View style={[styles.box, agreed && styles.boxOn]}>{agreed ? <Icon name="check" size={14} color={colors.canvas} /> : null}</View>
            <Text style={[styles.body, { flex: 1, flexBasis: 0, minWidth: 0 }]}>Yukarıdaki metni okudum; fotoğraflarım ve hikâyem için açık rıza veriyorum.</Text>
          </Pressable>
          <Button label="Onaylıyorum" disabled={!agreed} busy={decide.isPending} onPress={() => decide.mutate({ id: story.id, decision: 'consent' })} />
          <Button label="Kabul etmiyorum" variant="ghost" disabled={decide.isPending} onPress={() => decide.mutate({ id: story.id, decision: 'decline' })} />
          <Text style={styles.small}>"Kabul etmiyorum" dersen fotoğraf kopyaları silinir ve hikâye hiçbir yerde yayınlanmaz.</Text>
        </View>
      ) : null}
      {action === 'revoke' ? (
        <View style={{ gap: space.sm }}>
          <Text style={[styles.small, { color: colors.success }]}>{story.consentAt ? `${longDate(story.consentAt)} tarihinde onay verdin.` : 'Onay verdin.'}</Text>
          <Button label="Onayımı geri çekiyorum" variant="secondary" busy={decide.isPending} onPress={() => decide.mutate({ id: story.id, decision: 'revoke' })} />
          <Text style={styles.small}>Geri çekersen hikâye hemen yayından kalkar ve fotoğraf kopyaları silinir.</Text>
        </View>
      ) : null}
      {story.status === 'DECLINED' ? <Text style={styles.small}>Bu hikâyeyi kabul etmedin; hiçbir yerde yayınlanmaz.</Text> : null}
      {story.status === 'REVOKED' ? <Text style={styles.small}>Onayını geri çektin; hikâye yayından kalktı ve fotoğraf kopyaları silindi.</Text> : null}
      {decide.isError ? <ErrorText>{decide.error.message}</ErrorText> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  heading: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  body: { color: colors.textPrimary, fontSize: 15, lineHeight: 20 },
  muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photo: { width: '48%', gap: 4 },
  photoImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md },
  consent: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.05)', borderRadius: radius.md, padding: space.md },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
})
