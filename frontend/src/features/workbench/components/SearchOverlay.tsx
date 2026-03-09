import { useState, useEffect, useCallback, useRef, useMemo, useDeferredValue } from 'react'
import { useItems } from '@/stores/work-item-index'
import { useUIStore } from '@/stores/ui-store'

export function SearchOverlay() {
  const [isOpen, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [matchIndex, setMatchIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items = useItems()
  const deferredQuery = useDeferredValue(query)
  const isStale = deferredQuery !== query

  // Find matching item IDs (max 100 results, deferred from input)
  const matches = useMemo(() => {
    if (!deferredQuery.trim()) return []
    const lower = deferredQuery.toLowerCase()
    const results: number[] = []
    for (const item of items.values()) {
      if (results.length >= 100) break
      if (
        item.clientName.toLowerCase().includes(lower) ||
        (item.bizNo && item.bizNo.includes(lower)) ||
        (item.assignee && item.assignee.toLowerCase().includes(lower)) ||
        item.tags.some((t) => t.toLowerCase().includes(lower))
      ) {
        results.push(item.id)
      }
    }
    return results
  }, [deferredQuery, items])

  // Open with Ctrl+F
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'f' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        setOpen(true)
        requestAnimationFrame(() => inputRef.current?.focus())
      }
    }
    document.addEventListener('keydown', handleKey, true)
    return () => document.removeEventListener('keydown', handleKey, true)
  }, [])

  // Navigate matches
  const goTo = useCallback(
    (delta: number) => {
      if (matches.length === 0) return
      const next = (matchIndex + delta + matches.length) % matches.length
      setMatchIndex(next)
      const id = matches[next]
      if (id !== undefined) {
        useUIStore.getState().setSelectedWorkItemId(id)
      }
    },
    [matches, matchIndex],
  )

  if (!isOpen) return null

  return (
    <div className="fixed top-12 right-4 z-50 flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg px-3 py-2">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[var(--color-text-tertiary)] shrink-0">
        <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.2" />
        <path d="M10 10L13 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setMatchIndex(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            goTo(e.shiftKey ? -1 : 1)
          }
          if (e.key === 'Escape') {
            setOpen(false)
            setQuery('')
          }
        }}
        placeholder="검색..."
        className="w-48 text-xs bg-transparent text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none"
        autoFocus
      />

      {query && (
        <span className={`text-xs tabular-nums text-[var(--color-text-tertiary)] whitespace-nowrap ${isStale ? 'opacity-50' : ''}`}>
          {matches.length > 0 ? `${matchIndex + 1} / ${matches.length >= 100 ? '100+' : matches.length}건` : '0건'}
        </span>
      )}

      <div className="flex gap-0.5">
        <button
          onClick={() => goTo(-1)}
          disabled={matches.length === 0}
          className="p-0.5 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)] disabled:opacity-30"
          aria-label="이전"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 8L6 4L10 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          onClick={() => goTo(1)}
          disabled={matches.length === 0}
          className="p-0.5 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)] disabled:opacity-30"
          aria-label="다음"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <button
        onClick={() => {
          setOpen(false)
          setQuery('')
        }}
        className="p-0.5 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]"
        aria-label="닫기"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
