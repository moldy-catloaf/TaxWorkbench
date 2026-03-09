import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api, ApiError, getKoreanErrorMessage } from '@/shared/lib/api-client'

export function useDeleteItem() {
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null)

  const requestDelete = useCallback((id: number) => {
    setPendingDeleteId(id)
  }, [])

  const cancelDelete = useCallback(() => {
    setPendingDeleteId(null)
  }, [])

  const confirmDelete = useCallback(async () => {
    if (pendingDeleteId === null) return
    const id = pendingDeleteId
    setPendingDeleteId(null)

    const store = useWorkItemIndex.getState()
    const original = store.items.get(id)
    if (!original) return

    // Optimistic remove
    store.removeItems([id])

    try {
      await api.delete(`/work-items/${id}`)
      toast.success('삭제됨')
    } catch (error) {
      // Rollback
      store.updateItem(original)
      const message = error instanceof ApiError
        ? getKoreanErrorMessage(error.problem)
        : '삭제 실패'
      toast.error(message)
    }
  }, [pendingDeleteId])

  return { pendingDeleteId, requestDelete, cancelDelete, confirmDelete }
}
