import { create } from 'zustand'

/**
 * Separate store for bulk selection to avoid triggering full table re-renders.
 * Uses a plain object instead of Set for O(1) toggle without full copy.
 */
interface SelectionState {
  /** Selected IDs as object keys for O(1) lookup without Set copy overhead */
  _selected: Record<number, true>
  /** Version counter — incremented on every change to trigger minimal re-renders */
  _version: number

  /** Check if an ID is selected */
  has: (id: number) => boolean
  /** Get count of selected items */
  count: () => number
  /** Get all selected IDs as array */
  ids: () => number[]

  /** Actions */
  toggle: (id: number) => void
  selectAll: (ids: number[]) => void
  clear: () => void
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  _selected: {},
  _version: 0,

  has: (id) => id in get()._selected,

  count: () => Object.keys(get()._selected).length,

  ids: () => Object.keys(get()._selected).map(Number),

  toggle: (id) =>
    set((state) => {
      // Shallow copy only the object reference, not deep copy
      const next = { ...state._selected }
      if (id in next) {
        delete next[id]
      } else {
        next[id] = true
      }
      return { _selected: next, _version: state._version + 1 }
    }),

  selectAll: (ids) => {
    const obj: Record<number, true> = {}
    for (const id of ids) {
      obj[id] = true
    }
    set((state) => ({ _selected: obj, _version: state._version + 1 }))
  },

  clear: () =>
    set((state) => ({ _selected: {}, _version: state._version + 1 })),
}))

/**
 * Hook for individual row to check if it's selected.
 * Only re-renders when this specific item's selection state changes.
 */
export function useIsSelected(id: number): boolean {
  return useSelectionStore((state) => id in state._selected)
}
