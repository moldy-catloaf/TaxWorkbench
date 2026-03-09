import { useState, useCallback, useRef } from 'react'
import type { CellPosition, SelectionRange } from '../types'

export interface SelectionBounds {
  minRow: number
  maxRow: number
  minCol: number
  maxCol: number
}

interface UseCellSelectionReturn {
  focusedCell: CellPosition
  selectionRange: SelectionRange | null
  setFocusedCell: (pos: CellPosition) => void
  handleCellClick: (rowIndex: number, columnIndex: number, shiftKey: boolean) => void
  handleCellMouseDown: (rowIndex: number, columnIndex: number, shiftKey: boolean) => void
  handleCellMouseEnter: (rowIndex: number, columnIndex: number) => void
  handleCellMouseUp: () => void
  handleSelectionKey: (e: React.KeyboardEvent) => boolean
  isInSelection: (row: number, col: number) => boolean
  clearSelection: () => void
  getSelectionBounds: () => SelectionBounds | null
  isDragging: boolean
}

export function useCellSelection(
  maxRow: number,
  maxCol: number,
): UseCellSelectionReturn {
  const [focusedCell, setFocusedCellRaw] = useState<CellPosition>({ rowIndex: 0, columnIndex: 0 })
  const [selectionRange, setSelectionRange] = useState<SelectionRange | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragAnchor = useRef<CellPosition | null>(null)

  // Refs for stable callbacks — avoid re-creating handlers on every focus/selection change
  const focusedCellRef = useRef(focusedCell)
  focusedCellRef.current = focusedCell
  const selectionRangeRef = useRef(selectionRange)
  selectionRangeRef.current = selectionRange
  const isDraggingRef = useRef(isDragging)
  isDraggingRef.current = isDragging
  const maxRowRef = useRef(maxRow)
  maxRowRef.current = maxRow
  const maxColRef = useRef(maxCol)
  maxColRef.current = maxCol

  const setFocusedCell = useCallback((pos: CellPosition) => {
    setFocusedCellRaw(pos)
    setSelectionRange(null)
  }, [])

  // Stable: no deps — reads from refs
  const handleCellClick = useCallback(
    (rowIndex: number, columnIndex: number, shiftKey: boolean) => {
      if (shiftKey) {
        setSelectionRange({ start: focusedCellRef.current, end: { rowIndex, columnIndex } })
      } else {
        setFocusedCellRaw({ rowIndex, columnIndex })
        setSelectionRange(null)
      }
    },
    [],
  )

  // Stable: no deps — reads from refs
  const handleCellMouseDown = useCallback(
    (rowIndex: number, columnIndex: number, shiftKey: boolean) => {
      if (shiftKey) {
        setSelectionRange({ start: focusedCellRef.current, end: { rowIndex, columnIndex } })
        return
      }
      dragAnchor.current = { rowIndex, columnIndex }
      setIsDragging(true)
      setFocusedCellRaw({ rowIndex, columnIndex })
      setSelectionRange(null)
    },
    [],
  )

  // Stable: no deps — reads from refs
  const handleCellMouseEnter = useCallback(
    (rowIndex: number, columnIndex: number) => {
      if (!isDraggingRef.current || !dragAnchor.current) return
      const anchor = dragAnchor.current
      if (anchor.rowIndex !== rowIndex || anchor.columnIndex !== columnIndex) {
        setSelectionRange({ start: anchor, end: { rowIndex, columnIndex } })
      } else {
        setSelectionRange(null)
      }
      setFocusedCellRaw({ rowIndex, columnIndex })
    },
    [],
  )

  // Stable: no deps
  const handleCellMouseUp = useCallback(() => {
    setIsDragging(false)
    dragAnchor.current = null
  }, [])

  // This one needs to read current state for keyboard navigation,
  // but it's only used in the keydown handler (not passed as prop to rows)
  const handleSelectionKey = useCallback(
    (e: React.KeyboardEvent): boolean => {
      if (!e.shiftKey) return false

      const { rowIndex, columnIndex } = focusedCellRef.current
      let newEnd: CellPosition | null = null

      switch (e.key) {
        case 'ArrowDown':
          newEnd = { rowIndex: Math.min(rowIndex + 1, maxRowRef.current), columnIndex }
          break
        case 'ArrowUp':
          newEnd = { rowIndex: Math.max(rowIndex - 1, 0), columnIndex }
          break
        case 'ArrowRight':
          newEnd = { rowIndex, columnIndex: Math.min(columnIndex + 1, maxColRef.current) }
          break
        case 'ArrowLeft':
          newEnd = { rowIndex, columnIndex: Math.max(columnIndex - 1, 0) }
          break
        default:
          return false
      }

      if (newEnd) {
        e.preventDefault()
        const anchor = selectionRangeRef.current?.start ?? focusedCellRef.current
        setSelectionRange({ start: anchor, end: newEnd })
        setFocusedCellRaw(newEnd)
        return true
      }
      return false
    },
    [],
  )

  const isInSelection = useCallback(
    (row: number, col: number): boolean => {
      const sr = selectionRangeRef.current
      if (!sr) return false
      const minRow = Math.min(sr.start.rowIndex, sr.end.rowIndex)
      const maxR = Math.max(sr.start.rowIndex, sr.end.rowIndex)
      const minCol = Math.min(sr.start.columnIndex, sr.end.columnIndex)
      const maxC = Math.max(sr.start.columnIndex, sr.end.columnIndex)
      return row >= minRow && row <= maxR && col >= minCol && col <= maxC
    },
    [],
  )

  const clearSelection = useCallback(() => {
    setSelectionRange(null)
  }, [])

  const getSelectionBounds = useCallback((): SelectionBounds | null => {
    const sr = selectionRangeRef.current
    if (!sr) return null
    return {
      minRow: Math.min(sr.start.rowIndex, sr.end.rowIndex),
      maxRow: Math.max(sr.start.rowIndex, sr.end.rowIndex),
      minCol: Math.min(sr.start.columnIndex, sr.end.columnIndex),
      maxCol: Math.max(sr.start.columnIndex, sr.end.columnIndex),
    }
  }, [])

  return {
    focusedCell,
    selectionRange,
    setFocusedCell,
    handleCellClick,
    handleCellMouseDown,
    handleCellMouseEnter,
    handleCellMouseUp,
    handleSelectionKey,
    isInSelection,
    clearSelection,
    getSelectionBounds,
    isDragging,
  }
}
