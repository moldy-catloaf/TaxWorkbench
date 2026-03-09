import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import type { WorkItemSummary } from '@/shared/types/api'
import { WORK_TYPE_LABELS, TAX_TYPE_LABELS, STATUS_LABELS, PRIORITY_LABELS } from '@/shared/lib/labels'

/** Build a reverse map (Korean label -> English enum) from a labels record, plus identity entries */
function buildReverseMap(labels: Record<string, string>): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [eng, kor] of Object.entries(labels)) {
    map[kor] = eng
    map[eng] = eng
  }
  return map
}

const REVERSE_WORK_TYPE = buildReverseMap(WORK_TYPE_LABELS)
const REVERSE_TAX_TYPE = buildReverseMap(TAX_TYPE_LABELS)
const REVERSE_STATUS = buildReverseMap(STATUS_LABELS)
const REVERSE_PRIORITY = buildReverseMap(PRIORITY_LABELS)

/** Column mapping: table column index -> field name on WorkItemSummary */
const COL_FIELD_MAP: Record<number, keyof WorkItemSummary> = {
  // 0: checkbox (skip), 1: rowNum (skip), 2: clientName (skip - read only)
  3: 'type',
  4: 'taxType',
  5: 'taxYear',
  6: 'status',
  7: 'assignee',
  8: 'dueDate',
  // 9: stayDays (skip - computed)
  10: 'priority',
}

export interface PasteData {
  /** Starting position in the table */
  startRow: number
  startCol: number
  /** Parsed cell values [row][col] */
  cells: string[][]
  /** Mapped updates: itemId -> { field: value } */
  updates: Array<{
    itemId: number
    clientName: string
    changes: Record<string, unknown>
  }>
}

/** Parse TSV/CSV text from clipboard */
function parseClipboardText(text: string): string[][] {
  const lines = text.trim().split(/\r?\n/)
  return lines.map((line) => line.split('\t'))
}

/** Convert display value to API value */
function normalizeValue(field: string, raw: string): unknown {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '-') return null

  switch (field) {
    case 'type':
      return REVERSE_WORK_TYPE[trimmed] ?? trimmed
    case 'taxType':
      return REVERSE_TAX_TYPE[trimmed] ?? trimmed
    case 'status':
      return REVERSE_STATUS[trimmed] ?? trimmed
    case 'priority':
      return REVERSE_PRIORITY[trimmed] ?? trimmed
    case 'taxYear': {
      const num = Number(trimmed)
      return isNaN(num) ? null : num
    }
    case 'dueDate': {
      // Accept YYYY-MM-DD or MM/DD or various formats
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
      // Try to parse as date
      const d = new Date(trimmed)
      if (!isNaN(d.getTime())) {
        return d.toISOString().substring(0, 10)
      }
      return trimmed
    }
    default:
      return trimmed
  }
}

export function useClipboardPaste(
  rows: { original: WorkItemSummary }[],
  focusedCell: { row: number; col: number },
  updateField: (itemId: number, field: string, value: unknown) => void,
) {
  const [pastePreview, setPastePreview] = useState<PasteData | null>(null)

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      // Don't intercept if editing an input
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return
      }

      const text = e.clipboardData?.getData('text/plain')
      if (!text?.trim()) return

      e.preventDefault()

      const cells = parseClipboardText(text)
      const isSingleCell = cells.length === 1 && cells[0]!.length === 1

      if (isSingleCell) {
        // Single cell paste - apply immediately
        const { row, col } = focusedCell
        const field = COL_FIELD_MAP[col]
        if (!field) {
          toast.error('이 열은 붙여넣기할 수 없습니다')
          return
        }
        const targetRow = rows[row]
        if (!targetRow) return

        const value = normalizeValue(field, cells[0]![0]!)
        updateField(targetRow.original.id, field, value)
        toast.success('붙여넣기 완료')
        return
      }

      // Multi-cell paste - show preview
      const { row: startRow, col: startCol } = focusedCell
      const updates: PasteData['updates'] = []

      for (let r = 0; r < cells.length; r++) {
        const targetRow = rows[startRow + r]
        if (!targetRow) break

        const changes: Record<string, unknown> = {}
        for (let c = 0; c < cells[r]!.length; c++) {
          const colIdx = startCol + c
          const field = COL_FIELD_MAP[colIdx]
          if (!field) continue

          const value = normalizeValue(field, cells[r]![c]!)
          changes[field] = value
        }

        if (Object.keys(changes).length > 0) {
          updates.push({
            itemId: targetRow.original.id,
            clientName: targetRow.original.clientName,
            changes,
          })
        }
      }

      if (updates.length === 0) {
        toast.error('붙여넣기할 수 있는 데이터가 없습니다')
        return
      }

      setPastePreview({
        startRow,
        startCol,
        cells,
        updates,
      })
    },
    [focusedCell, rows, updateField],
  )

  const applyPaste = useCallback(() => {
    if (!pastePreview) return

    for (const { itemId, changes } of pastePreview.updates) {
      for (const [field, value] of Object.entries(changes)) {
        updateField(itemId, field, value)
      }
    }

    toast.success(`${pastePreview.updates.length}건 붙여넣기 완료`)
    setPastePreview(null)
  }, [pastePreview, updateField])

  const cancelPaste = useCallback(() => {
    setPastePreview(null)
  }, [])

  return { handlePaste, pastePreview, applyPaste, cancelPaste }
}
