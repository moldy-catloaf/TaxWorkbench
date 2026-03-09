import { create } from 'zustand'
import type { WorkItemSummary } from '@/shared/types/api'

interface WorkItemIndexState {
  /** All work items keyed by ID for O(1) lookup */
  items: Map<number, WorkItemSummary>

  /** Version counter — incremented on every mutation to trigger re-renders */
  _v: number

  /** Loading state */
  isLoading: boolean
  loadedCount: number
  totalExpected: number | null
  isComplete: boolean

  /** Last successful sync timestamp (ISO string) */
  lastSyncTime: string | null

  /** Actions */
  bulkLoad: (allItems: WorkItemSummary[]) => void
  bulkLoadChunked: (allItems: WorkItemSummary[]) => Promise<void>
  appendItems: (newItems: WorkItemSummary[]) => void
  setProgress: (count: number) => void
  updateItem: (item: WorkItemSummary) => void
  /** Batch update multiple items in a single render */
  updateItems: (items: WorkItemSummary[]) => void
  /** Patch specific fields on multiple IDs in a single render */
  patchItems: (ids: number[], fields: Partial<WorkItemSummary>) => void
  removeItems: (ids: number[]) => void
  setTotalExpected: (count: number) => void
  setLoading: (loading: boolean) => void
  setComplete: (complete: boolean) => void
  setLastSyncTime: (time: string) => void
  reset: () => void

  /** Derived - computed on demand */
  getItemsArray: () => WorkItemSummary[]
}

export const useWorkItemIndex = create<WorkItemIndexState>((set, get) => ({
  items: new Map(),
  _v: 0,
  isLoading: false,
  loadedCount: 0,
  totalExpected: null,
  isComplete: false,
  lastSyncTime: null,

  /** Load all items at once — single Map creation, single render (internal/sync) */
  bulkLoad: (allItems) => {
    const map = new Map<number, WorkItemSummary>()
    for (const item of allItems) {
      map.set(item.id, item)
    }
    set({ items: map, loadedCount: map.size, _v: get()._v + 1 })
  },

  /** Chunked bulk load — yields to main thread every 5K items so UI stays responsive.
   *  Does NOT bump _v — caller is responsible for bumping after overlay dismisses. */
  bulkLoadChunked: async (allItems) => {
    const map = get().items
    const CHUNK = 5000
    for (let i = 0; i < allItems.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, allItems.length)
      for (let j = i; j < end; j++) {
        map.set(allItems[j]!.id, allItems[j]!)
      }
      set({ loadedCount: end })
      if (i + CHUNK < allItems.length) {
        await new Promise((r) => setTimeout(r, 0))
      }
    }
  },

  /** Append new items — in-place Map.set */
  appendItems: (newItems) => {
    const map = get().items
    for (const item of newItems) {
      map.set(item.id, item)
    }
    set({ loadedCount: map.size, _v: get()._v + 1 })
  },

  /** Lightweight progress update — no Map mutation */
  setProgress: (count) => set({ loadedCount: count }),

  updateItem: (item) => {
    get().items.set(item.id, item)
    set({ _v: get()._v + 1 })
  },

  /** Batch update — in-place for N items, single React render */
  updateItems: (items) => {
    const map = get().items
    for (const item of items) {
      map.set(item.id, item)
    }
    set({ _v: get()._v + 1 })
  },

  /** Patch fields on multiple IDs — in-place, single render */
  patchItems: (ids, fields) => {
    const map = get().items
    for (const id of ids) {
      const existing = map.get(id)
      if (existing) {
        map.set(id, { ...existing, ...fields })
      }
    }
    set({ _v: get()._v + 1 })
  },

  removeItems: (ids) => {
    const map = get().items
    for (const id of ids) {
      map.delete(id)
    }
    set({ loadedCount: map.size, _v: get()._v + 1 })
  },

  setTotalExpected: (totalExpected) => set({ totalExpected }),
  setLoading: (isLoading) => set({ isLoading }),
  setComplete: (isComplete) => set({ isComplete }),
  setLastSyncTime: (lastSyncTime) => set({ lastSyncTime }),

  reset: () =>
    set({
      items: new Map(),
      _v: get()._v + 1,
      isLoading: false,
      loadedCount: 0,
      totalExpected: null,
      isComplete: false,
      lastSyncTime: null,
    }),

  getItemsArray: () => Array.from(get().items.values()),
}))

/**
 * Subscribe to item changes via _v counter, access items via getState().
 *
 * **For transient UIs only** (search overlay, command palette) where the full
 * Map reference is iterated on each render anyway. Hooks that derive filtered
 * or sorted lists with `useMemo` should subscribe to `_v` directly via
 * `useWorkItemIndex((s) => s._v)` and call `getState().items` inside the memo
 * to avoid unnecessary re-render cascades.
 */
export function useItems(): Map<number, WorkItemSummary> {
  useWorkItemIndex((s) => s._v)
  return useWorkItemIndex.getState().items
}
