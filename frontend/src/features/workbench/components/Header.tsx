import { useUserStore } from '@/stores/user-store'
import { useUIStore } from '@/stores/ui-store'
import { cn } from '@/shared/lib/cn'
import { useState, useRef, useEffect } from 'react'
import { NotificationCenter } from './NotificationCenter'
import { useNotifications } from '../hooks/useNotifications'

export function Header() {
  const { users, currentUser, setCurrentUser } = useUserStore()
  const toggleCreateDialog = useUIStore((s) => s.toggleCreateDialog)
  const toggleBulkImport = useUIStore((s) => s.toggleBulkImport)
  const [isUserMenuOpen, setUserMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useNotifications()

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="h-14 border-b border-[var(--color-border)] bg-[var(--color-brand)] flex items-center justify-between px-5">
      {/* Left: Logo + Primary actions */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-[var(--color-brand-accent)] flex items-center justify-center">
            <span className="text-sm font-bold text-white">T</span>
          </div>
          <h1 className="text-base font-semibold tracking-tight text-white">
            Tax Workbench
          </h1>
        </div>

        {/* Primary: New work item */}
        <button onClick={toggleCreateDialog} aria-label="새 업무 추가 (Alt+N)" className="flex items-center gap-1.5 rounded-md bg-[var(--color-brand-accent)] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[var(--color-brand-accent-hover)] transition-colors shadow-sm">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 2V10M2 6H10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>새 업무</span>
          <kbd className="hidden sm:inline ml-1 rounded border border-white/30 px-1 py-0.5 text-[11px] font-mono text-white/70">Alt+N</kbd>
        </button>
      </div>

      {/* Right: Tools */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <button
          className="hidden sm:flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/15 transition-colors"
          aria-label="검색 (Ctrl+K)"
          onClick={() => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="5" cy="5" r="3.5" stroke="currentColor" strokeWidth="1.2" />
            <path d="M8 8L10.5 10.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          <span>검색</span>
          <kbd className="ml-1 rounded border border-white/20 px-1 py-0.5 text-[11px] font-mono">Ctrl+K</kbd>
        </button>

        {/* Change history */}
        <button
          onClick={() => useUIStore.getState().setRecentChangesOpen(true)}
          aria-label="변경 이력 (Alt+H)"
          className="hidden sm:flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/15 transition-colors"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.2" />
            <path d="M6 3.5V6L7.5 7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>변경 이력</span>
          <kbd className="ml-1 rounded border border-white/20 px-1 py-0.5 text-[11px] font-mono">Alt+H</kbd>
        </button>

        {/* Export */}
        <button
          onClick={() => useUIStore.getState().toggleExportDialog()}
          className="hidden sm:flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/15 transition-colors"
          aria-label="CSV 내보내기 (Alt+E)"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 8v2h8V8M6 8V2M3 5l3-3 3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>내보내기</span>
        </button>

        {/* Bulk import */}
        <button onClick={toggleBulkImport} aria-label="대량 등록" className="hidden sm:flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/15 transition-colors">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 8v2h8V8M6 2v6M3 5l3 3 3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>대량 등록</span>
        </button>

        {/* Client management */}
        <button
          onClick={() => useUIStore.getState().toggleClientDialog()}
          aria-label="고객 등록"
          className="hidden sm:flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white/70 hover:bg-white/15 transition-colors"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M8 10c0-1.657-1.343-3-3-3S2 8.343 2 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="5" cy="4" r="2" stroke="currentColor" strokeWidth="1.2" />
            <path d="M9 5v3M7.5 6.5h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          <span>고객</span>
        </button>

        {/* Notifications */}
        <NotificationCenter />

        {/* User selector */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setUserMenuOpen(!isUserMenuOpen)}
            aria-label="사용자 메뉴"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-white/90 hover:bg-white/10 transition-colors"
          >
            <div className="w-6 h-6 rounded-full bg-[var(--color-brand-accent)] flex items-center justify-center text-[13px] font-bold text-white">
              {currentUser.name[0]}
            </div>
            <span className="hidden sm:inline text-sm">{currentUser.name}</span>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className={cn('transition-transform', isUserMenuOpen && 'rotate-180')}>
              <path d="M2 4L5 7L8 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg z-50 py-1">
              <div className="px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-text-tertiary)]">
                사용자 전환
              </div>
              {users.map((user) => (
                <button
                  key={user.id}
                  onClick={() => {
                    setCurrentUser(user)
                    setUserMenuOpen(false)
                  }}
                  className={cn(
                    'flex items-center gap-2 w-full px-3 py-1.5 text-xs transition-colors',
                    user.id === currentUser.id
                      ? 'bg-[var(--color-selection-bg)] text-[var(--color-brand-accent)]'
                      : 'text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)]',
                  )}
                >
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold',
                      user.id === currentUser.id
                        ? 'bg-[var(--color-brand-accent)] text-white'
                        : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)]',
                    )}
                  >
                    {user.name[0]}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="font-medium">{user.name}</span>
                    <span className="text-xs text-[var(--color-text-tertiary)]">
                      {user.role}
                    </span>
                  </div>
                  {user.id === currentUser.id && (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" className="ml-auto">
                      <path d="M10 3L4.5 8.5L2 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
