import { useEffect } from 'react'
import { toast } from 'sonner'
import { useUIStore } from '@/stores/ui-store'
import { useUndoStore } from '@/stores/undo-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api, ApiError } from '@/shared/lib/api-client'
import type { WorkItemSummary } from '@/shared/types/api'

/**
 * Global keyboard shortcuts (Tier 2-3).
 * Tier 1 (grid navigation) is handled in WorkbenchTable.
 * Ctrl+K and Ctrl+F are handled in CommandPalette and SearchOverlay respectively.
 */
export function useGlobalKeyboard() {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)

      // Ctrl+Z: Undo last change
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        // Allow Ctrl+Z in text inputs for normal undo behavior
        if (isTyping) return
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        const entry = useUndoStore.getState().pop()
        if (!entry) {
          toast.info('실행취소할 항목이 없습니다', { duration: 1500 })
          return
        }
        // Optimistic rollback in UI
        const store = useWorkItemIndex.getState()
        const current = store.items.get(entry.itemId)
        if (current) {
          const rolledBack = { ...current, [entry.field]: entry.oldValue }
          store.updateItem(rolledBack as WorkItemSummary)
        }
        // Send rollback to server (async, fire-and-forget with toast)
        ;(async () => {
          const fieldName = entry.field
          const isStatusField = fieldName === 'status'
          const endpoint = isStatusField
            ? `/work-items/${entry.itemId}/status`
            : `/work-items/${entry.itemId}`
          const body = isStatusField
            ? { status: entry.oldValue }
            : { fields: { [fieldName]: entry.oldValue } }
          try {
            if (current) {
              api.setEtag(endpoint, `"${current.version}"`)
            }
            const result = await api.patch<WorkItemSummary>(endpoint, body)
            useWorkItemIndex.getState().updateItem(result)
            toast.success('실행취소 완료', { duration: 2000 })
          } catch (err) {
            try {
              const serverItem = await api.get<WorkItemSummary>(`/work-items/${entry.itemId}`)
              useWorkItemIndex.getState().updateItem(serverItem)
            } catch { /* ignore */ }
            const detail = err instanceof ApiError && err.problem
              ? (err.problem.detail ?? err.problem.title ?? `HTTP ${err.status}`)
              : '알 수 없는 오류'
            toast.error(`실행취소 실패: ${detail}`)
          }
        })()
        return
      }

      // Alt+N: New work item (Ctrl+N is reserved by browser for new window)
      if (e.altKey && e.key === 'n') {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        useUIStore.getState().toggleCreateDialog()
        return
      }

      // Alt+E: Export dialog — always intercept
      if (e.altKey && e.key === 'e') {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        useUIStore.getState().toggleExportDialog()
        return
      }

      // Alt+H: Recent changes panel — always intercept
      if (e.altKey && e.key === 'h') {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        const store = useUIStore.getState()
        store.setRecentChangesOpen(!store.isRecentChangesOpen)
        return
      }

      // Below: skip if typing in input
      if (isTyping) return

      // / : Focus first input/select in QuickFilters area
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        const quickFilters = document.querySelector('[data-quick-filters]')
        if (quickFilters) {
          const focusable = quickFilters.querySelector<HTMLElement>('input, select')
          focusable?.focus()
        }
      }
    }

    // Use capture phase to intercept before browser handles the shortcut
    document.addEventListener('keydown', handleKey, true)
    return () => document.removeEventListener('keydown', handleKey, true)
  }, [])
}
