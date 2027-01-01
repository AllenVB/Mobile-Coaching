import { describe, expect, it } from 'vitest'

import { itemKey, nextItem, seenUntil, waitingText } from '@/lib/replyQueue'
import type { ReplyQueueItem } from '@/types/replyQueue'

const item = (id: string, waitingSince = '2027-01-01T08:00:00Z', messages: string[] = []): ReplyQueueItem =>
  ({ kind: 'MESSAGE', id, memberId: id, fullName: id, waitingSince, messages: messages.map((createdAt) => ({ createdAt })), checkIn: null, formCheck: null }) as unknown as ReplyQueueItem

describe('reply queue', () => {
  it('goes to the next one and ends', () => {
    const queue = [item('a'), item('b')]
    expect(nextItem(queue, new Set())?.id).toBe('a')
    expect(nextItem(queue, new Set([itemKey(queue[0])]))?.id).toBe('b')
    expect(nextItem(queue, new Set(queue.map(itemKey)))).toBeNull()
  })

  it('shows a student again who wrote after the answer', () => {
    const handled = new Set([itemKey(item('a'))])
    expect(nextItem([item('a', '2027-01-01T09:00:00Z')], handled)?.id).toBe('a')
  })

  it('marks as read only up to the newest message shown', () => {
    expect(seenUntil(item('a', undefined, ['2027-01-01T08:00:00.123456Z', '2027-01-01T08:05:00.5Z']))).toBe('2027-01-01T08:05:00.5Z')
    expect(seenUntil(item('a'))).toBeNull()
  })

  it('says how long it has waited', () => {
    const now = Date.parse('2027-01-04T08:00:00Z')
    expect(waitingText('2027-01-04T07:48:00Z', now)).toBe('12 dakikadır bekliyor')
    expect(waitingText('2027-01-04T03:00:00Z', now)).toBe('5 saattir bekliyor')
    expect(waitingText('2027-01-01T08:00:00Z', now)).toBe('3 gündür bekliyor')
  })
})
