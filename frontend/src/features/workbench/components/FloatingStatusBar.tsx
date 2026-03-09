import { useState, useCallback } from 'react'
import { useReactTable } from '@tanstack/react-table'
import type { WorkItemSummary, WorkStatus } from '@/shared/types/api'
import type { SelectionRange } from '../types'
import type { SelectionBounds } from '../hooks/useCellSelection'
import { useAssigneeList } from '../hooks/useAssigneeList'
import { useBulkUpdate } from '../hooks/useBulkUpdate'
import { CalendarPicker } from './CalendarPicker'
import {
  TYPE_FILTER_OPTIONS,
  TAX_TYPE_FILTER_OPTIONS,
} from '@/shared/lib/labels'

const workTypeOptions = TYPE_FILTER_OPTIONS.filter((o) => o.value !== '')
const taxTypeOptions = TAX_TYPE_FILTER_OPTIONS.filter((o) => o.value !== '')

const BULK_STATUS_OPTIONS: { value: WorkStatus; label: string }[] = [
  { value: 'TODO', label: '할일' },
  { value: 'IN_PROGRESS', label: '진행' },
  { value: 'DONE', label: '완료' },
  { value: 'HOLD', label: '보류' },
]
const BULK_PRIORITY_OPTIONS: { value: string; label: string }[] = [
  { value: 'URGENT', label: '긴급' },
  { value: 'HIGH', label: '높음' },
  { value: 'NORMAL', label: '보통' },
  { value: 'LOW', label: '낮음' },
]

interface FloatingStatusBarProps {
  rows: ReturnType<ReturnType<typeof useReactTable<WorkItemSummary>>['getRowModel']>['rows']
  getSelectionBounds: () => SelectionBounds | null
  selectionRange: SelectionRange | null
}

export function FloatingStatusBar({
  rows,
  getSelectionBounds,
  selectionRange,
}: FloatingStatusBarProps) {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  const [showCalendar, setShowCalendar] = useState(false)
  const assigneeList = useAssigneeList()
  const bounds = getSelectionBounds()

  const handleSettled = useCallback(() => {
    setActiveDropdown(null)
    setShowCalendar(false)
  }, [])

  const { applyBulkUpdate, isProcessing } = useBulkUpdate({ onSettled: handleSettled })

  // Show when any multi-row selection exists (at least 2 rows)
  if (!bounds || !selectionRange) return null
  if (bounds.maxRow - bounds.minRow < 1) return null

  const rowCount = bounds.maxRow - bounds.minRow + 1

  const applyToSelectedRows = async (field: string, value: unknown) => {
    const ids: number[] = []
    for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
      const row = rows[r]
      if (row) ids.push(row.original.id)
    }
    await applyBulkUpdate(ids, field, value)
  }

  // Determine which editable columns are in the selection
  const hasStatus = bounds.minCol <= 6 && bounds.maxCol >= 6
  const hasAssignee = bounds.minCol <= 7 && bounds.maxCol >= 7
  const hasDueDate = bounds.minCol <= 8 && bounds.maxCol >= 8
  const hasPriority = bounds.minCol <= 10 && bounds.maxCol >= 10
  const hasType = bounds.minCol <= 3 && bounds.maxCol >= 3
  const hasTaxType = bounds.minCol <= 4 && bounds.maxCol >= 4

  return (
    <div className="floating-status-bar">
      {/* Indeterminate progress bar during bulk operation */}
      {isProcessing && (
        <div className="absolute bottom-0 left-0 right-0 h-[3px] overflow-hidden rounded-b-xl">
          <div className="h-full bg-[var(--color-brand-accent)] animate-indeterminate-bar" />
        </div>
      )}

      {isProcessing ? (
        <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text-primary)]">
          <span className="flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-1" />
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-2" />
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-3" />
          </span>
          {rowCount}건 처리 중…
        </span>
      ) : (
        <>
        <span className="text-sm font-semibold text-[var(--color-text-primary)]">
          {rowCount}건 선택
        </span>
        <div className="h-5 w-px bg-[var(--color-border)]" />

      {/* Status */}
      {hasStatus && (
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === 'status' ? null : 'status')}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            상태 ▾
          </button>
          {activeDropdown === 'status' && (
            <div className="absolute bottom-full mb-1 left-0 min-w-[120px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
              {BULK_STATUS_OPTIONS.map((opt) => (
                <button key={opt.value} onClick={() => applyToSelectedRows('status', opt.value)}
                  className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]">
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assignee */}
      {hasAssignee && (
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === 'assignee' ? null : 'assignee')}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            담당자 ▾
          </button>
          {activeDropdown === 'assignee' && (
            <div className="absolute bottom-full mb-1 left-0 min-w-[140px] max-h-[240px] overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
              <button onClick={() => applyToSelectedRows('assignee', null)}
                className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-tertiary)] italic">
                미배정
              </button>
              {assigneeList.map((name) => (
                <button key={name} onClick={() => applyToSelectedRows('assignee', name)}
                  className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]">
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tax Type */}
      {hasTaxType && (
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === 'taxType' ? null : 'taxType')}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            세목 ▾
          </button>
          {activeDropdown === 'taxType' && (
            <div className="absolute bottom-full mb-1 left-0 min-w-[120px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
              {taxTypeOptions.map((opt) => (
                <button key={opt.value} onClick={() => applyToSelectedRows('taxType', opt.value)}
                  className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]">
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Due Date */}
      {hasDueDate && (
        <div className="relative">
          <button
            onClick={() => { setShowCalendar(!showCalendar); setActiveDropdown(null) }}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            마감일
          </button>
          {showCalendar && (
            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-50">
              <CalendarPicker
                value=""
                onSelect={(v) => applyToSelectedRows('dueDate', v || null)}
                onCancel={() => setShowCalendar(false)}
              />
            </div>
          )}
        </div>
      )}

      {/* Priority */}
      {hasPriority && (
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === 'priority' ? null : 'priority')}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            우선순위 ▾
          </button>
          {activeDropdown === 'priority' && (
            <div className="absolute bottom-full mb-1 left-0 min-w-[120px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
              {BULK_PRIORITY_OPTIONS.map((opt) => (
                <button key={opt.value} onClick={() => applyToSelectedRows('priority', opt.value)}
                  className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]">
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Type */}
      {hasType && (
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === 'type' ? null : 'type')}
            className="px-3 py-1.5 text-sm rounded-md border border-[var(--color-border)] text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
          >
            유형 ▾
          </button>
          {activeDropdown === 'type' && (
            <div className="absolute bottom-full mb-1 left-0 min-w-[120px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50">
              {workTypeOptions.map((opt) => (
                <button key={opt.value} onClick={() => applyToSelectedRows('type', opt.value)}
                  className="flex items-center w-full px-3 py-2 text-sm hover:bg-[var(--color-row-hover)] text-[var(--color-text-primary)]">
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  )
}
