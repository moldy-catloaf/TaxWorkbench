import { useUIStore } from '@/stores/ui-store'
import { cn } from '@/shared/lib/cn'
import type { WorkStatus, ClientTier } from '@/shared/types/api'

const statusLabels: Record<WorkStatus, string> = {
  TODO: '할일',
  IN_PROGRESS: '진행중',
  DONE: '완료',
  HOLD: '보류',
}

const tierLabels: Record<ClientTier, string> = {
  BASIC: 'Basic',
  PREMIUM: 'Premium',
  VIP: 'VIP',
}

export function FilterChips() {
  const filters = useUIStore((s) => s.filters)
  const setFilters = useUIStore((s) => s.setFilters)

  const chips: { key: string; label: string; onRemove: () => void }[] = []

  for (const status of filters.statuses) {
    chips.push({
      key: `status-${status}`,
      label: `상태: ${statusLabels[status]}`,
      onRemove: () =>
        setFilters({ statuses: filters.statuses.filter((s) => s !== status) }),
    })
  }

  if (filters.assignee) {
    chips.push({
      key: 'assignee',
      label: `담당자: ${filters.assignee}`,
      onRemove: () => setFilters({ assignee: null }),
    })
  }

  if (filters.tier) {
    chips.push({
      key: 'tier',
      label: `등급: ${tierLabels[filters.tier]}`,
      onRemove: () => setFilters({ tier: null }),
    })
  }

  if (filters.taxYear) {
    chips.push({
      key: 'taxYear',
      label: `과세연도: ${filters.taxYear}년`,
      onRemove: () => setFilters({ taxYear: null }),
    })
  }

  if (filters.clientFocus) {
    chips.push({
      key: 'client',
      label: `업체: ${filters.clientFocus}`,
      onRemove: () => setFilters({ clientFocus: null }),
    })
  }

  if (chips.length === 0) return null

  return (
    <div className="flex items-center gap-1.5 px-4 py-1.5 border-b border-[var(--color-border)]">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className={cn(
            'inline-flex items-center gap-1 rounded-md bg-[var(--color-selection-bg)] px-2 py-0.5 text-[13px] font-medium text-[var(--color-brand-accent)]',
          )}
        >
          {chip.label}
          <button
            onClick={chip.onRemove}
            className="ml-0.5 rounded hover:bg-[var(--color-brand-accent)] hover:text-white p-0.5 transition-colors"
            aria-label={`${chip.label} 필터 제거`}
          >
            <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
              <path d="M1 1L7 7M7 1L1 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </button>
        </span>
      ))}
      <button
        onClick={() => useUIStore.getState().resetFilters()}
        className="text-xs text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] ml-1"
      >
        모두 초기화
      </button>
    </div>
  )
}
