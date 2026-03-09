import { useEffect, useRef } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useNotificationStore, type Notification as AppNotification } from '@/stores/notification-store'
import type { WorkItemSummary } from '@/shared/types/api'

function computeNotifications(items: Map<number, WorkItemSummary>): AppNotification[] {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const nowTime = now.getTime()
  const notifications: AppNotification[] = []
  const nowIso = now.toISOString()

  for (const item of items.values()) {
    if (item.status === 'DONE') continue

    // Overdue
    if (item.dueDate) {
      const dueTime = new Date(item.dueDate).getTime()
      const diffDays = Math.ceil((dueTime - nowTime) / (1000 * 60 * 60 * 24))

      if (diffDays < 0) {
        notifications.push({
          id: `overdue-${item.id}`,
          type: 'overdue',
          message: `${item.clientName} - 마감 ${Math.abs(diffDays)}일 초과`,
          workItemId: item.id,
          createdAt: nowIso,
        })
      } else if (diffDays <= 3) {
        notifications.push({
          id: `due-soon-${item.id}`,
          type: 'due-soon',
          message: `${item.clientName} - D-${diffDays} 마감 임박`,
          workItemId: item.id,
          createdAt: nowIso,
        })
      }
    }

    // VIP unassigned
    if (item.tier === 'VIP' && !item.assignee) {
      notifications.push({
        id: `vip-unassigned-${item.id}`,
        type: 'vip-unassigned',
        message: `VIP ${item.clientName} - 담당자 미배정`,
        workItemId: item.id,
        createdAt: nowIso,
      })
    }
  }

  // Sort: overdue first, then due-soon, then vip
  const typeOrder: Record<string, number> = { overdue: 0, 'due-soon': 1, 'vip-unassigned': 2, change: 3 }
  notifications.sort((a, b) => (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9))

  return notifications
}

function sendBrowserNotification(notification: AppNotification) {
  if (!('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const settings = useNotificationStore.getState().settings
  if (!settings.browserEnabled) return
  if (!settings.enabledTypes[notification.type]) return

  new Notification('Tax Workbench', {
    body: notification.message,
    tag: notification.id,
  })
}

/**
 * Computes notifications from work items.
 *
 * Reactivity: This hook subscribes to `items` from the store, so it automatically
 * re-computes when delta sync updates the store. No separate polling interval needed.
 */
export function useNotifications() {
  const version = useWorkItemIndex((s) => s._v)
  const isComplete = useWorkItemIndex((s) => s.isComplete)
  const setNotifications = useNotificationStore((s) => s.setNotifications)
  const prevIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!isComplete) return
    const items = useWorkItemIndex.getState().items
    const notifications = computeNotifications(items)
    setNotifications(notifications)

    // Send browser notifications for new items only
    const currentIds = new Set(notifications.map((n) => n.id))
    for (const n of notifications) {
      if (!prevIdsRef.current.has(n.id)) {
        sendBrowserNotification(n)
      }
    }
    prevIdsRef.current = currentIds

    // No polling interval: delta sync updates `items` in the store,
    // which triggers this effect to re-run automatically via _v.
  }, [version, isComplete, setNotifications])
}
