import { useEffect, useRef } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api } from '@/shared/lib/api-client'
import type { DeltaSyncResponse } from '@/shared/types/api'

const SYNC_INTERVAL_MS = 30_000

export function useDeltaSync() {
  const isComplete = useWorkItemIndex((s) => s.isComplete)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!isComplete) return

    const { lastSyncTime } = useWorkItemIndex.getState()
    if (!lastSyncTime) return

    async function sync() {
      const store = useWorkItemIndex.getState()
      const since = store.lastSyncTime
      if (!since) return

      // Abort any in-flight sync before starting a new one
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      try {
        const data = await api.get<DeltaSyncResponse>(
          `/work-items/changes?since=${encodeURIComponent(since)}`,
          controller.signal,
        )

        if (data.updated.length > 0) {
          store.updateItems(data.updated)
        }
        if (data.deleted.length > 0) {
          store.removeItems(data.deleted)
        }

        store.setLastSyncTime(data.serverTime)
      } catch (err) {
        // Ignore abort errors; other failures are non-critical, will retry next interval
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }

    intervalRef.current = setInterval(sync, SYNC_INTERVAL_MS)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      // Cancel in-flight request on unmount
      abortRef.current?.abort()
    }
  }, [isComplete])
}
