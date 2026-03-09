import { cn } from '@/shared/lib/cn'
import type { WorkStatus } from '@/shared/types/api'

const statusConfig: Record<
  WorkStatus,
  { icon: string; label: string; className: string }
> = {
  TODO: {
    icon: '\u25CB', // ○
    label: '\uD560\uC77C',
    className: 'bg-[var(--color-status-todo-bg)] text-[var(--color-status-todo)]',
  },
  IN_PROGRESS: {
    icon: '\u25D0', // ◐
    label: '\uC9C4\uD589',
    className:
      'bg-[var(--color-status-progress-bg)] text-[var(--color-status-progress)]',
  },
  DONE: {
    icon: '\u25CF', // ●
    label: '\uC644\uB8CC',
    className: 'bg-[var(--color-status-done-bg)] text-[var(--color-status-done)]',
  },
  HOLD: {
    icon: '\u23F8', // ⏸
    label: '\uBCF4\uB958',
    className: 'bg-[var(--color-status-hold-bg)] text-[var(--color-status-hold)]',
  },
}

interface StatusBadgeProps {
  status: WorkStatus
  compact?: boolean
  className?: string
}

export function StatusBadge({ status, compact, className }: StatusBadgeProps) {
  const config = statusConfig[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-medium',
        compact ? 'px-2 py-0.5 text-[12px]' : 'px-2.5 py-0.5 text-[13px]',
        config.className,
        className,
      )}
    >
      <span aria-hidden="true">{config.icon}</span>
      {!compact && <span>{config.label}</span>}
    </span>
  )
}

export { statusConfig }
