import type { Message, MessageSender } from '@/types/message'

/**
 * Text messages on their way: the bubble stands in the conversation the moment it is written, and one that could not be
 * sent stays there, with its text, until it is sent again or removed. Kept on the phone with the other answers
 * (`queryCache.ts`), so an unsent message survives closing the app.
 */
export interface Outgoing {
  key: string
  body: string
  /** When it was written, on the phone's clock; for showing only. */
  at: string
  /** The newest message in the conversation at that moment, on the server's clock; null in an empty one. */
  after: string | null
  status: 'sending' | 'failed'
  /** Why it failed, in the server's words. */
  error?: string
}

export function newestAt(messages: readonly Message[] | undefined): string | null {
  return (messages ?? []).reduce<string | null>((newest, message) => (newest === null || message.createdAt > newest ? message.createdAt : newest), null)
}

/**
 * What still has to be shown as on its way. A send whose answer was lost may have arrived all the same; when the
 * conversation holds my same words from after I wrote them, it did, and offering "tekrar dene" would send them twice.
 */
export function stillOutgoing(outbox: readonly Outgoing[], messages: readonly Message[] | undefined, me: MessageSender): Outgoing[] {
  const claimed = new Set<string>()
  return outbox.filter((entry) => {
    const arrived = (messages ?? []).find(
      (message) => message.sender === me && !claimed.has(message.id) && message.body.trim() === entry.body.trim() && (entry.after === null || message.createdAt > entry.after),
    )
    if (arrived) claimed.add(arrived.id)
    return !arrived
  })
}

/** After a restart nothing is on its way any more: what was, did not get an answer. */
export function settleInterrupted(outbox: readonly Outgoing[]): Outgoing[] {
  return outbox.map((entry) => (entry.status === 'sending' ? { ...entry, status: 'failed' } : entry))
}
