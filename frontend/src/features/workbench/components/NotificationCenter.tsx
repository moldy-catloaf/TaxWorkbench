import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { useNotificationStore, type Notification } from '@/stores/notification-store'
import { useUIStore } from '@/stores/ui-store'
import { cn } from '@/shared/lib/cn'
import { NotificationSettings } from './NotificationSettings'

const typeConfig: Record<Notification['type'], { icon: string; color: string }> = {
  overdue: { icon: '!', color: 'text-[var(--color-urgent-overdue)] bg-[var(--color-urgent-overdue-bg)]' },
  'due-soon': { icon: '\u23F0', color: 'text-[var(--color-urgent-today)] bg-[var(--color-urgent-today-bg)]' },
  'vip-unassigned': { icon: '\u2605', color: 'text-[var(--color-tier-vip)] bg-[var(--color-tier-vip-bg)]' },
  change: { icon: '\u21BB', color: 'text-[var(--color-info)] bg-[var(--color-info-bg)]' },
}

export function NotificationCenter() {
  const { notifications, readIds, unreadCount, markAsRead, markAllRead, dismiss, clearAll } = useNotificationStore()
  const setSelectedWorkItemId = useUIStore((s) => s.setSelectedWorkItemId)
  const setDrawerOpen = useUIStore((s) => s.setDrawerOpen)
  const [showSettings, setShowSettings] = useState(false)

  const handleItemClick = (n: Notification) => {
    markAsRead(n.id)
    if (n.workItemId) {
      setSelectedWorkItemId(n.workItemId)
      setDrawerOpen(true)
    }
  }

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          className="relative flex items-center justify-center w-9 h-9 rounded-md text-white/70 hover:bg-white/10 transition-colors"
          aria-label={`알림 ${unreadCount}건`}
        >
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
            <path d="M8 1.5C5.5 1.5 3.5 3.5 3.5 6V9.5L2 11.5H14L12.5 9.5V6C12.5 3.5 10.5 1.5 8 1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M6 12.5C6 13.6 6.9 14.5 8 14.5C9.1 14.5 10 13.6 10 12.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[var(--color-urgent-overdue)] text-white text-xs font-bold px-1 animate-count-up">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[340px] max-h-[440px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface-raised)]">
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-[var(--color-text-secondary)]">
                <path d="M8 1.5C5.5 1.5 3.5 3.5 3.5 6V9.5L2 11.5H14L12.5 9.5V6C12.5 3.5 10.5 1.5 8 1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M6 12.5C6 13.6 6.9 14.5 8 14.5C9.1 14.5 10 13.6 10 12.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <span className="text-sm font-semibold text-[var(--color-text-primary)]">알림</span>
              {unreadCount > 0 && (
                <span className="text-xs tabular-nums text-[var(--color-brand-accent)] font-medium">{unreadCount}건</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-[var(--color-text-link)] hover:underline font-medium"
                >
                  모두 읽음
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  onClick={clearAll}
                  className="text-xs text-[var(--color-text-tertiary)] hover:text-[var(--color-urgent-overdue)]"
                >
                  비우기
                </button>
              )}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={cn(
                  'p-1.5 rounded-md hover:bg-[var(--color-surface-sunken)] transition-colors',
                  showSettings ? 'text-[var(--color-brand-accent)] bg-[var(--color-surface-sunken)]' : 'text-[var(--color-text-tertiary)]',
                )}
                title="알림 설정"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                  <path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16.2 12.5a1.4 1.4 0 00.3 1.5l.05.05a1.7 1.7 0 01-1.2 2.9 1.7 1.7 0 01-1.2-.5l-.05-.05a1.4 1.4 0 00-1.5-.3 1.4 1.4 0 00-.85 1.28v.15a1.7 1.7 0 01-3.4 0v-.08A1.4 1.4 0 007.5 16.2a1.4 1.4 0 00-1.5.3l-.05.05a1.7 1.7 0 01-2.4-2.4l.05-.05a1.4 1.4 0 00.3-1.5A1.4 1.4 0 002.62 11.75h-.15a1.7 1.7 0 010-3.4h.08A1.4 1.4 0 003.8 7.5a1.4 1.4 0 00-.3-1.5l-.05-.05a1.7 1.7 0 012.4-2.4l.05.05a1.4 1.4 0 001.5.3h.07a1.4 1.4 0 00.85-1.28v-.15a1.7 1.7 0 013.4 0v.08a1.4 1.4 0 00.85 1.28 1.4 1.4 0 001.5-.3l.05-.05a1.7 1.7 0 012.4 2.4l-.05.05a1.4 1.4 0 00-.3 1.5v.07a1.4 1.4 0 001.28.85h.15a1.7 1.7 0 010 3.4h-.08a1.4 1.4 0 00-1.28.85z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>

          {showSettings ? (
            <NotificationSettings />
          ) : (
            <div className="overflow-y-auto max-h-[360px]">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-[var(--color-text-tertiary)] opacity-30">
                    <path d="M16 4C11 4 7 8 7 13V19L4 23H28L25 19V13C25 8 21 4 16 4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <path d="M12 25C12 27.2 13.8 29 16 29C18.2 29 20 27.2 20 25" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <span className="text-sm text-[var(--color-text-tertiary)]">알림이 없습니다</span>
                </div>
              ) : (
                notifications.map((n) => {
                  const config = typeConfig[n.type]
                  const isRead = readIds.has(n.id)

                  return (
                    <button
                      key={n.id}
                      onClick={() => handleItemClick(n)}
                      className={cn(
                        'group flex items-start gap-3 w-full px-4 py-3 text-left transition-colors hover:bg-[var(--color-row-hover)] border-b border-[var(--color-border)]',
                        !isRead && 'bg-[var(--color-selection-bg)]',
                      )}
                    >
                      <span className={cn('flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs mt-0.5', config.color)}>
                        {config.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm leading-snug', isRead ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-primary)] font-medium')}>
                          {n.message}
                        </p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); dismiss(n.id) }}
                        className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-md hover:bg-[var(--color-border)] text-[var(--color-text-tertiary)] hover:text-[var(--color-urgent-overdue)] text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                        title="삭제"
                      >
                        ✕
                      </button>
                      {!isRead && (
                        <span className="flex-shrink-0 w-2 h-2 rounded-full bg-[var(--color-brand-accent)] mt-2" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
