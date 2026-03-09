import { useCallback, useRef } from 'react'
import type { CellPosition, SelectionRange } from '../types'
import type { WorkItemSummary } from '@/shared/types/api'
import { WORK_TYPE_LABELS, TAX_TYPE_LABELS, STATUS_LABELS, PRIORITY_LABELS } from '@/shared/lib/labels'

const workTypeLabels = WORK_TYPE_LABELS
const taxTypeLabels = TAX_TYPE_LABELS
const statusLabels = STATUS_LABELS
const priorityLabels = PRIORITY_LABELS

function daysSinceStatusChange(statusChangedAt: string | null): string {
  if (!statusChangedAt) return ''
  const days = Math.floor((Date.now() - new Date(statusChangedAt).getTime()) / (1000 * 60 * 60 * 24))
  return `${days}일`
}

function getCellDisplayValue(item: WorkItemSummary, colIdx: number, rowNum?: number): string {
  switch (colIdx) {
    case 0: return '' // checkbox
    case 1: return rowNum != null ? String(rowNum + 1) : String(item.id)
    case 2: return item.clientName
    case 3: return workTypeLabels[item.type] ?? item.type
    case 4: return item.taxType ? (taxTypeLabels[item.taxType] ?? item.taxType) : ''
    case 5: return item.taxYear != null ? String(item.taxYear) : ''
    case 6: return statusLabels[item.status] ?? item.status
    case 7: return item.assignee ?? ''
    case 8: return item.dueDate ? item.dueDate.substring(0, 10) : ''
    case 9: return daysSinceStatusChange(item.statusChangedAt)
    case 10: return priorityLabels[item.priority] ?? item.priority
    case 11: return item.tags.join(', ')
    default: return ''
  }
}

export function useClipboardCopy(
  focusedCell: CellPosition,
  selectionRange: SelectionRange | null,
  rows: { original: WorkItemSummary }[],
  _colCount: number,
) {
  // Refs for stable callback
  const focusedCellRef = useRef(focusedCell)
  focusedCellRef.current = focusedCell
  const selectionRangeRef = useRef(selectionRange)
  selectionRangeRef.current = selectionRange
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const handleCopyKey = useCallback(
    (e: React.KeyboardEvent): boolean => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== 'c') return false

      e.preventDefault()

      const sr = selectionRangeRef.current
      if (sr) {
        // Copy range
        const minRow = Math.min(sr.start.rowIndex, sr.end.rowIndex)
        const maxRow = Math.max(sr.start.rowIndex, sr.end.rowIndex)
        const minCol = Math.min(sr.start.columnIndex, sr.end.columnIndex)
        const maxCol = Math.max(sr.start.columnIndex, sr.end.columnIndex)

        const lines: string[] = []
        for (let r = minRow; r <= maxRow; r++) {
          const row = rowsRef.current[r]
          if (!row) continue
          const cells: string[] = []
          for (let c = minCol; c <= maxCol; c++) {
            cells.push(getCellDisplayValue(row.original, c, r))
          }
          lines.push(cells.join('\t'))
        }
        navigator.clipboard.writeText(lines.join('\n'))
      } else {
        // Copy single cell
        const fc = focusedCellRef.current
        const row = rowsRef.current[fc.rowIndex]
        if (!row) return true
        const value = getCellDisplayValue(row.original, fc.columnIndex, fc.rowIndex)
        navigator.clipboard.writeText(value)
      }

      return true
    },
    [],
  )

  return { handleCopyKey }
}
