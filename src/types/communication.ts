/** The coach's "İletişim" card (s2000Coaching → frontend/src/api/communicationApi.ts). */
export interface CommunicationMetrics {
  activeStudents: number
  coachMessages: number
  studentMessages: number
  /** Last 7 days, both directions, per active student. */
  messagesPerStudent: number
  averageReplyMinutes: number | null
  replies: number
  waitingOver24h: number
  /** Monday of the last finished week. */
  checkInWeek: string
  checkInsSubmitted: number
  moodAnswered: number
  silentCount: number
  silent: { memberId: string; fullName: string; lastMessageAt: string | null }[]
}

/** The coach's reply times over the last 30 days (s2000Coaching → frontend/src/api/messagesApi.ts). */
export interface ReplyStats {
  /** Average minutes from a student's first unanswered message to the coach's reply; null with no replies. */
  averageMinutes: number | null
  replies: number
  waitingOver24h: number
}
