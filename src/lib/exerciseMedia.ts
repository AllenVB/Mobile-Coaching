import type { Exercise } from '@/types/training'

/**
 * Where an exercise's demonstration lives (website: ExerciseImage, ExerciseVideo). The image is the coach's upload,
 * served with the session token; the video is a YouTube one, opened in the YouTube app or the browser rather than
 * played inside the app, so a day of a dozen exercises loads nothing until the member asks for it.
 */

/** The image's address; the version keeps a replaced picture from showing the old one from the cache. */
export function exerciseImagePath(exercise: Pick<Exercise, 'id' | 'imageUpdatedAt'>, side: 'member' | 'admin' = 'member'): string {
  return `/api/${side}/exercises/${exercise.id}/image?v=${encodeURIComponent(exercise.imageUpdatedAt ?? '')}`
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

/**
 * The video to open: built from the YouTube id alone (never the stored link), or an old catalogue link that is not
 * YouTube when it is a web address. Null when there is nothing to open.
 */
export function exerciseVideoUrl(exercise: Pick<Exercise, 'video' | 'videoUrl'>): string | null {
  const video = exercise.video
  if (video && VIDEO_ID.test(video.id)) {
    const start = Math.max(0, Math.floor(video.startSeconds))
    return `https://www.youtube.com/watch?v=${video.id}${start > 0 ? `&t=${start}s` : ''}`
  }
  if (!video && exercise.videoUrl && /^https?:\/\//i.test(exercise.videoUrl.trim())) return exercise.videoUrl.trim()
  return null
}
