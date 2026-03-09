import { create } from 'zustand'

export interface UndoEntry {
  itemId: number
  field: string
  oldValue: unknown
  newValue: unknown
  timestamp: number
}

const MAX_UNDO_STACK = 50

interface UndoState {
  stack: UndoEntry[]
  push: (entry: Omit<UndoEntry, 'timestamp'>) => void
  pop: () => UndoEntry | undefined
  clear: () => void
}

export const useUndoStore = create<UndoState>((set, get) => ({
  stack: [],

  push: (entry) =>
    set((state) => ({
      stack: [...state.stack.slice(-(MAX_UNDO_STACK - 1)), { ...entry, timestamp: Date.now() }],
    })),

  pop: () => {
    const { stack } = get()
    if (stack.length === 0) return undefined
    const entry = stack[stack.length - 1]!
    set({ stack: stack.slice(0, -1) })
    return entry
  },

  clear: () => set({ stack: [] }),
}))
