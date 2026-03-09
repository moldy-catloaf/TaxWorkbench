import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUndoStore } from '@/stores/undo-store'
import { api, ApiError } from '@/shared/lib/api-client'
import { globalProcessing } from '../components/GlobalProcessingBar'
import type { WorkItemSummary, BulkUpdateResponse } from '@/shared/types/api'

interface UseBulkUpdateOptions {
  /** Called after the update completes (success or failure) */
  onSettled?: () => void
}

/**
 * Shared hook for bulk-updating work items with optimistic update + rollback.
 *
 * Key optimization: uses patchItems() for a SINGLE Map copy + SINGLE render
 * instead of N individual updateItem() calls (which would cause N Map copies + N renders).
 */
export function useBulkUpdate(options?: UseBulkUpdateOptions) {
  const { onSettled } = options ?? {}
  const [isProcessing, setIsProcessing] = useState(false)
  const queryClient = useQueryClient()

  const applyBulkUpdate = useCallback(
    async (ids: number[], field: string, value: unknown) => {
      setIsProcessing(true)
      globalProcessing.start()
      const store = useWorkItemIndex.getState()

      // Snapshot originals for rollback — just collect references, no Map copy
      const originals: WorkItemSummary[] = []
      for (const id of ids) {
        const item = store.items.get(id)
        if (item) originals.push(item)
      }

      // Push each item's old value to undo stack (for Ctrl+Z)
      const undoStore = useUndoStore.getState()
      for (const item of originals) {
        const oldValue = item[field as keyof WorkItemSummary]
        if (oldValue !== value) {
          undoStore.push({ itemId: item.id, field, oldValue, newValue: value })
        }
      }

      // Optimistic update — SINGLE Map copy + SINGLE render for all items
      store.patchItems(ids, { [field]: value } as Partial<WorkItemSummary>)

      try {
        try {
          const result = await api.patch<BulkUpdateResponse>('/work-items/bulk', {
            ids,
            fields: { [field]: value },
          })

          // Apply server response — single batch update
          if (result.updatedItems && result.updatedItems.length > 0) {
            useWorkItemIndex.getState().updateItems(result.updatedItems)
          }

          const failCount = result.failed?.length ?? 0
          if (failCount === 0) {
            toast.success(`${ids.length}건 변경 완료`)
          } else if (failCount === ids.length) {
            const reason = result.failed?.[0]?.reason ?? ''
            toast.error(
              `${ids.length}건 변경 실패${reason ? ': ' + reason : ''}`,
              { duration: 5000 },
            )
            // Rollback all — single batch update
            useWorkItemIndex.getState().updateItems(originals)
          } else {
            const reasons = result.failed
              ?.map((f: { reason?: string }) => f.reason)
              .filter(Boolean)
            const reasonStr = reasons?.length ? ` (${reasons[0]})` : ''
            toast.warning(
              `${ids.length - failCount}건 성공, ${failCount}건 실패${reasonStr}`,
              { duration: 5000 },
            )
            // Rollback only failed items — single batch update
            const failedIds = new Set(result.failed.map((f: { id: number }) => f.id))
            const failedOriginals = originals.filter((o) => failedIds.has(o.id))
            if (failedOriginals.length > 0) {
              useWorkItemIndex.getState().updateItems(failedOriginals)
            }
          }
        } catch (err) {
          // Rollback all on network error — single batch update
          useWorkItemIndex.getState().updateItems(originals)
          const detail =
            err instanceof ApiError && err.problem
              ? (err.problem.detail ?? err.problem.title ?? `HTTP ${err.status}`)
              : err instanceof Error
                ? err.message
                : '알 수 없는 오류'
          toast.error(`일괄 변경 실패: ${detail}`, { duration: 5000 })
        }

        // Invalidate change history so RecentChangesPanel shows new entries
        queryClient.invalidateQueries({ queryKey: ['recent-changes'] })
      } finally {
        globalProcessing.end()
        setIsProcessing(false)
        onSettled?.()
      }
    },
    [onSettled],
  )

  return { applyBulkUpdate, isProcessing }
}
