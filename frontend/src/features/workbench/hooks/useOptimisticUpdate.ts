import { useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUIStore } from '@/stores/ui-store'
import type { ConflictField } from '@/stores/ui-store'
import { api, ApiError } from '@/shared/lib/api-client'
import { useUndoStore } from '@/stores/undo-store'
import type { WorkItemSummary } from '@/shared/types/api'

const DEBOUNCE_MS = 300

interface PendingUpdate {
  timer: ReturnType<typeof setTimeout>
  original: WorkItemSummary
  changes: Record<string, unknown>
}

export function useOptimisticUpdate() {
  const pendingUpdates = useRef<Map<number, PendingUpdate>>(new Map())
  const queryClient = useQueryClient()

  const updateField = useCallback(
    (itemId: number, field: string, value: unknown) => {
      const store = useWorkItemIndex.getState()
      const current = store.items.get(itemId)
      if (!current) return

      // Store original if first pending change for this item
      const existing = pendingUpdates.current.get(itemId)
      const original = existing?.original ?? { ...current }

      // Clear existing debounce timer
      if (existing?.timer) {
        clearTimeout(existing.timer)
      }

      // Push to undo stack (record what the old value was)
      const oldValue = current[field as keyof WorkItemSummary]
      if (oldValue !== value) {
        useUndoStore.getState().push({ itemId, field, oldValue, newValue: value })
      }

      // Optimistic update in store
      const updated = { ...current, [field]: value }
      store.updateItem(updated)

      // Accumulate changes
      const changes = { ...(existing?.changes ?? {}), [field]: value }

      // Set debounce timer
      const timer = setTimeout(async () => {
        pendingUpdates.current.delete(itemId)

        try {
          // Split status changes from field changes - status uses dedicated endpoint
          const { status: statusChange, ...fieldChanges } = changes
          const hasStatusChange = 'status' in changes
          const hasFieldChanges = Object.keys(fieldChanges).length > 0

          let result: WorkItemSummary | undefined

          // Set ETag from item version for optimistic locking
          api.setEtag(`/work-items/${itemId}`, `"${original.version}"`)
          api.setEtag(`/work-items/${itemId}/status`, `"${original.version}"`)

          if (hasStatusChange) {
            result = await api.patch<WorkItemSummary>(
              `/work-items/${itemId}/status`,
              { status: statusChange },
            )
          }

          if (hasFieldChanges) {
            // Use latest version if status was changed first
            if (result) {
              api.setEtag(`/work-items/${itemId}`, `"${result.version}"`)
            }
            result = await api.patch<WorkItemSummary>(
              `/work-items/${itemId}`,
              { fields: fieldChanges },
            )
          }

          // Update with server response (includes new version)
          if (result) {
            useWorkItemIndex.getState().updateItem(result)
          }
          toast.success('저장됨', { duration: 2000 })
          // Refresh change history
          queryClient.invalidateQueries({ queryKey: ['recent-changes'] })
        } catch (error) {
          // Rollback on failure
          useWorkItemIndex.getState().updateItem(original)

          if (error instanceof ApiError && error.status === 409) {
            // Fetch server's current state for 3-way merge
            try {
              const serverItem = await api.get<WorkItemSummary>(`/work-items/${itemId}`)
              const conflicts: ConflictField[] = []
              for (const [fieldName, myValue] of Object.entries(changes)) {
                const origVal = String(original[fieldName as keyof WorkItemSummary] ?? '')
                const myVal = String(myValue ?? '')
                const srvVal = String(serverItem[fieldName as keyof WorkItemSummary] ?? '')
                if (myVal !== srvVal) {
                  conflicts.push({ fieldName, original: origVal, mine: myVal, server: srvVal })
                }
              }
              if (conflicts.length > 0) {
                useUIStore.getState().setConflictData({
                  itemId,
                  conflicts,
                  serverItem,
                  myChanges: changes,
                })
              } else {
                // No real conflict — server already has same values
                useWorkItemIndex.getState().updateItem(serverItem)
                toast.info('서버와 동일한 값입니다')
              }
            } catch {
              toast.warning('다른 사용자가 수정했습니다', {
                action: { label: '새로고침', onClick: () => window.location.reload() },
              })
            }
          } else {
            // Suppress repeated network errors (backend offline)
            const isNetworkError = error instanceof TypeError && error.message.includes('fetch')
            if (!isNetworkError) {
              const detail = error instanceof ApiError && error.problem
                ? (error.problem.detail ?? error.problem.title ?? `HTTP ${error.status}`)
                : '알 수 없는 오류'
              toast.error(`저장 실패: ${detail}`, {
                duration: 5000,
                action: {
                  label: '재시도',
                  onClick: () => updateField(itemId, field, value),
                },
              })
            }
          }
        }
      }, DEBOUNCE_MS)

      pendingUpdates.current.set(itemId, { timer, original, changes })
    },
    [],
  )

  return { updateField }
}
