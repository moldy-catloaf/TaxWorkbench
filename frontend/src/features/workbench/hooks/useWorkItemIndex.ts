import { useEffect } from 'react'
import { toast } from 'sonner'
import { useWorkItemIndex as useStore } from '@/stores/work-item-index'
import { api } from '@/shared/lib/api-client'
import type { WorkItemSummary } from '@/shared/types/api'
import { loadFromIdb, saveToIdb, deleteFromIdb } from '@/shared/lib/idb-cache'

const IDB_KEY = 'work-item-index'

let loadPromise: Promise<void> | null = null

/**
 * Strip fields from the NDJSON response that WorkItemSummary doesn't need.
 * The backend sends clientId, memo, completedAt, createdAt per row which
 * wastes ~40-60 bytes/row * 100K rows = 4-6MB of unnecessary data in memory.
 */
function toSummary(raw: Record<string, unknown>): WorkItemSummary {
  return {
    id: raw.id as number,
    clientName: raw.clientName as string,
    bizNo: (raw.bizNo as string | null) ?? null,
    status: raw.status as WorkItemSummary['status'],
    type: raw.type as WorkItemSummary['type'],
    assignee: (raw.assignee as string | null) ?? null,
    dueDate: (raw.dueDate as string | null) ?? null,
    tier: raw.tier as WorkItemSummary['tier'],
    tags: (raw.tags as string[]) ?? [],
    priority: raw.priority as WorkItemSummary['priority'],
    updatedAt: raw.updatedAt as string,
    version: raw.version as number,
    taxType: (raw.taxType as WorkItemSummary['taxType']) ?? null,
    taxYear: (raw.taxYear as number | null) ?? null,
    statusChangedAt: (raw.statusChangedAt as string | null) ?? null,
  }
}

async function streamFromServer(): Promise<void> {
  // Fetch total count for progress bar (non-blocking)
  api.get<{ count: number }>('/work-items/count')
    .then(({ count }) => useStore.getState().setTotalExpected(count))
    .catch(() => {})

  const controller = new AbortController()
  const allItems: WorkItemSummary[] = []
  let lastFlushTime = Date.now()
  let flushCount = 0
  const FIRST_FLUSH_INTERVAL = 500 // first flush fast for perceived speed
  const SUBSEQUENT_FLUSH_INTERVAL = 2000 // subsequent flushes slower to reduce Map copies

  const map = useStore.getState().items

  await api.streamNdjson<Record<string, unknown>>(
    '/work-items/index',
    (batch) => {
      for (const raw of batch) {
        const item = toSummary(raw)
        allItems.push(item)
        map.set(item.id, item)
      }

      // Update loadedCount for progress display only — don't bump _v
      // to avoid triggering expensive useMemo recomputations mid-stream
      const now = Date.now()
      const interval = flushCount === 0 ? FIRST_FLUSH_INTERVAL : SUBSEQUENT_FLUSH_INTERVAL
      if (now - lastFlushTime >= interval) {
        useStore.setState({ loadedCount: allItems.length })
        lastFlushTime = now
        flushCount++
      }
    },
    controller.signal,
  )

  // 1) Dismiss overlay FIRST — set complete/loading before _v bump
  //    so the overlay can fade out without being blocked by heavy filtering
  const store = useStore.getState()
  useStore.setState({ loadedCount: allItems.length, totalExpected: allItems.length })
  store.setComplete(true)
  store.setLoading(false)
  store.setLastSyncTime(new Date().toISOString())

  // 2) Defer _v bump — triggers useFilteredItems (heavy) AFTER overlay starts fading
  await new Promise((r) => requestAnimationFrame(r))
  useStore.setState({ _v: useStore.getState()._v + 1 })

  // Save to IndexedDB in background (off main thread via IDB async)
  saveToIdb(IDB_KEY, allItems).catch(() => {})

  toast.success(`${allItems.length.toLocaleString()}건 로딩 완료`, {
    duration: 3000,
  })
}

function doLoad(): Promise<void> {
  const store = useStore.getState()
  store.setLoading(true)

  return (async () => {
    try {
      // Try IndexedDB cache first
      const cached = await loadFromIdb<WorkItemSummary[]>(IDB_KEY)
      if (cached && cached.length > 0) {
        store.setTotalExpected(cached.length)
        await store.bulkLoadChunked(cached)
        // Dismiss overlay first, then bump _v
        store.setComplete(true)
        store.setLoading(false)
        store.setLastSyncTime(new Date().toISOString())
        await new Promise((r) => requestAnimationFrame(r))
        useStore.setState({ _v: useStore.getState()._v + 1 })

        // Background: verify cache is not stale by checking server count
        try {
          const resp = await api.get<{ count: number }>('/work-items/count')
          if (resp.count !== cached.length) {
            // Cache is stale — re-stream from server
            store.reset()
            store.setLoading(true)
            store.setTotalExpected(resp.count)
            await deleteFromIdb(IDB_KEY)
            await streamFromServer()
          }
        } catch {
          // Server unreachable — keep using cache
        }
        return
      }
    } catch {
      // IDB failed, proceed with streaming
    }

    try {
      await streamFromServer()
    } catch (error) {
      loadPromise = null
      useStore.getState().setLoading(false)
      toast.error('데이터 로딩 실패', {
        action: {
          label: '재시도',
          onClick: () => {
            useStore.getState().reset()
            loadPromise = doLoad()
          },
        },
      })
    }
  })()
}

export function useWorkItemIndexLoader() {
  useEffect(() => {
    const { isComplete } = useStore.getState()
    if (isComplete) return
    if (!loadPromise) {
      loadPromise = doLoad()
    }
  }, [])
}
