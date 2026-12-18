import type { Story, StoryStatus } from '@/types/story'

/**
 * A success story as the member reads it: the coach's status labels ("Üye onayı bekleniyor") turned to the member's
 * side, and what the one button they can press does.
 */
const MEMBER_STATUS: Record<StoryStatus, string> = {
  DRAFT: 'Taslak',
  AWAITING_CONSENT: 'Onayını bekliyor',
  CONSENTED: 'Onay verdin · henüz yayında değil',
  PUBLISHED: 'Onay verdin · sitede yayında',
  DECLINED: 'Kabul etmedin',
  REVOKED: 'Onayını geri çektin',
}

export function memberStoryStatus(story: Pick<Story, 'status'>): string {
  return MEMBER_STATUS[story.status]
}

/** What the member can do now: answer, take the consent back, or nothing. */
export function storyAction(story: Pick<Story, 'status'>): 'answer' | 'revoke' | null {
  if (story.status === 'AWAITING_CONSENT') return 'answer'
  if (story.status === 'CONSENTED' || story.status === 'PUBLISHED') return 'revoke'
  return null
}

/** Only the stories the member was asked about: a draft has not reached them yet. */
export function storiesForMember<T extends Pick<Story, 'status'>>(stories: readonly T[]): T[] {
  return stories.filter((story) => story.status !== 'DRAFT')
}
