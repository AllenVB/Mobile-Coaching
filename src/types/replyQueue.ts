import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { Message } from '@/types/message'

/** Something a student waits for the coach's answer to: unread messages, a weekly note or a form video. */
export interface ReplyQueueItem {
  kind: 'MESSAGE' | 'CHECK_IN' | 'FORM_CHECK'
  /** The check-in or the form video; the student for messages. */
  id: string
  memberId: string
  fullName: string
  waitingSince: string
  messages: Message[] | null
  checkIn: CheckIn | null
  formCheck: FormCheck | null
}
