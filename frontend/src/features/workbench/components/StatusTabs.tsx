import { cn } from '@/shared/lib/cn'
import { useUIStore } from '@/stores/ui-store'
import { useDashboardStats } from '../hooks/useDashboardStats'
import type { WorkStatus } from '@/shared/types/api'

interface TabDef {
  key: WorkStatus | 'ALL'
  icon: string
  label: string
}

const tabs: TabDef[] = [
  { key: 'ALL', icon: '', label: '전체' },
  { key: 'TODO', icon: '\u25CB', label: '할일' },
  { key: 'IN_PROGRESS', icon: '\u25D0', label: '진행' },
  { key: 'DONE', icon: '\u25CF', label: '완료' },
  { key: 'HOLD', icon: '\u23F8', label: '보류' },
]

export function StatusTabs() {
  const stats = useDashboardStats()
  const statuses = useUIStore((s) => s.filters.statuses)
  const setFilters = useUIStore((s) => s.setFilters)

  const activeKey: WorkStatus | 'ALL' =
    statuses.length === 1 ? statuses[0]! : 'ALL'

  function handleClick(key: WorkStatus | 'ALL') {
    if (key === 'ALL') {
      setFilters({ statuses: [] })
    } else {
      setFilters({ statuses: [key] })
    }
  }

  function getCount(key: WorkStatus | 'ALL'): number {
    if (key === 'ALL') return stats.total
    return stats.byStatus[key]
  }

  return (
    <div className="flex items-center border-b border-[var(--color-border)]">
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key
        const count = getCount(tab.key)

        return (
          <button
            key={tab.key}
            onClick={() => handleClick(tab.key)}
            className={cn(
              'relative flex items-center gap-1 px-3 py-2 text-xs font-medium transition-colors',
              isActive
                ? 'text-[var(--color-text-primary)]'
                : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]',
            )}
          >
            {tab.icon && (
              <span aria-hidden="true" className="text-xs">
                {tab.icon}
              </span>
            )}
            <span>{tab.label}</span>
            <span
              className={cn(
                'tabular-nums text-xs',
                isActive ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-tertiary)]',
              )}
            >
              {count}
            </span>
            {isActive && (
              <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[var(--color-brand-accent)]" />
            )}
          </button>
        )
      })}
    </div>
  )
}
