import { create } from 'zustand'

export interface Notification {
  id: string
  type: 'overdue' | 'due-soon' | 'vip-unassigned' | 'change'
  message: string
  workItemId?: number
  createdAt: string
}

export interface NotificationSettings {
  browserEnabled: boolean
  soundEnabled: boolean
  enabledTypes: Record<Notification['type'], boolean>
}

interface NotificationState {
  notifications: Notification[]
  readIds: Set<string>
  unreadCount: number
  settings: NotificationSettings

  setNotifications: (notifications: Notification[]) => void
  markAsRead: (id: string) => void
  markAllRead: () => void
  dismiss: (id: string) => void
  clearAll: () => void
  updateSettings: (partial: Partial<NotificationSettings>) => void
  setTypeEnabled: (type: Notification['type'], enabled: boolean) => void
}

function loadReadIds(): Set<string> {
  try {
    const raw = localStorage.getItem('tw-notification-read')
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
  } catch {
    return new Set()
  }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem('tw-notification-read', JSON.stringify([...ids]))
}

function loadSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem('tw-notification-settings')
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return {
    browserEnabled: false,
    soundEnabled: false,
    enabledTypes: { overdue: true, 'due-soon': true, 'vip-unassigned': true, change: true },
  }
}

function saveSettings(settings: NotificationSettings) {
  localStorage.setItem('tw-notification-settings', JSON.stringify(settings))
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  readIds: loadReadIds(),
  unreadCount: 0,
  settings: loadSettings(),

  setNotifications: (notifications) => {
    const readIds = get().readIds
    set({
      notifications,
      unreadCount: notifications.filter((n) => !readIds.has(n.id)).length,
    })
  },

  markAsRead: (id) => {
    set((state) => {
      const readIds = new Set(state.readIds)
      readIds.add(id)
      saveReadIds(readIds)
      return {
        readIds,
        unreadCount: state.notifications.filter((n) => !readIds.has(n.id)).length,
      }
    })
  },

  markAllRead: () => {
    set((state) => {
      const readIds = new Set(state.notifications.map((n) => n.id))
      saveReadIds(readIds)
      return { notifications: [], readIds, unreadCount: 0 }
    })
  },

  dismiss: (id) => {
    set((state) => {
      const notifications = state.notifications.filter((n) => n.id !== id)
      const readIds = state.readIds
      return {
        notifications,
        unreadCount: notifications.filter((n) => !readIds.has(n.id)).length,
      }
    })
  },

  clearAll: () => {
    set({ notifications: [], unreadCount: 0 })
  },

  updateSettings: (partial) => {
    set((state) => {
      const settings = { ...state.settings, ...partial }
      saveSettings(settings)
      return { settings }
    })
  },

  setTypeEnabled: (type, enabled) => {
    set((state) => {
      const settings = {
        ...state.settings,
        enabledTypes: { ...state.settings.enabledTypes, [type]: enabled },
      }
      saveSettings(settings)
      return { settings }
    })
  },
}))
