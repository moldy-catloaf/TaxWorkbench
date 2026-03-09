import type { WorkItemSummary } from '@/shared/types/api'

/** Cell editing state */
export interface CellEditState {
  rowId: number
  columnId: string
  originalValue: unknown
}

/** Selection state for keyboard navigation */
export interface CellPosition {
  rowIndex: number
  columnIndex: number
}

export interface SelectionRange {
  start: CellPosition
  end: CellPosition
}

/** Table column meta for inline editing */
export interface WorkbenchColumnMeta {
  editable: boolean
  editorType: 'text' | 'select' | 'combobox' | 'date' | 'tags' | 'memo' | 'checkbox'
}

/** Re-export for convenience */
export type { WorkItemSummary }
