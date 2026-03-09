import { cn } from '@/shared/lib/cn'
import { useUIStore } from '@/stores/ui-store'
import { useDashboardStats } from '../hooks/useDashboardStats'

type QuickFilterKey = 'mine' | 'today' | 'overdue' | 'vip' | 'thisWeek' | 'longStay' | 'vipUnassigned'

const quickFilterDefs: { key: QuickFilterKey; label: string; danger?: boolean }[] = [
  { key: 'mine', label: '내 업무' },
  { key: 'today', label: '오늘 마감' },
  { key: 'overdue', label: '초과' },
  { key: 'vip', label: 'VIP' },
  { key: 'thisWeek', label: '이번주 마감' },
  { key: 'longStay', label: '7일+ 체류', danger: true },
  { key: 'vipUnassigned', label: 'VIP 미배정', danger: true },
]

const currentYear = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 11 }, (_, i) => currentYear - i)

export function QuickFilters() {
  const activeFilter = useUIStore((s) => s.filters.quickFilter)
  const activeTaxYear = useUIStore((s) => s.filters.taxYear)
  const setFilters = useUIStore((s) => s.setFilters)
  const stats = useDashboardStats()

  const counts: Record<QuickFilterKey, number> = {
    mine: stats.myItems,
    today: stats.todayDue,
    overdue: stats.overdue,
    vip: 0,
    thisWeek: stats.thisWeekDue,
    longStay: stats.longStay,
    vipUnassigned: stats.vipUnassigned,
  }

  return (
    <div className="flex items-center gap-2 flex-wrap" data-quick-filters>
      {quickFilterDefs.map(({ key, label, danger }) => {
        const isActive = activeFilter === key
        const count = counts[key]

        return (
          <button
            key={key}
            onClick={() => setFilters({ quickFilter: isActive ? null : key })}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-all chip-hover',
              isActive
                ? 'bg-[var(--color-brand-accent)] text-white shadow-sm'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)] hover:text-[var(--color-text-primary)]',
            )}
          >
            {label}
            {count > 0 && (
              <span
                className={cn(
                  'tabular-nums text-[13px] rounded-full px-1.5 py-0.5 min-w-[20px] text-center',
                  isActive
                    ? 'bg-white/20'
                    : danger
                      ? 'bg-[var(--color-error-bg)] text-[var(--color-error)]'
                      : 'bg-[var(--color-surface)] text-[var(--color-text-tertiary)]',
                )}
              >
                {count}
              </span>
            )}
          </button>
        )
      })}

      {/* Divider */}
      <div className="h-5 w-px bg-[var(--color-border)] mx-1" />

      {/* Tax year selector */}
      <select
        value={activeTaxYear ?? ''}
        onChange={(e) => setFilters({ taxYear: e.target.value ? Number(e.target.value) : null })}
        className={cn(
          'rounded-md px-2.5 py-1.5 text-sm font-medium transition-all border outline-none cursor-pointer',
          activeTaxYear
            ? 'bg-[var(--color-brand-accent)] text-white border-transparent'
            : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:bg-[var(--color-border)]',
        )}
        aria-label="과세연도 필터"
      >
        <option value="">전체 연도</option>
        {YEAR_OPTIONS.map((year) => (
          <option key={year} value={year}>{year}년</option>
        ))}
      </select>

    </div>
  )
}
