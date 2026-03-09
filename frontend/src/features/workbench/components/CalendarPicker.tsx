import { useState, useRef, useEffect, useCallback } from 'react'
import { cn } from '@/shared/lib/cn'

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토']

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

function formatDate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function parseDate(str: string): { year: number; month: number; day: number } | null {
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [, y, m, d] = match
  return { year: Number(y), month: Number(m) - 1, day: Number(d) }
}

interface CalendarPickerProps {
  value: string // YYYY-MM-DD or ''
  onSelect: (value: string) => void
  onCancel: () => void
}

export function CalendarPicker({ value, onSelect, onCancel }: CalendarPickerProps) {
  const parsed = value ? parseDate(value) : null
  const today = new Date()
  const todayY = today.getFullYear()
  const todayM = today.getMonth()
  const todayD = today.getDate()

  const [viewYear, setViewYear] = useState(parsed?.year ?? todayY)
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? todayM)
  const [cursor, setCursor] = useState<{ year: number; month: number; day: number }>(
    parsed ?? { year: todayY, month: todayM, day: todayD },
  )
  const [textInput, setTextInput] = useState(value)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onCancel()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onCancel])

  const prevMonth = useCallback(() => {
    setViewMonth((m) => {
      if (m === 0) { setViewYear((y) => y - 1); return 11 }
      return m - 1
    })
  }, [])

  const nextMonth = useCallback(() => {
    setViewMonth((m) => {
      if (m === 11) { setViewYear((y) => y + 1); return 0 }
      return m + 1
    })
  }, [])

  const selectDate = useCallback((year: number, month: number, day: number) => {
    onSelect(formatDate(year, month, day))
  }, [onSelect])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    e.stopPropagation()
    const { year, month, day } = cursor

    let newYear = year
    let newMonth = month
    let newDay = day

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        newDay = day - 1
        if (newDay < 1) {
          newMonth = month - 1
          if (newMonth < 0) { newMonth = 11; newYear = year - 1 }
          newDay = getDaysInMonth(newYear, newMonth)
        }
        break
      case 'ArrowRight':
        e.preventDefault()
        newDay = day + 1
        if (newDay > getDaysInMonth(year, month)) {
          newDay = 1; newMonth = month + 1
          if (newMonth > 11) { newMonth = 0; newYear = year + 1 }
        }
        break
      case 'ArrowUp':
        e.preventDefault()
        newDay = day - 7
        if (newDay < 1) {
          newMonth = month - 1
          if (newMonth < 0) { newMonth = 11; newYear = year - 1 }
          newDay = getDaysInMonth(newYear, newMonth) + newDay
        }
        break
      case 'ArrowDown':
        e.preventDefault()
        newDay = day + 7
        if (newDay > getDaysInMonth(year, month)) {
          newDay = newDay - getDaysInMonth(year, month)
          newMonth = month + 1
          if (newMonth > 11) { newMonth = 0; newYear = year + 1 }
        }
        break
      case 'Enter':
        e.preventDefault()
        selectDate(cursor.year, cursor.month, cursor.day)
        return
      case 'Escape':
        e.preventDefault()
        onCancel()
        return
      default:
        return
    }

    setCursor({ year: newYear, month: newMonth, day: newDay })
    setViewYear(newYear)
    setViewMonth(newMonth)
    setTextInput(formatDate(newYear, newMonth, newDay))
  }, [cursor, selectDate, onCancel])

  const handleTextSubmit = useCallback(() => {
    const p = parseDate(textInput)
    if (p) {
      selectDate(p.year, p.month, p.day)
    }
  }, [textInput, selectDate])

  // Build calendar grid
  const daysInMonth = getDaysInMonth(viewYear, viewMonth)
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth)
  const prevMonthDays = getDaysInMonth(viewYear, viewMonth === 0 ? 11 : viewMonth - 1)
  const cells: { day: number; month: number; year: number; isCurrentMonth: boolean }[] = []

  // Previous month fill
  for (let i = firstDay - 1; i >= 0; i--) {
    const m = viewMonth === 0 ? 11 : viewMonth - 1
    const y = viewMonth === 0 ? viewYear - 1 : viewYear
    cells.push({ day: prevMonthDays - i, month: m, year: y, isCurrentMonth: false })
  }
  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, month: viewMonth, year: viewYear, isCurrentMonth: true })
  }
  // Next month fill
  const remaining = 42 - cells.length
  for (let d = 1; d <= remaining; d++) {
    const m = viewMonth === 11 ? 0 : viewMonth + 1
    const y = viewMonth === 11 ? viewYear + 1 : viewYear
    cells.push({ day: d, month: m, year: y, isCurrentMonth: false })
  }

  const selectedStr = value
  const cursorStr = formatDate(cursor.year, cursor.month, cursor.day)
  const todayStr = formatDate(todayY, todayM, todayD)

  return (
    <div
      ref={containerRef}
      className="absolute z-30 mt-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-xl overflow-hidden w-[260px]"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      {/* Month header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)]">
        <button
          onClick={prevMonth}
          className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 3L5 7L9 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="text-xs font-semibold text-[var(--color-text-primary)]">
          {viewYear}년 {viewMonth + 1}월
        </span>
        <button
          onClick={nextMonth}
          className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)]"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5 3L9 7L5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Day names */}
      <div className="grid grid-cols-7 px-2 pt-2">
        {DAY_NAMES.map((d) => (
          <div key={d} className="text-center text-xs font-medium text-[var(--color-text-tertiary)] py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-0.5 px-2 pb-2">
        {cells.map((cell, idx) => {
          const cellStr = formatDate(cell.year, cell.month, cell.day)
          const isToday = cellStr === todayStr
          const isSelected = cellStr === selectedStr
          const isCursor = cellStr === cursorStr

          return (
            <button
              key={idx}
              onClick={() => selectDate(cell.year, cell.month, cell.day)}
              className={cn(
                'w-8 h-8 rounded-md text-xs flex items-center justify-center transition-colors',
                !cell.isCurrentMonth && 'text-[var(--color-text-tertiary)] opacity-40',
                cell.isCurrentMonth && !isSelected && !isCursor && 'text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)]',
                isSelected && 'bg-[var(--color-brand-accent)] text-white font-semibold',
                isCursor && !isSelected && 'ring-2 ring-[var(--color-border-focus)]',
                isToday && !isSelected && 'ring-1 ring-[var(--color-brand-accent)]',
              )}
            >
              {cell.day}
            </button>
          )
        })}
      </div>

      {/* Text input */}
      <div className="border-t border-[var(--color-border)] px-2 py-2">
        <input
          ref={inputRef}
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') {
              e.preventDefault()
              handleTextSubmit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              onCancel()
            }
          }}
          placeholder="YYYY-MM-DD"
          className="w-full px-2 py-1.5 text-xs rounded border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)] tabular-nums placeholder:text-[var(--color-text-tertiary)]"
        />
      </div>
    </div>
  )
}
