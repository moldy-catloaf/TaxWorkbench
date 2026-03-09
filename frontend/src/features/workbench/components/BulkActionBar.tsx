import { useState, useCallback, useRef, useEffect } from 'react'
import { useSelectionStore } from '@/stores/selection-store'
import type { WorkStatus } from '@/shared/types/api'
import { STATUS_OPTIONS as IMPORTED_STATUS_OPTIONS } from '@/shared/lib/labels'
import { useAssigneeList } from '../hooks/useAssigneeList'
import { useBulkUpdate } from '../hooks/useBulkUpdate'

const STATUS_OPTIONS = IMPORTED_STATUS_OPTIONS as { value: WorkStatus; label: string }[]

interface BulkActionBarProps {
  onRequestBulkDelete: () => void
}

export function BulkActionBar({ onRequestBulkDelete }: BulkActionBarProps) {
  const count = useSelectionStore((s) => Object.keys(s._selected).length)
  const clear = useSelectionStore((s) => s.clear)
  const [statusOpen, setStatusOpen] = useState(false)
  const [assigneeOpen, setAssigneeOpen] = useState(false)
  const statusRef = useRef<HTMLDivElement>(null)
  const assigneeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusOpen(false)
      }
      if (assigneeRef.current && !assigneeRef.current.contains(e.target as Node)) {
        setAssigneeOpen(false)
      }
    }
    if (statusOpen || assigneeOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [statusOpen, assigneeOpen])

  const assigneeList = useAssigneeList()

  const handleSettled = useCallback(() => {
    setStatusOpen(false)
    setAssigneeOpen(false)
    clear()
  }, [clear])

  const { applyBulkUpdate, isProcessing } = useBulkUpdate({ onSettled: handleSettled })

  const bulkUpdateStatus = useCallback(async (status: WorkStatus) => {
    const ids = useSelectionStore.getState().ids()
    await applyBulkUpdate(ids, 'status', status)
  }, [applyBulkUpdate])

  const bulkUpdateAssignee = useCallback(async (assignee: string | null) => {
    const ids = useSelectionStore.getState().ids()
    await applyBulkUpdate(ids, 'assignee', assignee)
  }, [applyBulkUpdate])

  if (count === 0) return null

  return (
    <div className="relative flex items-center gap-3 px-4 py-2 bg-[var(--color-surface-raised)] border-b border-[var(--color-border)]">
      {/* Indeterminate progress bar during bulk operation */}
      {isProcessing && (
        <div className="absolute bottom-0 left-0 right-0 h-[3px] overflow-hidden">
          <div className="h-full bg-[var(--color-brand-accent)] animate-indeterminate-bar" />
        </div>
      )}

      {isProcessing ? (
        <>
          <span className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-primary)]">
            <span className="flex items-center gap-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-1" />
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-2" />
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-3" />
            </span>
            {count.toLocaleString()}건 처리 중…
          </span>
        </>
      ) : (
        <>
          <span className="text-xs font-medium text-[var(--color-text-primary)]">
            {count.toLocaleString()}건 선택됨
          </span>

          <button
            className="text-xs text-[var(--color-text-link)] hover:underline"
            onClick={clear}
          >
            선택 해제
          </button>

          <div className="h-4 w-px bg-[var(--color-border)]" />

          {/* Status dropdown */}
          <div className="relative" ref={statusRef}>
            <button
              className="px-2 py-1 text-xs rounded border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-row-hover)]"
              onClick={() => setStatusOpen(!statusOpen)}
            >
              상태 변경 ▾
            </button>
            {statusOpen && (
              <div className="absolute top-full mt-1 left-0 min-w-[120px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className="flex items-center w-full px-3 py-1.5 text-xs hover:bg-[var(--color-row-hover)]"
                    onClick={() => bulkUpdateStatus(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Assignee dropdown — registered assignees */}
          <div className="relative" ref={assigneeRef}>
            <button
              className="px-2 py-1 text-xs rounded border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-row-hover)]"
              onClick={() => setAssigneeOpen(!assigneeOpen)}
            >
              담당자 변경 ▾
            </button>
            {assigneeOpen && (
              <div className="absolute top-full mt-1 left-0 min-w-[140px] max-h-[240px] overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
                <button
                  className="flex items-center w-full px-3 py-1.5 text-xs hover:bg-[var(--color-row-hover)] text-[var(--color-text-tertiary)] italic"
                  onClick={() => bulkUpdateAssignee(null)}
                >
                  미배정
                </button>
                {assigneeList.map((name) => (
                  <button
                    key={name}
                    className="flex items-center w-full px-3 py-1.5 text-xs hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]"
                    onClick={() => bulkUpdateAssignee(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-[var(--color-border)]" />

          <button
            className="px-2 py-1 text-xs rounded border border-[var(--color-error)] text-[var(--color-error)] hover:bg-[var(--color-error-bg)]"
            onClick={onRequestBulkDelete}
          >
            삭제
          </button>
        </>
      )}
    </div>
  )
}
