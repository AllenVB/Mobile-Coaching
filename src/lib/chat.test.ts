import { describe, expect, it } from 'vitest'

import { bodyOf, chatRows, dayLabel, dayOf, timeText } from '@/lib/chat'
import type { Message } from '@/types/message'

function message(id: string, sender: Message['sender'], createdAt: string, readAt: string | null = null, body = 'Merhaba'): Message {
  return { id, sender, body, createdAt, readAt }
}

describe('chat', () => {
  it('reads times and days on an Istanbul clock', () => {
    expect(timeText('2026-12-01T11:05:00Z')).toBe('14:05')
    expect(dayOf('2026-12-01T22:30:00Z')).toBe('2026-12-02')
    expect(dayLabel('2026-12-01', '2026-12-01')).toBe('Bugün')
    expect(dayLabel('2026-11-30', '2026-12-01')).toBe('Dün')
    expect(dayLabel('2026-11-28', '2026-12-01')).toBe('28 Kasım')
  })

  it('puts a day separator before each new day and marks the newest seen message of mine', () => {
    const rows = chatRows(
      [
        message('3', 'MEMBER', '2026-12-01T09:00:00Z', null),
        message('1', 'MEMBER', '2026-11-30T09:00:00Z', '2026-11-30T10:00:00Z'),
        message('2', 'COACH', '2026-11-30T10:05:00Z', '2026-11-30T11:00:00Z'),
      ],
      'MEMBER',
    )
    expect(rows.map((row) => (row.kind === 'day' ? `day:${row.day}` : `${row.message.id}${row.mine ? ':mine' : ''}${row.seen ? ':seen' : ''}`))).toEqual([
      'day:2026-11-30',
      '1:mine:seen',
      '2',
      'day:2026-12-01',
      '3:mine',
    ])
  })

  it('names a photo or a voice note sent without text', () => {
    expect(bodyOf({ body: '', attachment: { kind: 'IMAGE', contentType: 'image/jpeg', sizeBytes: 1, durationSeconds: null } })).toBe('📷 Fotoğraf')
    expect(bodyOf({ body: ' ', attachment: { kind: 'AUDIO', contentType: 'audio/mp4', sizeBytes: 1, durationSeconds: 4 } })).toBe('🎤 Sesli mesaj')
    expect(bodyOf({ body: 'Selam' })).toBe('Selam')
  })
})
