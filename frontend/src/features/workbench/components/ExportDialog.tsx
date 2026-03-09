import { useState, useCallback, useMemo } from 'react'
import { cn } from '@/shared/lib/cn'
import { useUIStore } from '@/stores/ui-store'
import { useFilteredItems } from '../hooks/useFilteredItems'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useFocusTrap } from '@/shared/hooks/useFocusTrap'

interface ExportColumn {
  key: string
  label: string
  checked: boolean
}

const ALL_COLUMNS: Omit<ExportColumn, 'checked'>[] = [
  { key: 'id', label: 'ID' },
  { key: 'clientName', label: '업체명' },
  { key: 'bizNo', label: '사업자번호' },
  { key: 'type', label: '업무유형' },
  { key: 'status', label: '상태' },
  { key: 'assignee', label: '담당자' },
  { key: 'dueDate', label: '마감일' },
  { key: 'priority', label: '우선순위' },
  { key: 'taxType', label: '세목' },
  { key: 'taxYear', label: '귀속연도' },
  { key: 'tags', label: '태그' },
  { key: 'memo', label: '메모' },
  { key: 'createdAt', label: '생성일' },
  { key: 'updatedAt', label: '수정일' },
]

export function ExportDialog() {
  const { isExportDialogOpen, toggleExportDialog, filters } = useUIStore()
  const filteredItems = useFilteredItems()
  const totalCount = useWorkItemIndex((s) => s.loadedCount)

  const [useFilters, setUseFilters] = useState(true)
  const [columns, setColumns] = useState<ExportColumn[]>(
    ALL_COLUMNS.map((c) => ({ ...c, checked: true })),
  )
  const format = 'csv' as const

  const dialogRef = useFocusTrap(isExportDialogOpen)

  const activeFilterLabels = useMemo(() => {
    const labels: string[] = []
    if (filters.statuses.length > 0) labels.push(`상태: ${filters.statuses.join(', ')}`)
    if (filters.assignee) labels.push(`담당자: ${filters.assignee}`)
    if (filters.tier) labels.push(`등급: ${filters.tier}`)
    if (filters.taxType) labels.push(`세목: ${filters.taxType}`)
    if (filters.workType) labels.push(`유형: ${filters.workType}`)
    if (filters.taxYear) labels.push(`연도: ${filters.taxYear}`)
    if (filters.search) labels.push(`검색: "${filters.search}"`)
    if (filters.clientFocus) labels.push(`업체: ${filters.clientFocus}`)
    if (filters.quickFilter) labels.push(`빠른필터: ${filters.quickFilter}`)
    return labels
  }, [filters])

  const exportCount = useFilters ? filteredItems.length : totalCount

  const handleSelectAll = useCallback(() => {
    setColumns((cols) => cols.map((c) => ({ ...c, checked: true })))
  }, [])

  const handleDeselectAll = useCallback(() => {
    setColumns((cols) => cols.map((c) => ({ ...c, checked: false })))
  }, [])

  const toggleColumn = useCallback((key: string) => {
    setColumns((cols) =>
      cols.map((c) => (c.key === key ? { ...c, checked: !c.checked } : c)),
    )
  }, [])

  const handleExport = useCallback(() => {
    const selectedColumns = columns.filter((c) => c.checked).map((c) => c.key)
    if (selectedColumns.length === 0) return

    const params = new URLSearchParams()
    params.set('columns', selectedColumns.join(','))

    if (useFilters) {
      if (filters.statuses.length > 0) {
        for (const s of filters.statuses) params.append('status', s)
      }
      if (filters.assignee) params.set('assignee', filters.assignee)
      if (filters.tier) params.set('tier', filters.tier)
      if (filters.taxType) params.set('taxType', filters.taxType)
      if (filters.workType) params.set('workType', filters.workType)
      if (filters.search) params.set('search', filters.search)
      if (filters.taxYear) params.set('taxYear', String(filters.taxYear))
    }

    window.location.href = `/api/work-items/export?${params.toString()}`
    toggleExportDialog()
  }, [columns, useFilters, filters, toggleExportDialog])

  const handleClose = useCallback(() => {
    toggleExportDialog()
  }, [toggleExportDialog])

  if (!isExportDialogOpen) return null

  const allChecked = columns.every((c) => c.checked)
  const noneChecked = columns.every((c) => !c.checked)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="데이터 내보내기"
      ref={dialogRef}
    >
      <div className="absolute inset-0 bg-black/40" onClick={handleClose} />
      <div className="relative w-[480px] max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl animate-dialog-enter">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
            데이터 내보내기
          </h2>
          <button
            onClick={handleClose}
            className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path
                d="M3 3L11 11M11 3L3 11"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-5">
          {/* Section 1: Export Range */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-2">
              내보낼 범위
            </h3>
            <div className="space-y-2">
              <label
                className={cn(
                  'flex items-start gap-2.5 px-3 py-2.5 rounded-md border cursor-pointer transition-all',
                  useFilters
                    ? 'border-[var(--color-brand-accent)] bg-[var(--color-selection-bg)]'
                    : 'border-[var(--color-border)] hover:bg-[var(--color-row-hover)]',
                )}
              >
                <input
                  type="radio"
                  name="exportRange"
                  checked={useFilters}
                  onChange={() => setUseFilters(true)}
                  className="mt-0.5 w-3.5 h-3.5 accent-[var(--color-brand-accent)]"
                />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-[var(--color-text-primary)]">
                    현재 필터 적용
                  </span>
                  {activeFilterLabels.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {activeFilterLabels.map((label) => (
                        <span
                          key={label}
                          className="inline-block px-1.5 py-0.5 text-xs rounded bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)]"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                  {activeFilterLabels.length === 0 && (
                    <p className="mt-0.5 text-xs text-[var(--color-text-tertiary)]">
                      활성 필터 없음 (전체 데이터와 동일)
                    </p>
                  )}
                </div>
              </label>

              <label
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-md border cursor-pointer transition-all',
                  !useFilters
                    ? 'border-[var(--color-brand-accent)] bg-[var(--color-selection-bg)]'
                    : 'border-[var(--color-border)] hover:bg-[var(--color-row-hover)]',
                )}
              >
                <input
                  type="radio"
                  name="exportRange"
                  checked={!useFilters}
                  onChange={() => setUseFilters(false)}
                  className="w-3.5 h-3.5 accent-[var(--color-brand-accent)]"
                />
                <span className="text-xs font-medium text-[var(--color-text-primary)]">
                  전체 데이터
                </span>
              </label>
            </div>
          </div>

          {/* Section 2: Column Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                컬럼 선택
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAll}
                  disabled={allChecked}
                  className="text-xs text-[var(--color-brand-accent)] hover:underline disabled:opacity-40 disabled:no-underline"
                >
                  전체 선택
                </button>
                <span className="text-[var(--color-border)]">|</span>
                <button
                  onClick={handleDeselectAll}
                  disabled={noneChecked}
                  className="text-xs text-[var(--color-brand-accent)] hover:underline disabled:opacity-40 disabled:no-underline"
                >
                  전체 해제
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {columns.map((col) => (
                <label
                  key={col.key}
                  className={cn(
                    'flex items-center gap-2 px-2.5 py-1.5 rounded-md cursor-pointer transition-colors',
                    col.checked
                      ? 'bg-[var(--color-selection-bg)]'
                      : 'hover:bg-[var(--color-row-hover)]',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={col.checked}
                    onChange={() => toggleColumn(col.key)}
                    className="w-3 h-3 rounded accent-[var(--color-brand-accent)]"
                  />
                  <span className="text-xs text-[var(--color-text-primary)]">
                    {col.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Section 3: Format */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-2">
              형식
            </h3>
            <label className="flex items-center gap-2.5 px-3 py-2 rounded-md border border-[var(--color-brand-accent)] bg-[var(--color-selection-bg)] cursor-default">
              <input
                type="radio"
                name="exportFormat"
                checked={format === 'csv'}
                readOnly
                className="w-3.5 h-3.5 accent-[var(--color-brand-accent)]"
              />
              <span className="text-xs font-medium text-[var(--color-text-primary)]">
                CSV
              </span>
              <span className="text-xs text-[var(--color-text-tertiary)]">
                (.csv)
              </span>
            </label>
          </div>

          {/* Preview count */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[var(--color-info-bg)] border border-[var(--color-border)]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              className="text-[var(--color-info)] shrink-0"
            >
              <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.2" />
              <path
                d="M7 6V10M7 4.5V4"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-xs text-[var(--color-text-secondary)]">
              약 <span className="font-semibold tabular-nums">{exportCount.toLocaleString()}</span>건이 내보내집니다
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            onClick={handleClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleExport}
            disabled={noneChecked}
            className={cn(
              'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
              'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50',
            )}
          >
            내보내기
          </button>
        </div>
      </div>
    </div>
  )
}
