import { useState, useCallback, useRef } from 'react'
import type { CellPosition } from '../types'
import type { WorkItemSummary, WorkStatus } from '@/shared/types/api'
import type { ColumnDef } from '@tanstack/react-table'
import type { CommitSource } from '../components/InlineEditCell'

const STATUS_NUMKEYS: Record<string, WorkStatus> = {
  '1': 'TODO',
  '2': 'IN_PROGRESS',
  '3': 'DONE',
  '4': 'HOLD',
}

interface UseInlineEditOptions {
  focusedCell: CellPosition
  setFocusedCell: (pos: CellPosition) => void
  rows: { original: WorkItemSummary }[]
  columns: ColumnDef<WorkItemSummary>[]
  editableColIndices: number[]
  updateField: (itemId: number, field: string, value: unknown) => void
}

export function useInlineEdit({
  focusedCell,
  setFocusedCell,
  rows,
  columns,
  editableColIndices,
  updateField,
}: UseInlineEditOptions) {
  const [editingCell, setEditingCell] = useState<{ rowId: number; colId: string } | null>(null)
  const [initialKeyStroke, setInitialKeyStroke] = useState<string | null>(null)

  // Refs for stable callbacks
  const focusedCellRef = useRef(focusedCell)
  focusedCellRef.current = focusedCell
  const setFocusedCellRef = useRef(setFocusedCell)
  setFocusedCellRef.current = setFocusedCell
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const editingCellRef = useRef(editingCell)
  editingCellRef.current = editingCell

  const getColId = useCallback(
    (colIdx: number): string | null => {
      const colDef = columns[colIdx]
      if (colDef && 'accessorKey' in colDef) return String(colDef.accessorKey)
      return null
    },
    [columns],
  )

  const navigateAfterCommit = useCallback(
    (source: CommitSource | undefined) => {
      if (!source || source === 'blur' || source === 'click') {
        setEditingCell(null)
        setInitialKeyStroke(null)
        return
      }
      setEditingCell(null)
      setInitialKeyStroke(null)

      setFocusedCellRef.current((() => {
        const { rowIndex: row, columnIndex: col } = focusedCellRef.current
        if (source === 'enter') {
          return { rowIndex: row + 1, columnIndex: col }
        }
        if (source === 'tab') {
          const currentEditIdx = editableColIndices.indexOf(col)
          if (currentEditIdx >= 0 && currentEditIdx < editableColIndices.length - 1) {
            return { rowIndex: row, columnIndex: editableColIndices[currentEditIdx + 1]! }
          }
          return { rowIndex: row + 1, columnIndex: editableColIndices[0]! }
        }
        return focusedCellRef.current
      })())
    },
    [editableColIndices],
  )

  const startEdit = useCallback(
    (rowId: number, colId: string) => {
      setInitialKeyStroke(null)
      setEditingCell({ rowId, colId })
    },
    [],
  )

  const cancelEdit = useCallback(() => {
    setEditingCell(null)
    setInitialKeyStroke(null)
  }, [])

  // Stable: reads from refs
  const handleEditKey = useCallback(
    (e: React.KeyboardEvent): boolean => {
      const { rowIndex, columnIndex } = focusedCellRef.current
      const row = rowsRef.current[rowIndex]
      if (!row) return false

      const colId = getColId(columnIndex)
      const isEditable = editableColIndices.includes(columnIndex)

      // Enter / F2: explicit edit entry
      if (e.key === 'Enter' || e.key === 'F2') {
        if (isEditable && colId) {
          e.preventDefault()
          startEdit(row.original.id, colId)
          return true
        }
        return false
      }

      // Escape
      if (e.key === 'Escape') {
        if (editingCellRef.current) {
          cancelEdit()
          return true
        }
        return false
      }

      // Delete / Backspace: clear cell
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isEditable && colId) {
          e.preventDefault()
          updateField(row.original.id, colId, null)
          return true
        }
        return false
      }

      // Status column numkeys 1-4
      if (colId === 'status' && STATUS_NUMKEYS[e.key]) {
        const targetStatus = STATUS_NUMKEYS[e.key]!
        e.preventDefault()
        updateField(row.original.id, 'status', targetStatus)
        return true
      }

      // Space: open drawer (NOT edit)
      if (e.key === ' ') {
        return false // let WorkbenchTable handle drawer open
      }

      // Type-to-edit: printable character starts editing
      if (
        e.key.length === 1 &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        isEditable &&
        colId
      ) {
        // Only for text-type columns (not select/status/date)
        const colDef = columns[columnIndex]
        const accessorKey = colDef && 'accessorKey' in colDef ? String(colDef.accessorKey) : null
        const textColumns = ['taxYear']
        if (accessorKey && textColumns.includes(accessorKey)) {
          e.preventDefault()
          setInitialKeyStroke(e.key)
          setEditingCell({ rowId: row.original.id, colId })
          return true
        }
      }

      return false
    },
    [columns, editableColIndices, getColId, startEdit, cancelEdit, updateField],
  )

  return {
    editingCell,
    initialKeyStroke,
    setEditingCell,
    startEdit,
    cancelEdit,
    clearInitialKeyStroke: useCallback(() => setInitialKeyStroke(null), []),
    navigateAfterCommit,
    handleEditKey,
  }
}
