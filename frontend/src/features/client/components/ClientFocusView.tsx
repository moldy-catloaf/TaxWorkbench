import { useMemo } from 'react'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { StatusBadge } from '@/features/workbench/components/StatusBadge'
import type { WorkStatus, WorkItemSummary } from '@/shared/types/api'

export function ClientFocusView() {
  const clientFocus = useUIStore((s) => s.filters.clientFocus)
  const setFilters = useUIStore((s) => s.setFilters)
  const version = useWorkItemIndex((s) => s._v)

  const { clientItems, first, statusCounts, earliestDue } = useMemo(() => {
    const items = useWorkItemIndex.getState().items
    const filtered: WorkItemSummary[] = []
    const counts: Record<WorkStatus, number> = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0,
      HOLD: 0,
    }
    let earliest: WorkItemSummary | undefined = undefined

    for (const item of items.values()) {
      if (item.clientName !== clientFocus) continue
      filtered.push(item)
      counts[item.status]++
      if (item.dueDate && item.status !== 'DONE') {
        if (!earliest || item.dueDate < earliest.dueDate!) {
          earliest = item
        }
      }
    }

    return { clientItems: filtered, first: filtered[0], statusCounts: counts, earliestDue: earliest }
  }, [version, clientFocus])

  if (!clientFocus) return null

  return (
    <div className="px-4 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            {clientFocus}
          </h3>
          {first && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-tertiary)]">
              {first.tier !== 'BASIC' && (
                <span className={first.tier === 'VIP' ? 'text-[var(--color-tier-vip)]' : 'text-[var(--color-tier-premium)]'}>
                  {first.tier}
                </span>
              )}
              {first.bizNo && <span className="tabular-nums">{first.bizNo}</span>}
            </div>
          )}
        </div>
        <button
          onClick={() => setFilters({ clientFocus: null })}
          className="text-[13px] text-[var(--color-text-link)] hover:underline"
        >
          전체 목록
        </button>
      </div>
      <div className="flex items-center gap-3 mt-1">
        <span className="text-xs text-[var(--color-text-tertiary)]">
          업무 {clientItems.length}건:
        </span>
        {(['TODO', 'IN_PROGRESS', 'DONE', 'HOLD'] as WorkStatus[]).map((status) => {
          const count = statusCounts[status]
          if (count === 0) return null
          return (
            <span key={status} className="flex items-center gap-0.5">
              <StatusBadge status={status} compact />
              <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
                {count}
              </span>
            </span>
          )
        })}
        {earliestDue && (
          <span className="text-xs text-[var(--color-text-tertiary)]">
            가장 급한 마감: {new Date(earliestDue.dueDate!).toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  )
}
