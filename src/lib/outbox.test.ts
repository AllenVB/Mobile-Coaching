import { describe, expect, it } from 'vitest'

import { newestAt, settleInterrupted, stillOutgoing, type Outgoing } from '@/lib/outbox'
import type { Message } from '@/types/message'

const message = (id: string, body: string, createdAt: string, sender: Message['sender'] = 'MEMBER'): Message => ({ id, sender, body, createdAt, readAt: null })
const entry = (over: Partial<Outgoing> = {}): Outgoing => ({ key: 'k', body: 'Selam', at: '2026-12-29T10:00:00Z', after: '2026-12-29T09:00:00Z', status: 'failed', ...over })

describe('messages on their way', () => {
  it('knows the newest message whatever the order', () => {
    expect(newestAt(undefined)).toBeNull()
    expect(newestAt([message('2', 'b', '2026-12-29T09:00:00Z'), message('1', 'a', '2026-12-28T09:00:00Z')])).toBe('2026-12-29T09:00:00Z')
  })

  it('drops one that arrived although its answer was lost', () => {
    expect(stillOutgoing([entry()], [message('1', 'Selam', '2026-12-29T10:00:02Z')], 'MEMBER')).toEqual([])
  })

  it('keeps one when the same words are older, or the other side wrote them', () => {
    const messages = [message('1', 'Selam', '2026-12-29T09:00:00Z'), message('2', 'Selam', '2026-12-29T10:00:02Z', 'COACH')]
    expect(stillOutgoing([entry()], messages, 'MEMBER')).toHaveLength(1)
  })

  it('counts one arrived message for one of two equal ones', () => {
    const left = stillOutgoing([entry({ key: 'a' }), entry({ key: 'b' })], [message('1', 'Selam', '2026-12-29T10:00:02Z')], 'MEMBER')
    expect(left.map((row) => row.key)).toEqual(['b'])
  })

  it('offers what was interrupted by closing the app again', () => {
    expect(settleInterrupted([entry({ status: 'sending' })])[0].status).toBe('failed')
  })
})
