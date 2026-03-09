import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api } from '@/shared/lib/api-client'
import type { WorkItemSummary } from '@/shared/types/api'

export function DeletedItemsPanel() {
  const isOpen = useUIStore((s) => s.isDeletedViewOpen)
  const setOpen = useUIStore((s) => s.setDeletedViewOpen)
  const [items, setItems] = useState<WorkItemSummary[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    api.get<WorkItemSummary[]>('/work-items/deleted')
      .then(setItems)
      .catch(() => toast.error('삭제 항목을 불러올 수 없습니다'))
      .finally(() => setLoading(false))
  }, [isOpen])

  const restoreItem = useCallback(async (item: WorkItemSummary) => {
    try {
      const result = await api.post<WorkItemSummary>(`/work-items/${item.id}/restore`)
      // Remove from deleted list
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      // Re-add to main index
      useWorkItemIndex.getState().updateItem(result)
      toast.success(`${item.clientName} 복원됨`)
    } catch {
      toast.error('복원 실패')
    }
  }, [])

  if (!isOpen) return null

  return (
    <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
      <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 14 14" fill="none" className="text-[var(--color-text-tertiary)]">
            <path d="M2 4h10M5 4V3a1 1 0 011-1h2a1 1 0 011 1v1M3 4v7a1 1 0 001 1h6a1 1 0 001-1V4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-sm font-semibold text-[var(--color-text-primary)]">
            삭제된 항목
          </span>
          <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
            {items.length}건
          </span>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="p-1 rounded hover:bg-[var(--color-border)] text-[var(--color-text-tertiary)]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="max-h-[240px] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-[var(--color-text-tertiary)]">
            불러오는 중...
          </div>
        ) : items.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-xs text-[var(--color-text-tertiary)]">
            삭제된 항목이 없습니다
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-5 py-2.5 hover:bg-[var(--color-row-hover)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm text-[var(--color-text-primary)] truncate font-medium">
                    {item.clientName}
                  </span>
                  <span className="text-xs text-[var(--color-text-tertiary)]">
                    {item.type === 'FILING' ? '신고' : item.type === 'BOOKKEEPING' ? '기장' : item.type === 'CONSULTING' ? '상담' : '기타'}
                  </span>
                  <span className="text-[13px] tabular-nums text-[var(--color-text-tertiary)]">
                    {new Date(item.updatedAt).toLocaleDateString('ko-KR')}
                  </span>
                </div>
                <button
                  onClick={() => restoreItem(item)}
                  className="shrink-0 px-3 py-1.5 text-xs rounded-md bg-[var(--color-brand-accent)] text-white hover:bg-[var(--color-brand-accent-hover)] transition-colors"
                >
                  복원
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
