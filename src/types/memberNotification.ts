/** One entry in the member's own notification channel: what happened and where to read it. */
export interface MemberNotification {
  id: string
  title: string
  linkPath: string
  createdAt: string
  unread: boolean
}
