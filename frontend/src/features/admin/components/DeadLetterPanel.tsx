import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api-client'

interface DeadLetter {
  id: number
  eventType: string
  payload: string
  errorMessage: string
  createdAt: string
}

interface DeadLetterPanelProps {
  open: boolean
  onClose: () => void
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + '...' : str
}

export function DeadLetterPanel({ open, onClose }: DeadLetterPanelProps) {
  const queryClient = useQueryClient()
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['dead-letters'],
    queryFn: () => api.get<DeadLetter[]>('/dead-letters'),
    enabled: open,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/dead-letters/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dead-letters'] })
      toast.success('Dead letter 삭제 완료')
    },
    onError: () => {
      toast.error('삭제 실패')
    },
  })

  const handleDelete = useCallback((id: number) => {
    deleteMutation.mutate(id)
  }, [deleteMutation])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-[640px] max-h-[85vh] flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Dead Letter Queue
            </h2>
            <p className="text-[13px] text-[var(--color-text-tertiary)] mt-0.5">
              처리 실패한 이벤트 목록
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded bg-[var(--color-surface-sunken)] animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--color-text-tertiary)]">
              처리 실패한 이벤트가 없습니다
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[var(--color-border)] overflow-hidden"
                >
                  <div
                    className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-[var(--color-row-hover)] transition-colors"
                    onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="inline-block px-1.5 py-0.5 text-xs font-mono rounded bg-[var(--color-error-bg)] text-[var(--color-error)]">
                        {item.eventType}
                      </span>
                      <span className="text-[13px] text-[var(--color-text-secondary)] truncate">
                        {truncate(item.errorMessage, 60)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
                        {formatDateTime(item.createdAt)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(item.id)
                        }}
                        disabled={deleteMutation.isPending}
                        className="p-1 rounded text-[var(--color-text-tertiary)] hover:text-[var(--color-error)] hover:bg-[var(--color-error-bg)] transition-colors"
                        aria-label="삭제"
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <path d="M2 3h8M4.5 3V2.5a1 1 0 011-1h1a1 1 0 011 1V3M3 3v6.5a1 1 0 001 1h4a1 1 0 001-1V3" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {expandedId === item.id && (
                    <div className="px-3 py-2 border-t border-[var(--color-border)] bg-[var(--color-surface-sunken)]">
                      <div className="mb-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-1">Error</div>
                        <div className="text-[13px] text-[var(--color-error)] whitespace-pre-wrap break-all font-mono">
                          {item.errorMessage}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-1">Payload</div>
                        <pre className="text-xs text-[var(--color-text-secondary)] whitespace-pre-wrap break-all font-mono max-h-[200px] overflow-y-auto">
                          {item.payload}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
