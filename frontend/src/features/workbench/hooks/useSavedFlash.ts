import { useMemo, useRef, useSyncExternalStore } from 'react'

/**
 * Lightweight flash state for cell save feedback.
 * Uses useSyncExternalStore to avoid re-rendering the entire table.
 * Only the specific TableRow containing the flashed cell will re-render.
 */

const FLASH_DURATION = 600

// Global state
const flashedCells = new Map<string, number>() // "itemId:field" -> timestamp
const listeners = new Set<() => void>()

// Snapshot version — incremented on every change so useSyncExternalStore detects updates
let snapshotVersion = 0

function emitChange() {
  snapshotVersion++
  for (const fn of listeners) fn()
}

export function flashCell(itemId: number, field: string) {
  const key = `${itemId}:${field}`
  flashedCells.set(key, Date.now())
  emitChange()
  setTimeout(() => {
    flashedCells.delete(key)
    emitChange()
  }, FLASH_DURATION)
}

function subscribe(callback: () => void) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

function getSnapshot() {
  return snapshotVersion
}

/**
 * Returns the set of flashed field keys for a specific item.
 * Only creates a new Set reference when the flash state actually changes.
 */
export function useFlashedFields(itemId: number): Set<string> {
  const version = useSyncExternalStore(subscribe, getSnapshot)
  const prevRef = useRef<{ version: number; set: Set<string> }>({ version: -1, set: new Set() })

  return useMemo(() => {
    // Extract fields for this item
    const fields = new Set<string>()
    const prefix = `${itemId}:`
    for (const key of flashedCells.keys()) {
      if (key.startsWith(prefix)) {
        fields.add(key.substring(prefix.length))
      }
    }

    // Return same reference if content hasn't changed
    const prev = prevRef.current
    if (prev.version !== version) {
      const prevFields = prev.set
      if (fields.size === prevFields.size && [...fields].every(f => prevFields.has(f))) {
        prev.version = version
        return prevFields
      }
      prevRef.current = { version, set: fields }
    }

    return fields
  }, [itemId, version])
}

/**
 * Check if a specific cell is currently flashed.
 */
export function useCellFlashed(itemId: number, field: string): boolean {
  useSyncExternalStore(subscribe, getSnapshot)
  return flashedCells.has(`${itemId}:${field}`)
}
