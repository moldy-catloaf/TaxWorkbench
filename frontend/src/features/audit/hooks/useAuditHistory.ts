import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api-client'
import type { FieldChangeLog } from '@/shared/types/api'

/** Backend AuditResult shape */
interface AuditResult {
  items: FieldChangeLog[]
  hasMore: boolean
  page: number
  size: number
}

export function useAuditHistory(workItemId: number | null) {
  return useInfiniteQuery({
    queryKey: ['audit-history', workItemId],
    queryFn: async ({ pageParam }) => {
      if (!workItemId) throw new Error('No workItemId')
      const params = new URLSearchParams({
        page: String(pageParam),
        size: '20',
      })

      const result = await api.get<AuditResult>(
        `/work-items/${workItemId}/history?${params.toString()}`,
      )

      return {
        content: result.items,
        hasMore: result.hasMore,
        nextPage: pageParam + 1,
      }
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextPage : undefined,
    enabled: workItemId !== null,
  })
}
