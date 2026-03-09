import { create } from 'zustand'
import type { WorkStatus, ClientTier, TaxType, WorkType, WorkItemSummary } from '@/shared/types/api'

export interface ConflictField {
  fieldName: string
  original: string
  mine: string
  server: string
}

export interface ConflictData {
  itemId: number
  conflicts: ConflictField[]
  serverItem: WorkItemSummary
  myChanges: Record<string, unknown>
}

/** Per-column text/select filters (header filter row) */
export interface ColumnFilters {
  clientName: string
  type: WorkType | null
  taxType: TaxType | null
  status: WorkStatus | null
  assignee: string
  priority: string | null
}

interface FilterState {
  statuses: WorkStatus[]
  assignee: string | null
  tier: ClientTier | null
  taxType: TaxType | null
  workType: WorkType | null
  taxYear: number | null
  search: string
  dueBefore: string | null
  clientFocus: string | null // clientName for focus view
  quickFilter: 'mine' | 'today' | 'overdue' | 'vip' | 'thisWeek' | 'longStay' | 'vipUnassigned' | null
  columnFilters: ColumnFilters
}

interface UIState {
  /** Filter state */
  filters: FilterState

  /** Layout state */
  isDashboardCollapsed: boolean
  isDrawerOpen: boolean
  isCreateDialogOpen: boolean
  isBulkImportOpen: boolean
  selectedWorkItemId: number | null

  /** Deleted items view */
  isDeletedViewOpen: boolean

  /** Recent changes panel */
  isRecentChangesOpen: boolean

  /** Export dialog */
  isExportDialogOpen: boolean

  /** Client dialog */
  isClientDialogOpen: boolean

  /** Dead letter panel */
  isDeadLetterPanelOpen: boolean

  /** Conflict resolution */
  conflictData: ConflictData | null

  /** Bulk selection */
  selectedIds: Set<number>

  /** Theme */
  theme: 'light' | 'dark' | 'system'

  /** Actions */
  setFilters: (filters: Partial<FilterState>) => void
  setColumnFilter: <K extends keyof ColumnFilters>(key: K, value: ColumnFilters[K]) => void
  resetFilters: () => void
  setDashboardCollapsed: (collapsed: boolean) => void
  toggleCreateDialog: () => void
  toggleClientDialog: () => void
  toggleDeadLetterPanel: () => void
  toggleExportDialog: () => void
  toggleBulkImport: () => void
  toggleDrawer: () => void
  setDrawerOpen: (open: boolean) => void
  setSelectedWorkItemId: (id: number | null) => void
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  toggleSelection: (id: number) => void
  selectAll: (ids: number[]) => void
  clearSelection: () => void
  setDeletedViewOpen: (open: boolean) => void
  setRecentChangesOpen: (open: boolean) => void
  setConflictData: (data: ConflictData | null) => void
}

const savedQuickFilter = localStorage.getItem('tw-quick-filter') as FilterState['quickFilter'] | null

const defaultColumnFilters: ColumnFilters = {
  clientName: '',
  type: null,
  taxType: null,
  status: null,
  assignee: '',
  priority: null,
}

const defaultFilters: FilterState = {
  statuses: [],
  assignee: null,
  tier: null,
  taxType: null,
  workType: null,
  taxYear: null,
  search: '',
  dueBefore: null,
  clientFocus: null,
  quickFilter: savedQuickFilter ?? null,
  columnFilters: { ...defaultColumnFilters },
}

export const useUIStore = create<UIState>((set) => ({
  filters: { ...defaultFilters },
  isDashboardCollapsed: false,
  isDrawerOpen: false,
  isCreateDialogOpen: false,
  isExportDialogOpen: false,
  isClientDialogOpen: false,
  isDeadLetterPanelOpen: false,
  isBulkImportOpen: false,
  selectedWorkItemId: null,
  isDeletedViewOpen: false,
  isRecentChangesOpen: false,
  conflictData: null,
  selectedIds: new Set(),
  theme: (localStorage.getItem('tw-theme') as UIState['theme']) ?? 'system',

  setFilters: (partial) => {
    if ('quickFilter' in partial) {
      if (partial.quickFilter) {
        localStorage.setItem('tw-quick-filter', partial.quickFilter)
      } else {
        localStorage.removeItem('tw-quick-filter')
      }
    }
    set((state) => ({
      filters: { ...state.filters, ...partial },
    }))
  },

  setColumnFilter: (key, value) =>
    set((state) => ({
      filters: {
        ...state.filters,
        columnFilters: { ...state.filters.columnFilters, [key]: value },
      },
    })),

  resetFilters: () => set({ filters: { ...defaultFilters, columnFilters: { ...defaultColumnFilters } } }),

  setDashboardCollapsed: (isDashboardCollapsed) => set({ isDashboardCollapsed }),

  toggleCreateDialog: () => set((state) => ({ isCreateDialogOpen: !state.isCreateDialogOpen })),

  toggleClientDialog: () => set((state) => ({ isClientDialogOpen: !state.isClientDialogOpen })),

  toggleDeadLetterPanel: () => set((state) => ({ isDeadLetterPanelOpen: !state.isDeadLetterPanelOpen })),

  toggleExportDialog: () => set((state) => ({ isExportDialogOpen: !state.isExportDialogOpen })),

  toggleBulkImport: () => set((state) => ({ isBulkImportOpen: !state.isBulkImportOpen })),

  toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),

  setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),

  setSelectedWorkItemId: (selectedWorkItemId) => set({ selectedWorkItemId }),

  setTheme: (theme) => {
    localStorage.setItem('tw-theme', theme)
    set({ theme })
  },

  toggleSelection: (id) =>
    set((state) => {
      const next = new Set(state.selectedIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { selectedIds: next }
    }),

  selectAll: (ids) => set({ selectedIds: new Set(ids) }),

  clearSelection: () => set({ selectedIds: new Set() }),

  setDeletedViewOpen: (isDeletedViewOpen) => set({ isDeletedViewOpen }),

  setRecentChangesOpen: (isRecentChangesOpen) => set({ isRecentChangesOpen }),

  setConflictData: (conflictData) => set({ conflictData }),
}))
