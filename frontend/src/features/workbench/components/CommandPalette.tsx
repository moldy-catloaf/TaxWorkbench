import { useEffect, useState, useMemo } from 'react'
import { Command } from 'cmdk'
import { useUIStore } from '@/stores/ui-store'
import { useItems } from '@/stores/work-item-index'

export function CommandPalette() {
  const [isOpen, setOpen] = useState(false)

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        setOpen((o) => !o)
      }
    }
    // capture: true ensures we intercept before the browser handles Ctrl+K
    document.addEventListener('keydown', handleKey, true)
    return () => document.removeEventListener('keydown', handleKey, true)
  }, [])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
      <div className="relative mx-auto mt-[20vh] w-[520px]">
        <Command
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl overflow-hidden"
          onKeyDown={(e: React.KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false)
          }}
        >
          <Command.Input
            placeholder="검색 또는 이동..."
            className="w-full px-4 py-3 text-sm bg-transparent text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none border-b border-[var(--color-border)]"
            autoFocus
          />
          <Command.List className="max-h-[300px] overflow-y-auto py-2">
            <Command.Empty className="px-4 py-6 text-center text-xs text-[var(--color-text-tertiary)]">
              결과 없음
            </Command.Empty>

            <Command.Group
              heading={
                <span className="px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  작업
                </span>
              }
            >
              <CommandItem
                label="새 업무"
                shortcut="Alt+N"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().toggleCreateDialog()
                }}
              />
              <CommandItem
                label="고객 등록"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().toggleClientDialog()
                }}
              />
              <CommandItem
                label="검색"
                shortcut="Ctrl+F"
                onSelect={() => {
                  setOpen(false)
                  setTimeout(() => {
                    const searchInput = document.querySelector<HTMLInputElement>('[data-search-input]')
                    searchInput?.focus()
                  }, 100)
                }}
              />
              <CommandItem
                label="내보내기 (CSV)"
                shortcut="Alt+E"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().toggleExportDialog()
                }}
              />
              <CommandItem
                label="필터 초기화"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().resetFilters()
                }}
              />
              <CommandItem
                label="다크 모드 전환"
                onSelect={() => {
                  setOpen(false)
                  const current = useUIStore.getState().theme
                  useUIStore.getState().setTheme(current === 'dark' ? 'light' : 'dark')
                }}
              />
            </Command.Group>

            <Command.Group
              heading={
                <span className="px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  빠른 필터
                </span>
              }
            >
              <CommandItem
                label="내 업무만"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().setFilters({ quickFilter: 'mine' })
                }}
              />
              <CommandItem
                label="오늘 마감"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().setFilters({ quickFilter: 'today' })
                }}
              />
              <CommandItem
                label="초과 업무"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().setFilters({ quickFilter: 'overdue' })
                }}
              />
              <CommandItem
                label="VIP 고객"
                onSelect={() => {
                  setOpen(false)
                  useUIStore.getState().setFilters({ quickFilter: 'vip' })
                }}
              />
            </Command.Group>

            <Command.Group
              heading={
                <span className="px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  고객사
                </span>
              }
            >
              <RecentClients onSelect={(name) => {
                setOpen(false)
                useUIStore.getState().setFilters({ clientFocus: name })
              }} />
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  )
}

function CommandItem({
  label,
  shortcut,
  onSelect,
}: {
  label: string
  shortcut?: string
  onSelect: () => void
}) {
  return (
    <Command.Item
      value={label}
      onSelect={onSelect}
      className="flex items-center justify-between px-4 py-2 mx-2 rounded-md text-xs cursor-pointer text-[var(--color-text-primary)] aria-selected:bg-[var(--color-selection-bg)]"
    >
      <span>{label}</span>
      {shortcut && (
        <kbd className="text-xs font-mono text-[var(--color-text-tertiary)] bg-[var(--color-surface-sunken)] px-1.5 py-0.5 rounded border border-[var(--color-border)]">
          {shortcut}
        </kbd>
      )}
    </Command.Item>
  )
}

function RecentClients({ onSelect }: { onSelect: (name: string) => void }) {
  const items = useItems()

  // Get unique client names (top 5 by frequency)
  const topClients = useMemo(() => {
    const clientCounts = new Map<string, number>()
    for (const item of items.values()) {
      clientCounts.set(item.clientName, (clientCounts.get(item.clientName) ?? 0) + 1)
    }
    return Array.from(clientCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
  }, [items])

  return (
    <>
      {topClients.map(([name, count]) => (
        <Command.Item
          key={name}
          value={name}
          onSelect={() => onSelect(name)}
          className="flex items-center justify-between px-4 py-2 mx-2 rounded-md text-xs cursor-pointer text-[var(--color-text-primary)] aria-selected:bg-[var(--color-selection-bg)]"
        >
          <span>{name}</span>
          <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
            {count}건
          </span>
        </Command.Item>
      ))}
    </>
  )
}
