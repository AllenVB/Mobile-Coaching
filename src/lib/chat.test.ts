import { describe, expect, it } from 'vitest'

import { attachmentPath, attachmentUploadPath, bodyOf, captionOf, chatRows, dayLabel, dayOf, durationText, timeText, youtubeVideo } from '@/lib/chat'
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
    expect(rows.map((row) => (row.kind === 'day' ? `day:${row.day}` : row.kind === 'outgoing' ? row.key : `${row.message.id}${row.mine ? ':mine' : ''}${row.seen ? ':seen' : ''}`))).toEqual([
      'day:2026-11-30',
      '1:mine:seen',
      '2',
      'day:2026-12-01',
      '3:mine',
    ])
  })

  it('puts what is on its way at the end, under its own day', () => {
    const rows = chatRows([message('1', 'COACH', '2026-11-30T09:00:00Z')], 'MEMBER', [{ key: 'k', body: 'Geliyorum', at: '2026-12-01T09:00:00Z', after: null, status: 'sending' }])
    expect(rows.map((row) => row.key)).toEqual(['day-2026-11-30', '1', 'day-2026-12-01', 'k'])
  })

  it('names a photo or a voice note sent without text', () => {
    expect(bodyOf({ body: '', attachment: { kind: 'IMAGE', contentType: 'image/jpeg', sizeBytes: 1, durationSeconds: null } })).toBe('📷 Fotoğraf')
    expect(bodyOf({ body: ' ', attachment: { kind: 'AUDIO', contentType: 'audio/mp4', sizeBytes: 1, durationSeconds: 4 } })).toBe('🎤 Sesli mesaj')
    expect(bodyOf({ body: 'Selam' })).toBe('Selam')
  })
})

describe('attachments and links', () => {
  it('reads photos and voice notes through the reader’s own side', () => {
    expect(attachmentPath('m1', 'MEMBER')).toBe('/api/member/messages/m1/attachment')
    expect(attachmentPath('m1', 'COACH')).toBe('/api/admin/messages/m1/attachment')
    expect(attachmentUploadPath()).toBe('/api/member/messages/attachments')
    expect(attachmentUploadPath('u9')).toBe('/api/admin/members/u9/messages/attachments')
  })

  it('writes durations as m:ss', () => {
    expect(durationText(7)).toBe('0:07')
    expect(durationText(90)).toBe('1:30')
    expect(durationText(-3)).toBe('0:00')
  })

  it('recognises YouTube links and their start time, and nothing else', () => {
    expect(youtubeVideo('https://youtu.be/dQw4w9WgXcQ?t=42')).toEqual({ id: 'dQw4w9WgXcQ', startSeconds: 42 })
    expect(youtubeVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({ id: 'dQw4w9WgXcQ', startSeconds: 0 })
    expect(youtubeVideo('https://youtube.com/shorts/abcDEF12345')).toEqual({ id: 'abcDEF12345', startSeconds: 0 })
    expect(youtubeVideo('https://vimeo.com/123')).toBeNull()
    expect(youtubeVideo('video')).toBeNull()
  })
})

describe('captions', () => {
  it('hides the server’s placeholder text under a photo or voice note, keeps a real caption', () => {
    const image = { kind: 'IMAGE' as const, contentType: 'image/jpeg', sizeBytes: 1, durationSeconds: null }
    expect(captionOf({ body: '📷 Fotoğraf', attachment: image })).toBeNull()
    expect(captionOf({ body: 'Bugünkü pump', attachment: image })).toBe('Bugünkü pump')
    expect(captionOf({ body: '🎤 Sesli mesaj', attachment: { ...image, kind: 'AUDIO', durationSeconds: 3 } })).toBeNull()
    expect(captionOf({ body: 'Selam', attachment: null })).toBe('Selam')
  })
})
