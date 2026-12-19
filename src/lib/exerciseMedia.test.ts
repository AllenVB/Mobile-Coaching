import { describe, expect, it } from 'vitest'

import { exerciseImagePath, exerciseVideoUrl } from './exerciseMedia'

describe('exercise media', () => {
  it('versions the image address', () => {
    expect(exerciseImagePath({ id: 'e1', imageUpdatedAt: '2026-12-01T10:00:00Z' })).toBe('/api/member/exercises/e1/image?v=2026-12-01T10%3A00%3A00Z')
    expect(exerciseImagePath({ id: 'e1', imageUpdatedAt: null })).toBe('/api/member/exercises/e1/image?v=')
    expect(exerciseImagePath({ id: 'e1', imageUpdatedAt: null }, 'admin')).toBe('/api/admin/exercises/e1/image?v=')
  })

  it('builds the YouTube address from the id and start only', () => {
    expect(exerciseVideoUrl({ video: { id: 'dQw4w9WgXcQ', startSeconds: 42.7 }, videoUrl: 'https://youtu.be/x' })).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s')
    expect(exerciseVideoUrl({ video: { id: 'dQw4w9WgXcQ', startSeconds: 0 }, videoUrl: null })).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(exerciseVideoUrl({ video: { id: 'bad id"><', startSeconds: 0 }, videoUrl: null })).toBeNull()
  })

  it('keeps an old web link and drops anything else', () => {
    expect(exerciseVideoUrl({ video: null, videoUrl: ' https://vimeo.com/1 ' })).toBe('https://vimeo.com/1')
    expect(exerciseVideoUrl({ video: null, videoUrl: 'javascript:alert(1)' })).toBeNull()
    expect(exerciseVideoUrl({ video: null, videoUrl: null })).toBeNull()
  })
})
