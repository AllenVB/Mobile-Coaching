/** Only the iPhone has Live Activities (`RestActivity.ios.tsx`); elsewhere the notification at the end is enough. */
const RestActivity = {
  start(_props: { startsAt: number; endsAt: number }, _url?: string, _staleDate?: Date): unknown {
    return null
  },
  getInstances(): { end(policy?: 'immediate'): Promise<void> }[] {
    return []
  },
}

export default RestActivity
