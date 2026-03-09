import { useMemo, useRef, useCallback, useEffect, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnSizingState,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/cn'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useSelectionStore, useIsSelected } from '@/stores/selection-store'
import { api } from '@/shared/lib/api-client'
import { useFilteredItems, useIsFiltering } from '../hooks/useFilteredItems'
import { useAssigneeList } from '../hooks/useAssigneeList'
import { useOptimisticUpdate } from '../hooks/useOptimisticUpdate'
import { useCellSelection } from '../hooks/useCellSelection'
import { useKeyboardNav } from '../hooks/useKeyboardNav'
import { useInlineEdit } from '../hooks/useInlineEdit'
import { useClipboardCopy } from '../hooks/useClipboardCopy'
import { useClipboardPaste } from '../hooks/useClipboardPaste'
import { useDeleteItem } from '../hooks/useDeleteItem'
import { InlineEditCell, type CommitSource } from './InlineEditCell'
import { PastePreviewDialog } from './PastePreviewDialog'
import { RowContextMenu } from './ContextMenu'
import { DeleteConfirmDialog } from './DeleteConfirmDialog'
import { BulkActionBar } from './BulkActionBar'
import { FloatingStatusBar } from './FloatingStatusBar'
import { TableRow, AssigneeCell, EDITABLE_COL_INDICES } from './TableRow'
import type { WorkItemSummary, Priority, WorkType, WorkStatus } from '@/shared/types/api'
import {
  STATUS_FILTER_OPTIONS,
  TYPE_FILTER_OPTIONS,
  TAX_TYPE_FILTER_OPTIONS,
  PRIORITY_FILTER_OPTIONS,
  WORK_TYPE_LABELS,
  TAX_TYPE_LABELS,
  PRIORITY_LABELS as PRIORITY_LABELS_SHARED,
} from '@/shared/lib/labels'

const ROW_HEIGHT = 40

/** Individual checkbox that subscribes only to its own selection state */
function RowCheckbox({ id }: { id: number }) {
  const isSelected = useIsSelected(id)
  const toggle = useSelectionStore((s) => s.toggle)
  return (
    <input
      type="checkbox"
      checked={isSelected}
      onChange={(e) => { e.stopPropagation(); toggle(id) }}
      onClick={(e) => e.stopPropagation()}
      className="w-4 h-4 accent-[var(--color-brand-accent)] cursor-pointer"
    />
  )
}

const statusFilterOptions = STATUS_FILTER_OPTIONS
const typeFilterOptions = TYPE_FILTER_OPTIONS
const taxTypeFilterOptions = TAX_TYPE_FILTER_OPTIONS
const priorityFilterOptions = PRIORITY_FILTER_OPTIONS

function formatDueDate(dueDate: string | null): { text: string; className: string } {
  if (!dueDate) return { text: '-', className: 'text-[var(--color-text-tertiary)] italic' }
  const d = new Date(dueDate)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { text: `${Math.abs(diffDays)}일 초과`, className: 'text-[var(--color-urgent-overdue)] font-semibold' }
  if (diffDays === 0) return { text: '오늘 마감', className: 'text-[var(--color-urgent-today)] font-semibold' }
  if (diffDays <= 7) return { text: `D-${diffDays}`, className: 'text-[var(--color-urgent-week)]' }
  return { text: d.toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' }), className: 'text-[var(--color-text-secondary)]' }
}

function daysSinceStatusChange(statusChangedAt: string | null): { text: string; stale: boolean } {
  if (!statusChangedAt) return { text: '-', stale: false }
  const days = Math.floor((Date.now() - new Date(statusChangedAt).getTime()) / (1000 * 60 * 60 * 24))
  return { text: `${days}일`, stale: days >= 7 }
}

const priorityLabels = PRIORITY_LABELS_SHARED as Record<Priority, string>
const priorityOptions = PRIORITY_FILTER_OPTIONS.filter(o => o.value !== '')
const workTypeLabels = WORK_TYPE_LABELS as Record<WorkType, string>
const workTypeOptions = TYPE_FILTER_OPTIONS.filter(o => o.value !== '')
const taxTypeLabels = TAX_TYPE_LABELS
const taxTypeOptions = TAX_TYPE_FILTER_OPTIONS.filter(o => o.value !== '')

export function WorkbenchTable() {
  const data = useFilteredItems()
  const isFiltering = useIsFiltering()
  const { updateField } = useOptimisticUpdate()
  const setSelectedWorkItemId = useUIStore((s) => s.setSelectedWorkItemId)
  const selectedId = useUIStore((s) => s.selectedWorkItemId)
  const setFilters = useUIStore((s) => s.setFilters)
  const setColumnFilter = useUIStore((s) => s.setColumnFilter)
  const columnFilters = useUIStore((s) => s.filters.columnFilters)
  const setDrawerOpen = useUIStore((s) => s.setDrawerOpen)
  const selectAll = useSelectionStore((s) => s.selectAll)
  const clearSelection = useSelectionStore((s) => s.clear)

  const assigneeNames = useAssigneeList()
  const assigneeOptions = useMemo(() => [
    { value: '', label: '미배정' },
    ...assigneeNames.map((n) => ({ value: n, label: n })),
  ], [assigneeNames])

  const { pendingDeleteId, requestDelete, cancelDelete, confirmDelete } = useDeleteItem()
  const [bulkDeletePending, setBulkDeletePending] = useState(false)
  const [showEditHint, setShowEditHint] = useState(() => !localStorage.getItem('tw-edit-hint-dismissed'))
  const [contextMenuState, setContextMenuState] = useState<{ itemId: number; position: { x: number; y: number } } | null>(null)

  const [sorting, setSorting] = useState<SortingState>([])
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({})
  const [showFilterRow, setShowFilterRow] = useState(false)
  const parentRef = useRef<HTMLDivElement>(null)

  const columns = useMemo<ColumnDef<WorkItemSummary>[]>(
    () => [
      {
        id: 'select', header: '', size: 32, enableSorting: false,
        cell: () => null, // rendered via renderCell for checkbox
      },
      {
        id: 'rowNum', header: '#', size: 48, enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--color-text-tertiary)] text-xs">{row.index + 1}</span>
        ),
      },
      {
        accessorKey: 'clientName', header: '업체명', size: 200,
        cell: ({ row }) => (
          <button
            className="text-left truncate text-xs text-[var(--color-text-primary)] hover:text-[var(--color-text-link)] hover:underline"
            onClick={(e) => { e.stopPropagation(); setFilters({ clientFocus: row.original.clientName }) }}
          >
            <span className="font-medium">{row.original.clientName}</span>
            {row.original.tier === 'VIP' && <span className="ml-1 text-[var(--color-tier-vip)] text-xs" title="VIP">★</span>}
            {row.original.bizNo && <span className="ml-1.5 text-xs text-[var(--color-text-tertiary)] tabular-nums">{row.original.bizNo}</span>}
          </button>
        ),
      },
      { accessorKey: 'type', header: '유형', size: 80 },
      { accessorKey: 'taxType', header: '세목', size: 90 },
      { accessorKey: 'taxYear', header: '연도', size: 64 },
      { accessorKey: 'status', header: '상태', size: 90 },
      { accessorKey: 'assignee', header: '담당자', size: 100 },
      { accessorKey: 'dueDate', header: '마감일', size: 100 },
      { id: 'stayDays', header: '체류(상태)', size: 80, enableSorting: false },
      { accessorKey: 'priority', header: '우선순위', size: 80 },
      { accessorKey: 'tags', header: '태그', size: 140, enableSorting: false },
    ],
    [setFilters],
  )

  const table = useReactTable({
    data, columns,
    state: { sorting, columnSizing },
    onSortingChange: setSorting,
    onColumnSizingChange: setColumnSizing,
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => String(row.id),
  })

  const { rows } = table.getRowModel()

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  })

  // Scroll to selected item (triggered by Ctrl+F search navigation)
  useEffect(() => {
    if (selectedId == null) return
    const idx = rows.findIndex((r) => r.original.id === selectedId)
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: 'center' })
      setFocusedCell({ rowIndex: idx, columnIndex: focusedCell.columnIndex })
    }
  }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- Hook composition ---
  const maxRow = Math.max(rows.length - 1, 0)
  const maxCol = columns.length - 1

  const {
    focusedCell, selectionRange, setFocusedCell, handleCellClick,
    handleCellMouseDown, handleCellMouseEnter, handleCellMouseUp,
    handleSelectionKey, isInSelection: _isInSelection, getSelectionBounds, isDragging,
  } = useCellSelection(maxRow, maxCol)

  const { handleNavigationKey } = useKeyboardNav({
    focusedCell, setFocusedCell, maxRow, maxCol,
    editableColIndices: EDITABLE_COL_INDICES, virtualizer,
  })

  const {
    editingCell, initialKeyStroke, startEdit, cancelEdit,
    clearInitialKeyStroke, navigateAfterCommit, handleEditKey,
  } = useInlineEdit({
    focusedCell, setFocusedCell, rows, columns,
    editableColIndices: EDITABLE_COL_INDICES, updateField,
  })

  const { handleCopyKey } = useClipboardCopy(focusedCell, selectionRange, rows, maxCol)

  // Clipboard paste
  const { handlePaste, pastePreview, applyPaste, cancelPaste } = useClipboardPaste(
    rows,
    { row: focusedCell.rowIndex, col: focusedCell.columnIndex },
    updateField,
  )

  useEffect(() => {
    const el = parentRef.current
    if (!el) return
    el.addEventListener('paste', handlePaste as EventListener)
    return () => el.removeEventListener('paste', handlePaste as EventListener)
  }, [handlePaste])

  // --- Context menu handlers ---
  const handleContextMenuOpenDrawer = useCallback((itemId: number) => {
    setSelectedWorkItemId(itemId)
    setDrawerOpen(true)
  }, [setSelectedWorkItemId, setDrawerOpen])

  const handleContextMenuCopy = useCallback((item: WorkItemSummary) => {
    const text = `${item.clientName}\t${item.type}\t${item.status}\t${item.assignee ?? ''}`
    navigator.clipboard.writeText(text)
    toast.success('복사됨')
  }, [])

  // --- Bulk delete ---
  const handleBulkDelete = useCallback(async () => {
    setBulkDeletePending(false)
    const ids = useSelectionStore.getState().ids()
    const store = useWorkItemIndex.getState()

    const originals = new Map<number, WorkItemSummary>()
    for (const id of ids) {
      const item = store.items.get(id)
      if (item) originals.set(id, item)
    }

    // Optimistic remove
    store.removeItems(ids)

    // Batch deletes with concurrency limit to avoid overwhelming the server
    const CONCURRENCY = 6
    const results: PromiseSettledResult<unknown>[] = new Array(ids.length)
    for (let start = 0; start < ids.length; start += CONCURRENCY) {
      const chunk = ids.slice(start, start + CONCURRENCY)
      const chunkResults = await Promise.allSettled(
        chunk.map((id) => api.delete(`/work-items/${id}`))
      )
      for (let j = 0; j < chunkResults.length; j++) {
        results[start + j] = chunkResults[j]!
      }
    }

    const succeeded = results.filter((r) => r.status === 'fulfilled').length
    const failed = results.filter((r) => r.status === 'rejected').length

    if (failed > 0) {
      // Batch rollback failed items in a single Map copy + single render
      const currentStore = useWorkItemIndex.getState()
      const failedOriginals: WorkItemSummary[] = []
      results.forEach((r, i) => {
        if (r.status === 'rejected') {
          const orig = originals.get(ids[i]!)
          if (orig) failedOriginals.push(orig)
        }
      })
      if (failedOriginals.length > 0) {
        currentStore.updateItems(failedOriginals)
      }
    }

    if (failed === 0) {
      toast.success(`${succeeded}건 삭제 완료`)
    } else if (succeeded === 0) {
      toast.error(`${failed}건 삭제 실패`)
    } else {
      toast.warning(`${succeeded}건 삭제, ${failed}건 실패`)
    }

    clearSelection()
  }, [clearSelection])

  // --- Stable refs for keyboard handler ---
  const focusedCellRef = useRef(focusedCell)
  focusedCellRef.current = focusedCell
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const editingCellRef = useRef(editingCell)
  editingCellRef.current = editingCell
  const initialKeyStrokeRef = useRef(initialKeyStroke)
  initialKeyStrokeRef.current = initialKeyStroke

  // --- Composed keyboard handler (stable: reads from refs) ---
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (editingCellRef.current) return // InlineEditCell handles its own keys

      // Delete key → delete focused row
      if (e.key === 'Delete') {
        e.preventDefault()
        const row = rowsRef.current[focusedCellRef.current.rowIndex]
        if (row) requestDelete(row.original.id)
        return
      }

      // Space → open drawer
      if (e.key === ' ') {
        e.preventDefault()
        const row = rowsRef.current[focusedCellRef.current.rowIndex]
        if (row) {
          setSelectedWorkItemId(row.original.id)
          setDrawerOpen(true)
        }
        return
      }

      if (handleEditKey(e)) return
      if (handleCopyKey(e)) return
      if (handleSelectionKey(e)) return
      handleNavigationKey(e)
    },
    [handleEditKey, handleCopyKey, handleSelectionKey, handleNavigationKey, setSelectedWorkItemId, setDrawerOpen, requestDelete],
  )

  // --- Cell renderers (inline edit wiring) ---
  const renderCell = useCallback(
    (row: typeof rows[number], colIdx: number) => {
      const item = row.original
      const isEditing = editingCell?.rowId === item.id
      const editColId = editingCell?.colId

      const mkCommit = (field: string, transform?: (v: string) => unknown) =>
        (val: string, source?: CommitSource) => {
          updateField(item.id, field, transform ? transform(val) : val)
          navigateAfterCommit(source)
        }

      switch (colIdx) {
        case 0: // checkbox
          return <RowCheckbox id={item.id} />

        case 1: // rowNum
          return <span className="tabular-nums text-[var(--color-text-tertiary)] text-[13px]">{row.index + 1}</span>

        case 2: // clientName
          return (
            <button
              className="text-left truncate text-[13px] text-[var(--color-text-primary)] hover:text-[var(--color-text-link)] hover:underline"
              onClick={(e) => { e.stopPropagation(); setFilters({ clientFocus: item.clientName }) }}
            >
              <span className="font-medium">{item.clientName}</span>
              {item.tier === 'VIP' && <span className="ml-1 text-[var(--color-tier-vip)] text-[13px]">★</span>}
              {item.bizNo && <span className="ml-1.5 text-[13px] text-[var(--color-text-tertiary)] tabular-nums">{item.bizNo}</span>}
            </button>
          )

        case 3: // type
          return (
            <InlineEditCell type="select" value={item.type} rowId={item.id} colId="type"
              isEditing={isEditing && editColId === 'type'}
              onStartEdit={() => startEdit(item.id, 'type')}
              onCommit={mkCommit('type')} onCancel={cancelEdit}
              options={workTypeOptions} displayValue={workTypeLabels[item.type] ?? item.type}
            />
          )

        case 4: // taxType
          return (
            <InlineEditCell type="select" value={item.taxType ?? ''} rowId={item.id} colId="taxType"
              isEditing={isEditing && editColId === 'taxType'}
              onStartEdit={() => startEdit(item.id, 'taxType')}
              onCommit={mkCommit('taxType', (v) => v || null)} onCancel={cancelEdit}
              options={taxTypeOptions} displayValue={item.taxType ? (taxTypeLabels[item.taxType] ?? item.taxType) : undefined}
              placeholder="-"
            />
          )

        case 5: // taxYear
          return (
            <InlineEditCell type="text" value={item.taxYear != null ? String(item.taxYear) : ''} rowId={item.id} colId="taxYear"
              isEditing={isEditing && editColId === 'taxYear'}
              onStartEdit={() => startEdit(item.id, 'taxYear')}
              onCommit={mkCommit('taxYear', (v) => v ? Number(v) : null)} onCancel={cancelEdit}
              placeholder="-" initialKeyStroke={isEditing && editColId === 'taxYear' ? initialKeyStroke : null}
              onClearInitialKeyStroke={clearInitialKeyStroke}
            />
          )

        case 6: // status
          return (
            <InlineEditCell type="status" value={item.status} rowId={item.id} colId="status"
              isEditing={isEditing && editColId === 'status'}
              onStartEdit={() => startEdit(item.id, 'status')}
              onCommit={mkCommit('status')} onCancel={cancelEdit}
            />
          )

        case 7: // assignee — select from registered assignees
          return (
            <AssigneeCell
              item={item}
              isEditing={isEditing && editColId === 'assignee'}
              onStartEdit={() => startEdit(item.id, 'assignee')}
              onCommit={mkCommit('assignee', (v) => v || null)}
              onCancel={cancelEdit}
              assigneeOptions={assigneeOptions}
            />
          )

        case 8: { // dueDate
          const raw = item.dueDate
          const { text } = formatDueDate(raw)
          return (
            <InlineEditCell type="date" value={raw ? raw.substring(0, 10) : ''} rowId={item.id} colId="dueDate"
              isEditing={isEditing && editColId === 'dueDate'}
              onStartEdit={() => startEdit(item.id, 'dueDate')}
              onCommit={mkCommit('dueDate', (v) => v || null)} onCancel={cancelEdit}
              displayValue={text} placeholder="-"
            />
          )
        }

        case 9: { // stayDays
          const stay = daysSinceStatusChange(item.statusChangedAt)
          return <span className={cn('text-[13px] tabular-nums', stay.stale ? 'text-[var(--color-urgent-overdue)] font-bold' : 'text-[var(--color-text-tertiary)]')} title={item.statusChangedAt ? `상태 변경: ${new Date(item.statusChangedAt).toLocaleDateString('ko-KR')}` : ''}>{stay.text}</span>
        }

        case 10: // priority
          return (
            <InlineEditCell type="select" value={item.priority} rowId={item.id} colId="priority"
              isEditing={isEditing && editColId === 'priority'}
              onStartEdit={() => startEdit(item.id, 'priority')}
              onCommit={mkCommit('priority')} onCancel={cancelEdit}
              options={priorityOptions} displayValue={priorityLabels[item.priority]}
            />
          )

        case 11: { // tags
          const tags = item.tags
          if (tags.length === 0) return null
          return (
            <div className="flex gap-1 overflow-hidden">
              {tags.slice(0, 2).map((tag) => (
                <span key={tag} className="inline-block rounded px-1.5 py-0.5 text-[13px] bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] truncate max-w-[70px]">{tag}</span>
              ))}
              {tags.length > 2 && <span className="text-[13px] text-[var(--color-text-tertiary)]">+{tags.length - 2}</span>}
            </div>
          )
        }

        default:
          return null
      }
    },
    [editingCell, initialKeyStroke, updateField, startEdit, cancelEdit, navigateAfterCommit, clearInitialKeyStroke, setFilters, assigneeOptions],
  )

  const handleFocusGrid = useCallback(() => {
    parentRef.current?.focus()
  }, [])

  // Event-delegated context menu: find the row from the clicked element
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    // Walk up from target to find the row element with data-item-id
    let el = e.target as HTMLElement | null
    while (el && !el.dataset.itemId) {
      el = el.parentElement
    }
    if (el?.dataset.itemId) {
      setContextMenuState({ itemId: Number(el.dataset.itemId), position: { x: e.clientX, y: e.clientY } })
    }
  }, [])

  const allRowIds = useMemo(() => rows.map((r) => r.original.id), [rows])
  const selectionCount = useSelectionStore((s) => Object.keys(s._selected).length)
  const allSelected = rows.length > 0 && selectionCount === rows.length

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar: filter toggle + bulk actions */}
      <div className="flex items-center justify-between px-2 h-8 border-b border-[var(--color-border)] bg-[var(--color-surface-raised)] shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilterRow(!showFilterRow)}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors',
              showFilterRow
                ? 'bg-[var(--color-brand-accent)] text-white'
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] hover:text-[var(--color-text-primary)]',
            )}
            title="컬럼 필터"
          >
            <svg width="13" height="13" viewBox="0 0 12 12" fill="none">
              <path d="M1 2h10L7 6.5V10L5 9V6.5L1 2z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            필터
          </button>
          <span className="text-[13px] text-[var(--color-text-tertiary)] tabular-nums">
            {isFiltering ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-pulse-subtle" />
                필터링 중…
              </span>
            ) : (
              <>{rows.length.toLocaleString()}건</>
            )}
          </span>
        </div>
        <BulkActionBar onRequestBulkDelete={() => setBulkDeletePending(true)} />
      </div>

      <div
        ref={parentRef}
        className={cn('flex-1 overflow-auto outline-none', isDragging && 'select-none cursor-cell')}
        role="grid"
        aria-label="업무 목록"
        aria-rowcount={rows.length}
        aria-colcount={columns.length}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseUp={handleCellMouseUp}
      >
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[var(--color-surface-raised)] border-b border-[var(--color-border)]">
        {table.getHeaderGroups().map((headerGroup) => (
          <div key={headerGroup.id} className="flex" role="row">
            {headerGroup.headers.map((header, hIdx) => (
              <div
                key={header.id}
                role="columnheader"
                aria-sort={header.column.getIsSorted() ? (header.column.getIsSorted() === 'asc' ? 'ascending' : 'descending') : 'none'}
                className={cn(
                  'relative flex items-center px-2.5 h-9 text-[13px] font-semibold tracking-wide text-[var(--color-text-tertiary)] select-none border-r border-[var(--color-border)] header-hover',
                  header.column.getCanSort() && 'cursor-pointer hover:text-[var(--color-text-secondary)]',
                )}
                style={{ width: header.getSize() }}
                onClick={hIdx === 0 ? undefined : header.column.getToggleSortingHandler()}
              >
                {hIdx === 0 ? (
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={() => allSelected ? clearSelection() : selectAll(allRowIds)}
                    className="w-4 h-4 accent-[var(--color-brand-accent)] cursor-pointer"
                  />
                ) : (
                  <>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {EDITABLE_COL_INDICES.includes(hIdx) && (
                      <span className="ml-1 text-[var(--color-text-tertiary)] opacity-50 text-[11px]" title="편집 가능">&#x270E;</span>
                    )}
                    {header.column.getIsSorted() && (
                      <span className="ml-0.5 text-[var(--color-brand-accent)]">
                        {header.column.getIsSorted() === 'asc' ? '\u2191' : '\u2193'}
                      </span>
                    )}
                  </>
                )}
                {/* Column resize handle */}
                {header.column.getCanResize() && (
                  <div
                    onMouseDown={header.getResizeHandler()}
                    onTouchStart={header.getResizeHandler()}
                    className={cn(
                      'absolute right-0 top-0 h-full w-[5px] -mr-[2px] cursor-col-resize select-none touch-none z-10 group/resize',
                      header.column.getIsResizing() ? 'bg-[var(--color-brand-accent)]' : 'hover:bg-[var(--color-brand-accent)]/50',
                    )}
                  />
                )}
              </div>
            ))}
          </div>
        ))}

        {/* Column filter row */}
        {showFilterRow && (
          <div className="flex border-t border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
            {table.getHeaderGroups()[0]?.headers.map((header, hIdx) => {
              const w = header.getSize()
              const filterInputClass = 'w-full h-full px-1.5 py-0 text-xs bg-transparent border-none outline-none text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)]'
              const selectClass = 'w-full h-full px-1 py-0 text-xs bg-transparent border-none outline-none text-[var(--color-text-primary)] cursor-pointer'

              let content: React.ReactNode = null
              if (hIdx === 2) { // clientName
                content = <input type="text" value={columnFilters.clientName} onChange={(e) => setColumnFilter('clientName', e.target.value)} placeholder="업체명..." className={filterInputClass} data-search-input />
              } else if (hIdx === 3) { // type
                content = <select value={columnFilters.type ?? ''} onChange={(e) => setColumnFilter('type', (e.target.value || null) as WorkType | null)} className={selectClass}>{typeFilterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              } else if (hIdx === 4) { // taxType
                content = <select value={columnFilters.taxType ?? ''} onChange={(e) => setColumnFilter('taxType', (e.target.value as WorkItemSummary['taxType']) || null)} className={selectClass}>{taxTypeFilterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              } else if (hIdx === 6) { // status
                content = <select value={columnFilters.status ?? ''} onChange={(e) => setColumnFilter('status', (e.target.value || null) as WorkStatus | null)} className={selectClass}>{statusFilterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              } else if (hIdx === 7) { // assignee
                content = <input type="text" value={columnFilters.assignee} onChange={(e) => setColumnFilter('assignee', e.target.value)} placeholder="담당자..." className={filterInputClass} />
              } else if (hIdx === 10) { // priority
                content = <select value={columnFilters.priority ?? ''} onChange={(e) => setColumnFilter('priority', e.target.value || null)} className={selectClass}>{priorityFilterOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              }

              return (
                <div key={header.id} className="flex items-center h-8 px-1 border-r border-[var(--color-border)]" style={{ width: w }}>
                  {content}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Virtual rows */}
      <div
        style={{ height: virtualizer.getTotalSize(), position: 'relative', opacity: isFiltering ? 0.6 : 1 }}
        onContextMenu={handleContextMenu}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const row = rows[virtualRow.index]!
          const item = row.original
          const isSelected = selectedId === item.id
          const isFocusedRow = focusedCell.rowIndex === virtualRow.index

          return (
              <TableRow
                key={row.id}
                row={row}
                virtualRow={virtualRow}
                isSelected={isSelected}
                isFocusedRow={isFocusedRow}
                focusedCol={isFocusedRow ? focusedCell.columnIndex : -1}
                selectionRange={selectionRange}
                onCellClick={handleCellClick}
                onCellMouseDown={handleCellMouseDown}
                onCellMouseEnter={handleCellMouseEnter}
                onCellMouseUp={handleCellMouseUp}
                onFocusGrid={handleFocusGrid}
                renderCell={renderCell}
                columns={columns}
              />
          )
        })}
      </div>

      {/* Single context menu for all rows (event-delegated) */}
      {contextMenuState && (
        <RowContextMenu
          position={contextMenuState.position}
          onOpenDrawer={() => { handleContextMenuOpenDrawer(contextMenuState.itemId); setContextMenuState(null) }}
          onCopy={() => { const item = rows.find(r => r.original.id === contextMenuState.itemId)?.original; if (item) handleContextMenuCopy(item); setContextMenuState(null) }}
          onDelete={() => { requestDelete(contextMenuState.itemId); setContextMenuState(null) }}
          onClose={() => setContextMenuState(null)}
        />
      )}

      {rows.length === 0 && (
        <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
          <div className="text-center">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="mx-auto mb-2 text-[var(--color-text-tertiary)] opacity-40">
              <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="2" />
              <path d="M22 22L28 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M10 14H18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <p className="text-xs text-[var(--color-text-tertiary)]">검색 결과가 없습니다</p>
            <button onClick={() => useUIStore.getState().resetFilters()} className="mt-1 text-xs text-[var(--color-text-link)] hover:underline">
              필터 초기화
            </button>
          </div>
        </div>
      )}

      {pastePreview && <PastePreviewDialog data={pastePreview} onApply={applyPaste} onCancel={cancelPaste} />}
    </div>

      {/* Delete confirm dialogs */}
      <DeleteConfirmDialog
        open={pendingDeleteId !== null}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
      <DeleteConfirmDialog
        open={bulkDeletePending}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeletePending(false)}
        title="일괄 삭제"
        description={`선택한 ${selectionCount}건을 삭제하시겠습니까? 삭제 항목에서 복원할 수 있습니다.`}
      />

      {/* Floating status change bar for drag selection */}
      <FloatingStatusBar
        rows={rows}
        getSelectionBounds={getSelectionBounds}
        selectionRange={selectionRange}
      />

      {/* First-visit edit hint */}
      {showEditHint && rows.length > 0 && (
        <div className="edit-hint-tooltip" style={{ bottom: 120, left: '50%', transform: 'translateX(-50%)' }}>
          <div className="flex items-center gap-3">
            <span className="text-[var(--color-text-secondary)]">
              셀을 더블클릭하거나 Enter로 편집할 수 있습니다
            </span>
            <button
              onClick={() => {
                setShowEditHint(false)
                localStorage.setItem('tw-edit-hint-dismissed', '1')
              }}
              className="px-2.5 py-1 text-[13px] rounded-md bg-[var(--color-brand-accent)] text-white hover:bg-[var(--color-brand-accent-hover)]"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
