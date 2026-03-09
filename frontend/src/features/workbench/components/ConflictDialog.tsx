import { cn } from '@/shared/lib/cn'
import { FIELD_LABELS } from '@/shared/lib/labels'
import { useEffect, useState } from 'react'
import { useFocusTrap } from '@/shared/hooks/useFocusTrap'

interface ConflictField {
  fieldName: string
  original: string
  mine: string
  server: string
}

interface ConflictDialogProps {
  isOpen: boolean
  conflicts: ConflictField[]
  onResolve: (resolution: 'mine' | 'server' | Record<string, string>) => void
  onCancel: () => void
}

const fieldLabels = FIELD_LABELS

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={className}>
      <path d="M2.5 6L5 8.5L9.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ConflictDialog({ isOpen, conflicts, onResolve, onCancel }: ConflictDialogProps) {
  const focusTrapRef = useFocusTrap(isOpen)
  const [selections, setSelections] = useState<Record<string, 'mine' | 'server'>>({})

  // Reset selections when conflicts change
  useEffect(() => {
    const initial: Record<string, 'mine' | 'server'> = {}
    for (const c of conflicts) {
      initial[c.fieldName] = 'mine'
    }
    setSelections(initial)
  }, [conflicts])

  if (!isOpen) return null

  const toggleField = (fieldName: string, choice: 'mine' | 'server') => {
    setSelections(prev => ({ ...prev, [fieldName]: choice }))
  }

  const handleCellKeyDown = (e: React.KeyboardEvent, fieldName: string, choice: 'mine' | 'server') => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      toggleField(fieldName, choice)
    }
  }

  const allMine = Object.values(selections).every(v => v === 'mine')
  const allServer = Object.values(selections).every(v => v === 'server')

  const selectAll = (choice: 'mine' | 'server') => {
    const next: Record<string, 'mine' | 'server'> = {}
    for (const c of conflicts) {
      next[c.fieldName] = choice
    }
    setSelections(next)
  }

  const handleApply = () => {
    if (allMine) {
      onResolve('mine')
    } else if (allServer) {
      onResolve('server')
    } else {
      const resolution: Record<string, string> = {}
      for (const c of conflicts) {
        resolution[c.fieldName] = selections[c.fieldName] === 'mine' ? c.mine : c.server
      }
      onResolve(resolution)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />

      <div ref={focusTrapRef} role="dialog" aria-modal="true" aria-labelledby="conflict-dialog-title" className="relative max-w-[480px] w-full max-h-[80vh] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <div>
            <h2 id="conflict-dialog-title" className="text-sm font-semibold text-[var(--color-text-primary)]">
              다른 사용자가 수정했습니다
            </h2>
            <p className="text-[13px] text-[var(--color-text-tertiary)] mt-0.5">
              동시에 같은 항목을 수정했습니다. 유지할 값을 선택하세요.
            </p>
          </div>
          <button
            onClick={onCancel}
            aria-label="닫기"
            className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Conflict fields */}
        <div className="px-5 py-4 space-y-3 overflow-y-auto max-h-[50vh]">
          {conflicts.map((c) => {
            const selected = selections[c.fieldName] ?? 'mine'
            return (
              <div key={c.fieldName} className="rounded-lg border border-[var(--color-border)] overflow-hidden">
                <div className="px-3 py-1.5 bg-[var(--color-surface-sunken)] text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  {fieldLabels[c.fieldName] ?? c.fieldName}
                </div>
                <div className="grid grid-cols-3 divide-x divide-[var(--color-border)]">
                  {/* Original - read-only */}
                  <div className="px-3 py-2">
                    <div className="text-[11px] font-medium text-[var(--color-text-tertiary)] mb-1">수정 전</div>
                    <div className="text-xs text-[var(--color-text-secondary)]">{c.original || '(없음)'}</div>
                  </div>

                  {/* Mine - clickable */}
                  <div
                    role="option"
                    tabIndex={0}
                    aria-selected={selected === 'mine'}
                    onClick={() => toggleField(c.fieldName, 'mine')}
                    onKeyDown={(e) => handleCellKeyDown(e, c.fieldName, 'mine')}
                    className={cn(
                      'px-3 py-2 cursor-pointer transition-all',
                      selected === 'mine'
                        ? 'bg-[var(--color-info-bg)] ring-2 ring-inset ring-[var(--color-brand-accent)]'
                        : 'hover:bg-[var(--color-surface-sunken)]',
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-medium text-[var(--color-info)]">내 변경</span>
                      {selected === 'mine' && <CheckIcon className="text-[var(--color-brand-accent)]" />}
                    </div>
                    <div className="text-xs font-medium text-[var(--color-text-primary)]">{c.mine || '(없음)'}</div>
                  </div>

                  {/* Server - clickable */}
                  <div
                    role="option"
                    tabIndex={0}
                    aria-selected={selected === 'server'}
                    onClick={() => toggleField(c.fieldName, 'server')}
                    onKeyDown={(e) => handleCellKeyDown(e, c.fieldName, 'server')}
                    className={cn(
                      'px-3 py-2 cursor-pointer transition-all',
                      selected === 'server'
                        ? 'bg-[var(--color-warning-bg)] ring-2 ring-inset ring-[var(--color-warning)]'
                        : 'hover:bg-[var(--color-surface-sunken)]',
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-medium text-[var(--color-warning)]">다른 사용자</span>
                      {selected === 'server' && <CheckIcon className="text-[var(--color-warning)]" />}
                    </div>
                    <div className="text-xs font-medium text-[var(--color-text-primary)]">{c.server || '(없음)'}</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => selectAll('mine')}
              className={cn(
                'px-2.5 py-1 rounded-md text-[13px] font-medium transition-colors',
                allMine
                  ? 'bg-[var(--color-info-bg)] text-[var(--color-info)] border border-[var(--color-info)]'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] border border-[var(--color-border)]',
              )}
            >
              전체 내 변경
            </button>
            <button
              onClick={() => selectAll('server')}
              className={cn(
                'px-2.5 py-1 rounded-md text-[13px] font-medium transition-colors',
                allServer
                  ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border border-[var(--color-warning)]'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] border border-[var(--color-border)]',
              )}
            >
              전체 서버 값
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCancel}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleApply}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
                'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)]',
              )}
            >
              적용
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
