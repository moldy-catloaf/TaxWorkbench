import { useDashboardStats } from '../hooks/useDashboardStats'
import { cn } from '@/shared/lib/cn'
import { useUIStore } from '@/stores/ui-store'

const STATUS_COLORS: Record<string, string> = {
  TODO: 'var(--color-status-todo)',
  IN_PROGRESS: 'var(--color-status-progress)',
  DONE: 'var(--color-status-done)',
  HOLD: 'var(--color-status-hold)',
}
const STATUS_LABELS: Record<string, string> = {
  TODO: '할일', IN_PROGRESS: '진행', DONE: '완료', HOLD: '보류',
}

function CircularProgress({ value, size = 72, strokeWidth = 6 }: { value: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference

  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius}
        stroke="var(--color-surface-sunken)" strokeWidth={strokeWidth} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={radius}
        stroke="var(--color-status-done)" strokeWidth={strokeWidth} fill="none"
        strokeDasharray={circumference} strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-700 ease-out" />
    </svg>
  )
}

export function DashboardSummary() {
  const stats = useDashboardStats()
  const isDashboardCollapsed = useUIStore((s) => s.isDashboardCollapsed)
  const setDashboardCollapsed = useUIStore((s) => s.setDashboardCollapsed)

  if (isDashboardCollapsed) {
    return (
      <button
        onClick={() => setDashboardCollapsed(false)}
        className="flex items-center gap-2 px-5 py-2 text-xs text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] transition-colors border-b border-[var(--color-border)]"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="rotate-180">
          <path d="M2 8L6 4L10 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>
          {stats.byStatus.DONE}/{stats.total} 완료
          {stats.overdue > 0 && <span className="ml-2 text-[var(--color-urgent-overdue)]">{stats.overdue}건 초과</span>}
          {stats.todayDue > 0 && <span className="ml-2 text-[var(--color-urgent-today)]">{stats.todayDue}건 오늘 마감</span>}
        </span>
      </button>
    )
  }

  const maxWorkload = Math.max(...stats.assigneeWorkload.map((a) => a.count), 1)
  const statusTotal = stats.total || 1

  return (
    <div className="border-b border-[var(--color-border)] bg-gradient-to-b from-[var(--color-surface-raised)] to-[var(--color-surface)]">
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-3 pb-1.5">
        <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-text-tertiary)]">
          Dashboard
        </h2>
        <button
          onClick={() => setDashboardCollapsed(true)}
          className="p-1.5 rounded-md hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)] transition-colors"
          aria-label="대시보드 접기"
        >
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
            <path d="M2 8L6 4L10 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-12 gap-4 px-5 pb-4">
        {/* Left: Completion ring + status breakdown (span 5) */}
        <div className="col-span-5 flex gap-4">
          {/* Ring card */}
          <div className="rounded-xl border border-[var(--color-border)] px-4 py-3 bg-[var(--color-surface-raised)] card-hover flex items-center gap-4 flex-1 shadow-sm">
            <div className="relative">
              <CircularProgress value={stats.completionRate} size={72} strokeWidth={6} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold tabular-nums text-[var(--color-text-primary)] leading-none">
                  {stats.completionRate.toFixed(0)}
                </span>
                <span className="text-[11px] text-[var(--color-text-tertiary)]">%</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-xs font-semibold text-[var(--color-text-primary)]">진행률</span>
                <span className="text-[13px] text-[var(--color-text-tertiary)] tabular-nums">{stats.byStatus.DONE}/{stats.total}</span>
              </div>
              {/* Status distribution horizontal bar */}
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--color-surface-sunken)]">
                {(['TODO', 'IN_PROGRESS', 'DONE', 'HOLD'] as const).map((s) => {
                  const pct = (stats.byStatus[s] / statusTotal) * 100
                  if (pct === 0) return null
                  return (
                    <div key={s} style={{ width: `${pct}%`, backgroundColor: STATUS_COLORS[s] }}
                      className="transition-all duration-500" title={`${STATUS_LABELS[s]}: ${stats.byStatus[s]}건`} />
                  )
                })}
              </div>
              {/* Legend */}
              <div className="flex gap-3 mt-2 flex-wrap">
                {(['TODO', 'IN_PROGRESS', 'DONE', 'HOLD'] as const).map((s) => (
                  <div key={s} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: STATUS_COLORS[s] }} />
                    <span className="text-[13px] text-[var(--color-text-tertiary)]">{STATUS_LABELS[s]}</span>
                    <span className="text-[13px] tabular-nums font-medium text-[var(--color-text-secondary)]">{stats.byStatus[s]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center: Urgency cards (span 4) */}
        <div className="col-span-4 grid grid-rows-2 gap-3">
          {/* Today due */}
          <div
            className={cn(
              'rounded-xl border px-4 py-3 cursor-pointer card-hover transition-all flex items-center gap-3 shadow-sm',
              stats.todayDue > 0
                ? 'border-[var(--color-urgent-today)] bg-[var(--color-urgent-today-bg)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]',
            )}
            onClick={() => useUIStore.getState().setFilters({ quickFilter: 'today' })}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); useUIStore.getState().setFilters({ quickFilter: 'today' }) } }}
            role="button" tabIndex={0}
          >
            <div className={cn(
              'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
              stats.todayDue > 0 ? 'bg-[var(--color-urgent-today)]/15' : 'bg-[var(--color-surface-sunken)]',
            )}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={stats.todayDue > 0 ? 'text-[var(--color-urgent-today)]' : 'text-[var(--color-text-tertiary)]'}>
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="text-[13px] font-medium uppercase tracking-wider text-[var(--color-text-tertiary)]">오늘 마감</div>
              <div className="flex items-baseline gap-1">
                <span className={cn('text-xl font-bold tabular-nums', stats.todayDue > 0 ? 'text-[var(--color-urgent-today)]' : 'text-[var(--color-text-primary)]')}>
                  {stats.todayDue}
                </span>
                <span className="text-xs text-[var(--color-text-tertiary)]">건</span>
              </div>
            </div>
          </div>

          {/* Overdue */}
          <div
            className={cn(
              'rounded-xl border px-4 py-3 cursor-pointer card-hover transition-all flex items-center gap-3 shadow-sm',
              stats.overdue > 0
                ? 'border-[var(--color-urgent-overdue)] bg-[var(--color-urgent-overdue-bg)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]',
            )}
            onClick={() => useUIStore.getState().setFilters({ quickFilter: 'overdue' })}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); useUIStore.getState().setFilters({ quickFilter: 'overdue' }) } }}
            role="button" tabIndex={0}
          >
            <div className={cn(
              'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
              stats.overdue > 0 ? 'bg-[var(--color-urgent-overdue)]/15' : 'bg-[var(--color-surface-sunken)]',
            )}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className={stats.overdue > 0 ? 'text-[var(--color-urgent-overdue)]' : 'text-[var(--color-text-tertiary)]'}>
                <path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <div className="text-[13px] font-medium uppercase tracking-wider text-[var(--color-text-tertiary)]">마감 초과</div>
              <div className="flex items-baseline gap-1">
                <span className={cn('text-xl font-bold tabular-nums', stats.overdue > 0 ? 'text-[var(--color-urgent-overdue)]' : 'text-[var(--color-text-primary)]')}>
                  {stats.overdue}
                </span>
                <span className="text-xs text-[var(--color-text-tertiary)]">건</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Workload (span 3) */}
        <div className="col-span-3 rounded-xl border border-[var(--color-border)] px-4 py-3 bg-[var(--color-surface-raised)] card-hover shadow-sm flex flex-col">
          <div className="text-xs font-semibold text-[var(--color-text-primary)] mb-2.5">담당자 워크로드</div>
          <div className="space-y-2 flex-1">
            {stats.assigneeWorkload.slice(0, 4).map((a) => (
              <div key={a.name} className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[var(--color-brand-accent)]/10 flex items-center justify-center shrink-0">
                  <span className="text-[11px] font-bold text-[var(--color-brand-accent)]">{a.name[0]}</span>
                </div>
                <span className="text-[13px] w-12 truncate text-[var(--color-text-secondary)]">{a.name}</span>
                <div className="flex-1 h-1.5 rounded-full bg-[var(--color-surface-sunken)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--color-brand-accent)] transition-all duration-300"
                    style={{ width: `${(a.count / maxWorkload) * 100}%` }}
                  />
                </div>
                <span className="text-xs tabular-nums text-[var(--color-text-tertiary)] w-4 text-right">{a.count}</span>
              </div>
            ))}
            {stats.assigneeWorkload.length === 0 && (
              <div className="text-[13px] text-[var(--color-text-tertiary)] italic text-center py-2">
                데이터 없음
              </div>
            )}
          </div>
          {/* Summary counts */}
          <div className="mt-2.5 pt-2.5 border-t border-[var(--color-border)] flex justify-between">
            <div className="text-center">
              <div className="text-base font-bold tabular-nums text-[var(--color-text-primary)]">{stats.total}</div>
              <div className="text-[11px] text-[var(--color-text-tertiary)]">전체</div>
            </div>
            <div className="text-center">
              <div className="text-base font-bold tabular-nums text-[var(--color-tier-vip)]">{stats.vipUnassigned}</div>
              <div className="text-[11px] text-[var(--color-text-tertiary)]">VIP 미배정</div>
            </div>
            <div className="text-center">
              <div className="text-base font-bold tabular-nums text-[var(--color-warning)]">{stats.longStay}</div>
              <div className="text-[11px] text-[var(--color-text-tertiary)]">장기 체류</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
