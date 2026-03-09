import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUIStore } from '@/stores/ui-store'

export function StatusBar() {
  const loadedCount = useWorkItemIndex((s) => s.loadedCount)
  const isComplete = useWorkItemIndex((s) => s.isComplete)
  const lastSyncTime = useWorkItemIndex((s) => s.lastSyncTime)
  const isLoading = useWorkItemIndex((s) => s.isLoading)
  const selectedId = useUIStore((s) => s.selectedWorkItemId)
  const filters = useUIStore((s) => s.filters)

  const activeFilterCount = [
    filters.statuses.length > 0,
    filters.assignee !== null,
    filters.tier !== null,
    filters.search !== '',
    filters.clientFocus !== null,
    filters.quickFilter !== null,
  ].filter(Boolean).length

  const syncAgo = lastSyncTime
    ? formatTimeAgo(new Date(lastSyncTime))
    : null

  return (
    <footer className="flex items-center justify-between h-7 px-4 border-t border-[var(--color-border)] bg-[var(--color-surface-raised)] text-xs text-[var(--color-text-tertiary)] select-none">
      <div className="flex items-center gap-3">
        {selectedId !== null && (
          <span>
            선택: #{selectedId}
          </span>
        )}
        {activeFilterCount > 0 && (
          <span>필터 {activeFilterCount}개</span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {isLoading && (
          <span className="flex items-center gap-1.5">
            <span className="flex items-center gap-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-1" />
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-2" />
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-3" />
            </span>
            <span>로딩 중</span>
            <span className="tabular-nums font-medium">{loadedCount.toLocaleString()}</span>
            <span>건</span>
          </span>
        )}
        {isComplete && (
          <span className="tabular-nums">
            {loadedCount.toLocaleString()}건
          </span>
        )}
        {syncAgo && (
          <span className="flex items-center gap-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-success)]" />
            동기화: {syncAgo}
          </span>
        )}
      </div>
    </footer>
  )
}

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return `${seconds}초전`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}분전`
  return `${Math.floor(minutes / 60)}시간전`
}
