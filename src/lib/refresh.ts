import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

/**
 * Pull to refresh for a screen made of many cards: everything the open screens show is asked for again, so nothing
 * on the page is left old. The spinner stays until the last answer is in; without a connection it just goes away.
 */
export function useRefreshAll(): { refreshing: boolean; refresh: () => void } {
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)
  const refresh = useCallback(() => {
    setRefreshing(true)
    void queryClient.refetchQueries({ type: 'active' }).finally(() => setRefreshing(false))
  }, [queryClient])
  return { refreshing, refresh }
}
