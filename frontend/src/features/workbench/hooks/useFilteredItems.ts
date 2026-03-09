import { useMemo, useDeferredValue } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUIStore } from '@/stores/ui-store'
import { useUserStore } from '@/stores/user-store'
import { isToday, isOverdue } from '@/shared/lib/date-utils'
import type { WorkItemSummary } from '@/shared/types/api'

/** Whether filtering is currently in progress (deferred search pending) */
export function useIsFiltering(): boolean {
  const filters = useUIStore((s) => s.filters)
  const deferredSearch = useDeferredValue(filters.search)
  return filters.search !== deferredSearch
}

export function useFilteredItems(): WorkItemSummary[] {
  // Subscribe to version counter — triggers re-render when items mutate in-place
  const version = useWorkItemIndex((s) => s._v)
  const filters = useUIStore((s) => s.filters)
  const currentUser = useUserStore((s) => s.currentUser)
  const deferredSearch = useDeferredValue(filters.search)

  return useMemo(() => {
    const items = useWorkItemIndex.getState().items

    // Pre-compute filter conditions
    const statusSet = filters.statuses.length > 0 ? new Set(filters.statuses) : null
    const cf = filters.columnFilters
    const searchLower = deferredSearch ? deferredSearch.toLowerCase() : null
    const cfClientLower = cf.clientName ? cf.clientName.toLowerCase() : null
    const cfAssigneeLower = cf.assignee ? cf.assignee.toLowerCase() : null

    // Pre-compute date boundaries for quick filters
    let now: Date | null = null
    let weekFromNow: Date | null = null
    if (filters.quickFilter === 'thisWeek') {
      now = new Date()
      weekFromNow = new Date(now)
      weekFromNow.setDate(weekFromNow.getDate() + 7)
    }
    const nowMs = filters.quickFilter === 'longStay' ? Date.now() : 0

    // Single-pass filter over Map values
    const result: WorkItemSummary[] = []
    for (const item of items.values()) {
      // Status filter
      if (statusSet && !statusSet.has(item.status)) continue

      // Assignee filter
      if (filters.assignee && item.assignee !== filters.assignee) continue

      // Tier filter
      if (filters.tier && item.tier !== filters.tier) continue

      // Tax type filter
      if (filters.taxType && item.taxType !== filters.taxType) continue

      // Work type filter
      if (filters.workType && item.type !== filters.workType) continue

      // Tax year filter
      if (filters.taxYear && item.taxYear !== filters.taxYear) continue

      // Client focus
      if (filters.clientFocus && item.clientName !== filters.clientFocus) continue

      // Quick filter
      if (filters.quickFilter === 'mine') {
        if (item.assignee !== currentUser.name) continue
      } else if (filters.quickFilter === 'today') {
        if (!item.dueDate || !isToday(item.dueDate) || item.status === 'DONE') continue
      } else if (filters.quickFilter === 'overdue') {
        if (!item.dueDate || !isOverdue(item.dueDate) || item.status === 'DONE' || item.status === 'HOLD') continue
      } else if (filters.quickFilter === 'vip') {
        if (item.tier !== 'VIP') continue
      } else if (filters.quickFilter === 'thisWeek') {
        if (!item.dueDate || item.status === 'DONE') continue
        const d = new Date(item.dueDate)
        if (d < now! || d > weekFromNow!) continue
      } else if (filters.quickFilter === 'longStay') {
        if (!item.statusChangedAt || item.status === 'DONE' || item.status === 'HOLD') continue
        const days = Math.floor((nowMs - new Date(item.statusChangedAt).getTime()) / (1000 * 60 * 60 * 24))
        if (days < 7) continue
      } else if (filters.quickFilter === 'vipUnassigned') {
        if (item.tier !== 'VIP' || item.assignee || item.status === 'DONE') continue
      }

      // Text search
      if (searchLower) {
        if (
          !item.clientName.toLowerCase().includes(searchLower) &&
          !(item.bizNo && item.bizNo.includes(searchLower)) &&
          !(item.assignee && item.assignee.toLowerCase().includes(searchLower)) &&
          !item.tags.some((t) => t.toLowerCase().includes(searchLower))
        ) continue
      }

      // Column-level filters
      if (cfClientLower && !item.clientName.toLowerCase().includes(cfClientLower)) continue
      if (cf.type && item.type !== cf.type) continue
      if (cf.taxType && item.taxType !== cf.taxType) continue
      if (cf.status && item.status !== cf.status) continue
      if (cfAssigneeLower && !item.assignee?.toLowerCase().includes(cfAssigneeLower)) continue
      if (cf.priority && item.priority !== cf.priority) continue

      result.push(item)
    }

    return result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, filters.statuses, filters.assignee, filters.tier, filters.taxType, filters.workType, filters.taxYear, filters.clientFocus, filters.quickFilter, filters.columnFilters, deferredSearch, currentUser.name])
}
