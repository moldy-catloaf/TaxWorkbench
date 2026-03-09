import { useCallback, useRef } from 'react'
import type { CellPosition } from '../types'
import type { Virtualizer } from '@tanstack/react-virtual'

interface UseKeyboardNavOptions {
  focusedCell: CellPosition
  setFocusedCell: (pos: CellPosition) => void
  maxRow: number
  maxCol: number
  editableColIndices: number[]
  virtualizer: Virtualizer<HTMLDivElement, Element>
}

export function useKeyboardNav({
  focusedCell,
  setFocusedCell,
  maxRow,
  maxCol,
  editableColIndices,
  virtualizer,
}: UseKeyboardNavOptions) {
  // Use refs to keep callback stable across renders
  const focusedCellRef = useRef(focusedCell)
  focusedCellRef.current = focusedCell
  const setFocusedCellRef = useRef(setFocusedCell)
  setFocusedCellRef.current = setFocusedCell
  const maxRowRef = useRef(maxRow)
  maxRowRef.current = maxRow
  const maxColRef = useRef(maxCol)
  maxColRef.current = maxCol
  const virtualizerRef = useRef(virtualizer)
  virtualizerRef.current = virtualizer

  const handleNavigationKey = useCallback(
    (e: React.KeyboardEvent): boolean => {
      const { rowIndex: row, columnIndex: col } = focusedCellRef.current
      const mr = maxRowRef.current
      const mc = maxColRef.current
      const virt = virtualizerRef.current
      const setFC = setFocusedCellRef.current

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setFC({ rowIndex: Math.min(row + 1, mr), columnIndex: col })
          virt.scrollToIndex(Math.min(row + 1, mr), { align: 'auto' })
          return true

        case 'ArrowUp':
          e.preventDefault()
          setFC({ rowIndex: Math.max(row - 1, 0), columnIndex: col })
          virt.scrollToIndex(Math.max(row - 1, 0), { align: 'auto' })
          return true

        case 'ArrowRight':
          e.preventDefault()
          setFC({ rowIndex: row, columnIndex: Math.min(col + 1, mc) })
          return true

        case 'ArrowLeft':
          e.preventDefault()
          setFC({ rowIndex: row, columnIndex: Math.max(col - 1, 0) })
          return true

        case 'Tab': {
          e.preventDefault()
          if (e.shiftKey) {
            // Previous editable column
            const idx = editableColIndices.indexOf(col)
            if (idx > 0) {
              setFC({ rowIndex: row, columnIndex: editableColIndices[idx - 1]! })
            } else if (row > 0) {
              setFC({
                rowIndex: row - 1,
                columnIndex: editableColIndices[editableColIndices.length - 1]!,
              })
              virt.scrollToIndex(row - 1, { align: 'auto' })
            }
          } else {
            // Next editable column
            const idx = editableColIndices.indexOf(col)
            if (idx >= 0 && idx < editableColIndices.length - 1) {
              setFC({ rowIndex: row, columnIndex: editableColIndices[idx + 1]! })
            } else {
              setFC({ rowIndex: Math.min(row + 1, mr), columnIndex: editableColIndices[0]! })
              virt.scrollToIndex(Math.min(row + 1, mr), { align: 'auto' })
            }
          }
          return true
        }

        case 'Home':
          e.preventDefault()
          if (e.ctrlKey) {
            setFC({ rowIndex: 0, columnIndex: 0 })
            virt.scrollToIndex(0, { align: 'auto' })
          } else {
            setFC({ rowIndex: row, columnIndex: 0 })
          }
          return true

        case 'End':
          e.preventDefault()
          if (e.ctrlKey) {
            setFC({ rowIndex: mr, columnIndex: mc })
            virt.scrollToIndex(mr, { align: 'auto' })
          } else {
            setFC({ rowIndex: row, columnIndex: mc })
          }
          return true

        case 'PageDown': {
          e.preventDefault()
          const jump = Math.floor(virt.getVirtualItems().length * 0.8)
          const newRow = Math.min(row + jump, mr)
          setFC({ rowIndex: newRow, columnIndex: col })
          virt.scrollToIndex(newRow, { align: 'auto' })
          return true
        }

        case 'PageUp': {
          e.preventDefault()
          const jump = Math.floor(virt.getVirtualItems().length * 0.8)
          const newRow = Math.max(row - jump, 0)
          setFC({ rowIndex: newRow, columnIndex: col })
          virt.scrollToIndex(newRow, { align: 'auto' })
          return true
        }

        default:
          return false
      }
    },
    [editableColIndices],
  )

  return { handleNavigationKey }
}
