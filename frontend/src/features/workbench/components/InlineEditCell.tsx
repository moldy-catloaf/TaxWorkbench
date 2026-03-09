import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { StatusBadge } from './StatusBadge'
import { CalendarPicker } from './CalendarPicker'
import { cn } from '@/shared/lib/cn'
import { FIELD_LABELS } from '@/shared/lib/labels'
import type { WorkStatus } from '@/shared/types/api'

interface SelectOption {
  value: string
  label: string
}

export type CommitSource = 'enter' | 'tab' | 'blur' | 'click'

interface InlineEditCellProps {
  type: 'text' | 'status' | 'select' | 'date'
  value: string
  rowId: number
  colId: string
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (value: string, source?: CommitSource) => void
  onCancel: () => void
  placeholder?: string
  options?: SelectOption[]
  displayValue?: string
  /** Character that triggered type-to-edit (replaces value with this char) */
  initialKeyStroke?: string | null
  onClearInitialKeyStroke?: () => void
}

const STATUS_OPTIONS: { value: WorkStatus; label: string }[] = [
  { value: 'TODO', label: '할일' },
  { value: 'IN_PROGRESS', label: '진행' },
  { value: 'DONE', label: '완료' },
  { value: 'HOLD', label: '보류' },
]

export function InlineEditCell({
  type,
  value,
  colId,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  placeholder,
  options,
  displayValue,
  initialKeyStroke,
  onClearInitialKeyStroke,
}: InlineEditCellProps) {
  const ariaLabel = `${FIELD_LABELS[colId] ?? colId} 편집`

  if (type === 'status') {
    return (
      <div className="w-full relative">
        <StatusEditor
          value={value as WorkStatus}
          isEditing={isEditing}
          onStartEdit={onStartEdit}
          onCommit={onCommit}
          onCancel={onCancel}
          ariaLabel={ariaLabel}
        />
      </div>
    )
  }

  if (type === 'select' && options) {
    return (
      <div className="w-full relative">
        <SelectEditor
          value={value}
          options={options}
          isEditing={isEditing}
          onStartEdit={onStartEdit}
          onCommit={onCommit}
          onCancel={onCancel}
          displayValue={displayValue}
          placeholder={placeholder}
          ariaLabel={ariaLabel}
        />
      </div>
    )
  }

  if (type === 'date') {
    return (
      <div className="w-full">
        <DateEditor
          value={value}
          isEditing={isEditing}
          onStartEdit={onStartEdit}
          onCommit={onCommit}
          onCancel={onCancel}
          displayValue={displayValue}
          placeholder={placeholder}
          ariaLabel={ariaLabel}
        />
      </div>
    )
  }

  return (
    <div className="w-full">
      <TextEditor
        value={value}
        isEditing={isEditing}
        onStartEdit={onStartEdit}
        onCommit={onCommit}
        onCancel={onCancel}
        placeholder={placeholder}
        initialKeyStroke={initialKeyStroke}
        onClearInitialKeyStroke={onClearInitialKeyStroke}
        ariaLabel={ariaLabel}
      />
    </div>
  )
}

function TextEditor({
  value,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  placeholder,
  initialKeyStroke,
  onClearInitialKeyStroke,
  ariaLabel,
}: {
  value: string
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (value: string, source?: CommitSource) => void
  onCancel: () => void
  placeholder?: string
  initialKeyStroke?: string | null
  onClearInitialKeyStroke?: () => void
  ariaLabel?: string
}) {
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isEditing) {
      if (initialKeyStroke) {
        setDraft(initialKeyStroke)
        onClearInitialKeyStroke?.()
      } else {
        setDraft(value)
      }
      requestAnimationFrame(() => {
        inputRef.current?.focus()
        if (!initialKeyStroke) inputRef.current?.select()
        else {
          // Place cursor at end after initial keystroke
          const len = inputRef.current?.value.length ?? 0
          inputRef.current?.setSelectionRange(len, len)
        }
      })
    }
  }, [isEditing, value, initialKeyStroke, onClearInitialKeyStroke])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        onCommit(draft, 'enter')
      } else if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      } else if (e.key === 'Tab') {
        e.preventDefault()
        onCommit(draft, 'tab')
      }
      e.stopPropagation()
    },
    [draft, onCommit, onCancel],
  )

  if (!isEditing) {
    return (
      <span
        className={cn(
          'text-[13px] truncate cursor-text w-full',
          value ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-tertiary)] italic',
        )}
        onDoubleClick={onStartEdit}
      >
        {value || placeholder || '-'}
      </span>
    )
  }

  return (
    <input
      ref={inputRef}
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => onCommit(draft, 'blur')}
      aria-label={ariaLabel}
      className="w-full h-7 px-1.5 text-[13px] rounded border border-[var(--color-border-focus)] bg-[var(--color-cell-editing)] text-[var(--color-text-primary)] outline-none"
    />
  )
}

