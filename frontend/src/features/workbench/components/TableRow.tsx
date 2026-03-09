import { memo, forwardRef } from 'react'
import {
  useReactTable,
  type ColumnDef,
  type Row,
} from '@tanstack/react-table'
import { cn } from '@/shared/lib/cn'
import { useIsSelected } from '@/stores/selection-store'
import { InlineEditCell, type CommitSource } from './InlineEditCell'
import type { WorkItemSummary } from '@/shared/types/api'
import type { SelectionRange } from '../types'

const ROW_HEIGHT = 40

// Editable column indices: type(3), taxType(4), taxYear(5), status(6), assignee(7), dueDate(8), priority(10)
export const EDITABLE_COL_INDICES = [3, 4, 5, 6, 7, 8, 10]

export function conditionalRowClass(item: WorkItemSummary): string {
  if (item.status === 'DONE') return 'text-[var(--color-text-tertiary)] line-through opacity-60'
  return ''
}

export function conditionalDueDateClass(item: WorkItemSummary): string {
  if (!item.dueDate || item.status === 'DONE') return ''
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((new Date(item.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'bg-[var(--color-urgent-overdue-bg)] text-[var(--color-urgent-overdue)] font-bold'
  if (diffDays <= 3) return 'bg-[var(--color-urgent-today-bg)] text-[var(--color-urgent-today)]'
  return ''
}

export function conditionalAssigneeClass(item: WorkItemSummary): string {
  if (!item.assignee) return 'bg-[var(--color-warning-bg)] italic'
  return ''
}

// --- Inline isInSelection check (avoids callback prop that changes reference) ---
function checkInSelection(selectionRange: SelectionRange | null, row: number, col: number): boolean {
  if (!selectionRange) return false
  const minRow = Math.min(selectionRange.start.rowIndex, selectionRange.end.rowIndex)
  const maxRow = Math.max(selectionRange.start.rowIndex, selectionRange.end.rowIndex)
  const minCol = Math.min(selectionRange.start.columnIndex, selectionRange.end.columnIndex)
  const maxCol = Math.max(selectionRange.start.columnIndex, selectionRange.end.columnIndex)
  return row >= minRow && row <= maxRow && col >= minCol && col <= maxCol
}

// --- AssigneeCell ---

function AssigneeCell({
  item,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  assigneeOptions,
}: {
  item: WorkItemSummary
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (val: string, source?: CommitSource) => void
  onCancel: () => void
  assigneeOptions: { value: string; label: string }[]
}) {

  return (
    <InlineEditCell
      type="select"
      value={item.assignee ?? ''}
      rowId={item.id}
      colId="assignee"
      isEditing={isEditing}
      onStartEdit={onStartEdit}
      onCommit={onCommit}
      onCancel={onCancel}
      options={assigneeOptions}
      displayValue={item.assignee ?? undefined}
      placeholder="미배정"
    />
  )
}

export { AssigneeCell }

// --- TableRow ---

export interface TableRowProps {
  row: ReturnType<ReturnType<typeof useReactTable<WorkItemSummary>>['getRowModel']>['rows'][number]
  virtualRow: { index: number; start: number; size: number }
  isSelected: boolean
  isFocusedRow: boolean
  focusedCol: number
  selectionRange: SelectionRange | null
  onCellClick: (rowIndex: number, columnIndex: number, shiftKey: boolean) => void
  onCellMouseDown: (rowIndex: number, columnIndex: number, shiftKey: boolean) => void
  onCellMouseEnter: (rowIndex: number, columnIndex: number) => void
  onCellMouseUp: () => void
  onFocusGrid: () => void
  renderCell: (row: Row<WorkItemSummary>, colIdx: number) => React.ReactNode
  columns: ColumnDef<WorkItemSummary>[]
}

export const TableRow = memo(forwardRef<HTMLDivElement, TableRowProps & React.HTMLAttributes<HTMLDivElement>>(function TableRow({
  row, virtualRow, isSelected, isFocusedRow, focusedCol,
  selectionRange, onCellMouseDown, onCellMouseEnter, onCellMouseUp, onFocusGrid, renderCell,
  columns: _columns, onCellClick: _onCellClick,
  ...rest
}, ref) {
  const item = row.original
  const isBulkSelected = useIsSelected(item.id)
  const rowCondClass = conditionalRowClass(item)
  const dueDateCondClass = conditionalDueDateClass(item)
  const assigneeCondClass = conditionalAssigneeClass(item)
  const statusCondClass = item.status === 'HOLD' ? 'bg-[var(--color-status-hold-bg)]' : ''

  return (
    <div
      ref={ref}
      role="row"
      aria-rowindex={virtualRow.index + 1}
      aria-selected={isSelected}
      data-item-id={item.id}
      {...rest}
      className={cn(
        'flex items-center absolute w-full',
        isSelected ? 'bg-[var(--color-row-selected)]' : isBulkSelected ? 'bg-[var(--color-selection-bg)]' : 'hover:bg-[var(--color-row-hover)]',
        isFocusedRow && 'z-[5]',
        rowCondClass,
      )}
      style={{ height: ROW_HEIGHT, transform: `translateY(${virtualRow.start}px)` }}
    >
      {row.getVisibleCells().map((cell, cellIndex) => {
        const isFocusedCell = isFocusedRow && focusedCol === cellIndex
        const inSelection = checkInSelection(selectionRange, virtualRow.index, cellIndex)
        const cellCondClass =
          cellIndex === 8 ? dueDateCondClass :
          cellIndex === 7 ? assigneeCondClass :
          cellIndex === 6 ? statusCondClass : ''
        const isEditableCell = EDITABLE_COL_INDICES.includes(cellIndex)

        return (
          <div
            key={cell.id}
            role="gridcell"
            className={cn(
              'flex items-center px-2.5 h-full border-r border-b border-[var(--color-border)] text-[13px]',
              isEditableCell && 'cell-editable',
              isFocusedCell ? 'overflow-visible z-[2]' : 'overflow-hidden',
              // Conditional cell colors only when NOT focused and NOT in selection
              !isFocusedCell && !inSelection && cellCondClass,
              // Block selection: solid bg override + inner shadow border for visibility
              inSelection && !isFocusedCell && 'bg-[var(--color-selection-bg)] shadow-[inset_0_0_0_1.5px_var(--color-border-focus)]',
              // Focused cell: thick ring
              isFocusedCell && 'ring-[3px] ring-[var(--color-border-focus)] bg-[var(--color-cell-editing)]',
            )}
            style={{ width: cell.column.getSize() }}
            onMouseDown={(e) => {
              if (e.button !== 0) return
              e.preventDefault()
              e.stopPropagation()
              onFocusGrid()
              onCellMouseDown(virtualRow.index, cellIndex, e.shiftKey)
            }}
            onMouseEnter={() => onCellMouseEnter(virtualRow.index, cellIndex)}
            onMouseUp={() => onCellMouseUp()}
          >
            {renderCell(row, cellIndex)}
          </div>
        )
      })}
    </div>
  )
}))
