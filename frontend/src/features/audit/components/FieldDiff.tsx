import { cn } from '@/shared/lib/cn'
import { FIELD_LABELS, STATUS_LABELS } from '@/shared/lib/labels'

interface FieldDiffProps {
  fieldName: string
  oldValue: string | null
  newValue: string | null
}

const fieldLabels = FIELD_LABELS

const statusLabels = STATUS_LABELS

function formatValue(fieldName: string, value: string | null): string {
  if (value === null || value === '') return '(없음)'
  if (fieldName === 'status') return statusLabels[value] ?? value
  return value
}

export function FieldDiff({ fieldName, oldValue, newValue }: FieldDiffProps) {
  const label = fieldLabels[fieldName] ?? fieldName

  return (
    <div className="text-[13px] leading-relaxed">
      <span className="text-[var(--color-text-tertiary)]">{label}: </span>
      {oldValue !== null && (
        <span
          className={cn(
            'inline-block rounded px-1 py-0.5',
            'bg-[var(--color-error-bg)] text-[var(--color-error)] line-through',
          )}
        >
          {formatValue(fieldName, oldValue)}
        </span>
      )}
      <span className="mx-1 text-[var(--color-text-tertiary)]">{'\u2192'}</span>
      <span
        className={cn(
          'inline-block rounded px-1 py-0.5',
          'bg-[var(--color-success-bg)] text-[var(--color-success)]',
        )}
      >
        {formatValue(fieldName, newValue)}
      </span>
    </div>
  )
}
