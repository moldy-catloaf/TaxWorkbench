import { useMemo } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUserStore } from '@/stores/user-store'
import { isToday, isOverdue } from '@/shared/lib/date-utils'
import type { WorkStatus, Priority } from '@/shared/types/api'

export interface DashboardStats {
  total: number
  byStatus: Record<WorkStatus, number>
  todayDue: number
  overdue: number
  thisWeekDue: number
  vipUnassigned: number
  longStay: number // 7+ days in current status
  completionRate: number
  assigneeWorkload: { name: string; count: number; done: number }[]
  myItems: number
  priorityCounts: Record<Priority, number>
}

function isThisWeek(dateStr: string): boolean {
  const d = new Date(dateStr)
  const now = new Date()
  const weekFromNow = new Date(now)
  weekFromNow.setDate(weekFromNow.getDate() + 7)
  return d >= now && d <= weekFromNow
}

function daysSince(dateStr: string): number {
  const d = new Date(dateStr)
  const now = new Date()
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
}

export function useDashboardStats(): DashboardStats {
  const version = useWorkItemIndex((s) => s._v)
  const currentUser = useUserStore((s) => s.currentUser)

  return useMemo(() => {
    const items = useWorkItemIndex.getState().items
    const total = items.size

    const byStatus: Record<WorkStatus, number> = {
      TODO: 0,
      IN_PROGRESS: 0,
      DONE: 0,
      HOLD: 0,
    }

    const priorityCounts: Record<Priority, number> = {
      URGENT: 0,
      HIGH: 0,
      NORMAL: 0,
      LOW: 0,
    }

    let todayDue = 0
    let overdue = 0
    let thisWeekDue = 0
    let vipUnassigned = 0
    let longStay = 0
    let myItems = 0

    const assigneeMap = new Map<string, { count: number; done: number }>()

    for (const item of items.values()) {
      byStatus[item.status]++
      priorityCounts[item.priority]++

      if (item.assignee) {
        const entry = assigneeMap.get(item.assignee) ?? { count: 0, done: 0 }
        entry.count++
        if (item.status === 'DONE') entry.done++
        assigneeMap.set(item.assignee, entry)
      }

      if (item.assignee === currentUser.name) {
        myItems++
      }

      const isActive = item.status !== 'DONE' && item.status !== 'HOLD'

      if (item.dueDate && isActive) {
        if (isOverdue(item.dueDate)) overdue++
        else if (isToday(item.dueDate)) todayDue++
        else if (isThisWeek(item.dueDate)) thisWeekDue++
      }

      if (item.tier === 'VIP' && !item.assignee && isActive) {
        vipUnassigned++
      }

      if (item.statusChangedAt && isActive && daysSince(item.statusChangedAt) >= 7) {
        longStay++
      }
    }

    const completionRate = total > 0 ? (byStatus.DONE / total) * 100 : 0

    const assigneeWorkload = Array.from(assigneeMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count)

    return {
      total,
      byStatus,
      todayDue,
      overdue,
      thisWeekDue,
      vipUnassigned,
      longStay,
      completionRate,
      assigneeWorkload,
      myItems,
      priorityCounts,
    }
  }, [version, currentUser.name])
}