function SelectEditor({
  value,
  options,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  displayValue,
  placeholder,
  ariaLabel,
}: {
  value: string
  options: SelectOption[]
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (value: string, source?: CommitSource) => void
  onCancel: () => void
  displayValue?: string
  placeholder?: string
  ariaLabel?: string
}) {
  const selectRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [focusIdx, setFocusIdx] = useState(-1)

  const filtered = useMemo(() => {
    if (!search) return options
    const q = search.toLowerCase()
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
  }, [options, search])

  useEffect(() => {
    if (isEditing) {
      setSearch('')
      setFocusIdx(-1)
      requestAnimationFrame(() => inputRef.current?.focus())
      const handler = (e: MouseEvent) => {
        if (selectRef.current && !selectRef.current.contains(e.target as Node)) {
          onCancel()
        }
      }
      document.addEventListener('mousedown', handler)
      return () => document.removeEventListener('mousedown', handler)
    }
  }, [isEditing, onCancel])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setFocusIdx((i) => Math.min(i + 1, filtered.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setFocusIdx((i) => Math.max(i - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const enterItem = filtered[focusIdx]
        if (focusIdx >= 0 && enterItem) {
          onCommit(enterItem.value, 'enter')
        } else if (filtered.length === 1 && filtered[0]) {
          onCommit(filtered[0].value, 'enter')
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      } else if (e.key === 'Tab') {
        e.preventDefault()
        const tabItem = filtered[focusIdx]
        if (focusIdx >= 0 && tabItem) {
          onCommit(tabItem.value, 'tab')
        } else {
          onCancel()
        }
      }
    },
    [filtered, focusIdx, onCommit, onCancel],
  )

  if (!isEditing) {
    return (
      <span
        className={cn(
          'text-[13px] truncate cursor-pointer w-full',
          value ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-tertiary)] italic',
        )}
        onDoubleClick={onStartEdit}
      >
        {displayValue || value || placeholder || '-'}
      </span>
    )
  }

  return (
    <div ref={selectRef} className="absolute z-20 mt-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg overflow-hidden min-w-[140px]">
      <input
        ref={inputRef}
        type="text"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setFocusIdx(0) }}
        onKeyDown={handleKeyDown}
        placeholder="검색..."
        aria-label={ariaLabel}
        className="w-full px-3 py-2 text-[13px] border-b border-[var(--color-border)] bg-transparent text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-tertiary)]"
      />
      <div className="max-h-[200px] overflow-y-auto py-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-2 text-xs text-[var(--color-text-tertiary)]">결과 없음</div>
        ) : (
          filtered.map((opt, idx) => (
            <button
              key={opt.value}
              onClick={() => onCommit(opt.value, 'click')}
              className={cn(
                'flex items-center w-full px-3 py-2 text-[13px]',
                idx === focusIdx ? 'bg-[var(--color-brand-accent)] text-white' :
                opt.value === value ? 'bg-[var(--color-selection-bg)]' :
                'hover:bg-[var(--color-row-hover)]',
              )}
            >
              <span className={idx === focusIdx ? 'text-white' : 'text-[var(--color-text-primary)]'}>{opt.label}</span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function DateEditor({
  value,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  displayValue,
  placeholder,
  ariaLabel: _ariaLabel,
}: {
  value: string
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (value: string, source?: CommitSource) => void
  onCancel: () => void
  displayValue?: string
  placeholder?: string
  ariaLabel?: string
}) {
  if (!isEditing) {
    return (
      <span
        className={cn(
          'text-xs truncate cursor-text w-full tabular-nums',
          value ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-tertiary)] italic',
        )}
        onDoubleClick={onStartEdit}
      >
        {displayValue || value || placeholder || '-'}
      </span>
    )
  }

  return (
    <CalendarPicker
      value={value}
      onSelect={(v) => onCommit(v, 'click')}
      onCancel={onCancel}
    />
  )
}

function StatusEditor({
  value,
  isEditing,
  onStartEdit,
  onCommit,
  onCancel,
  ariaLabel: _ariaLabel,
}: {
  value: WorkStatus
  isEditing: boolean
  onStartEdit: () => void
  onCommit: (value: string, source?: CommitSource) => void
  onCancel: () => void
  ariaLabel?: string
}) {
  const selectRef = useRef<HTMLDivElement>(null)
  const [focusIdx, setFocusIdx] = useState(-1)

  const filteredOptions = useMemo(
    () => STATUS_OPTIONS.filter((opt) => opt.value !== value),
    [value],
  )

  useEffect(() => {
    if (isEditing) {
      setFocusIdx(0)
      const handler = (e: MouseEvent) => {
        if (selectRef.current && !selectRef.current.contains(e.target as Node)) {
          onCancel()
        }
      }
      document.addEventListener('mousedown', handler)
      return () => document.removeEventListener('mousedown', handler)
    }
  }, [isEditing, onCancel])

  useEffect(() => {
    if (isEditing) {
      const handler = (e: KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault(); e.stopPropagation()
          setFocusIdx((i) => Math.min(i + 1, filteredOptions.length - 1))
        } else if (e.key === 'ArrowUp') {
          e.preventDefault(); e.stopPropagation()
          setFocusIdx((i) => Math.max(i - 1, 0))
        } else if (e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation()
          const item = filteredOptions[focusIdx]
          if (focusIdx >= 0 && item) {
            onCommit(item.value, 'enter')
          }
        } else if (e.key === 'Escape') {
          e.preventDefault(); e.stopPropagation()
          onCancel()
        }
      }
      document.addEventListener('keydown', handler)
      return () => document.removeEventListener('keydown', handler)
    }
  }, [isEditing, focusIdx, filteredOptions, onCommit, onCancel])

  if (!isEditing) {
    return (
      <button
        onClick={onStartEdit}
        className="w-full text-left cursor-pointer"
      >
        <StatusBadge status={value} compact />
      </button>
    )
  }

  return (
    <div ref={selectRef} className="absolute z-20 mt-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 min-w-[120px]">
      {filteredOptions.map((opt, idx) => (
        <button
          key={opt.value}
          onClick={() => onCommit(opt.value, 'click')}
          className={cn(
            'flex items-center gap-2 w-full px-3 py-2 text-[13px] transition-colors',
            idx === focusIdx ? 'bg-[var(--color-brand-accent)] text-white' : 'hover:bg-[var(--color-row-hover)]',
          )}
        >
          <StatusBadge status={opt.value} compact />
          <span className={idx === focusIdx ? 'text-white' : 'text-[var(--color-text-primary)]'}>{opt.label}</span>
        </button>
      ))}
    </div>
  )
}
