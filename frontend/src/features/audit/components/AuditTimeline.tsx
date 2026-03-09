import { useState } from 'react'
import { useAuditHistory } from '../hooks/useAuditHistory'
import { FieldDiff } from './FieldDiff'
import { formatDateTime } from '@/shared/lib/date-utils'
import type { FieldChangeLog } from '@/shared/types/api'

interface AuditTimelineProps {
  workItemId: number
}

function groupByTimestamp(logs: FieldChangeLog[]): Map<string, FieldChangeLog[]> {
  const groups = new Map<string, FieldChangeLog[]>()
  for (const log of logs) {
    // Group by same changedAt + changedBy (same edit session)
    const key = `${log.changedAt}_${log.changedBy}`
    const group = groups.get(key) ?? []
    group.push(log)
    groups.set(key, group)
  }
  return groups
}

export function AuditTimeline({ workItemId }: AuditTimelineProps) {
  const [search, setSearch] = useState('')
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useAuditHistory(workItemId)

  if (isLoading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 animate-pulse">
              <div className="w-2 h-2 mt-1.5 rounded-full bg-[var(--color-border)]" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-24 rounded bg-[var(--color-surface-sunken)]" />
                <div className="h-3 w-48 rounded bg-[var(--color-surface-sunken)]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const allLogs = data?.pages.flatMap((p) => p.content) ?? []

  const filteredLogs = search.trim()
    ? allLogs.filter((log) => {
        const q = search.toLowerCase()
        return (
          (log.fieldName?.toLowerCase().includes(q)) ||
          (log.oldValue?.toLowerCase().includes(q)) ||
          (log.newValue?.toLowerCase().includes(q)) ||
          (log.changedBy?.toLowerCase().includes(q))
        )
      })
    : allLogs

  if (filteredLogs.length === 0 && allLogs.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-xs text-[var(--color-text-tertiary)]">변경 이력이 없습니다</p>
      </div>
    )
  }

  const groups = groupByTimestamp(filteredLogs)

  return (
    <div className="px-4 py-3">
      <div className="mb-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="이력 검색..."
          className="w-full h-7 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none focus:border-[var(--color-border-focus)]"
        />
      </div>

      {filteredLogs.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xs text-[var(--color-text-tertiary)]">검색 결과가 없습니다</p>
        </div>
      ) : (
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-[3px] top-2 bottom-2 w-px bg-[var(--color-border)]" />

        <div className="space-y-4">
          {Array.from(groups.entries()).map(([key, logs]) => {
            const first = logs[0]!
            const { date, time } = formatDateTime(first.changedAt)

            return (
              <div key={key} className="relative pl-5">
                {/* Dot */}
                <div className="absolute left-0 top-1.5 w-[7px] h-[7px] rounded-full bg-[var(--color-brand-accent)] border-2 border-[var(--color-surface-overlay)]" />

                {/* Content */}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
                      {date} {time}
                    </span>
                    <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                      {first.changedBy}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {logs.map((log) => (
                      <FieldDiff
                        key={log.id}
                        fieldName={log.fieldName}
                        oldValue={log.oldValue}
                        newValue={log.newValue}
                      />
                    ))}
                  </div>
                  {first.changeReason && (
                    <p className="mt-1 text-xs italic text-[var(--color-text-tertiary)]">
                      사유: {first.changeReason}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      )}

      {hasNextPage && (
        <button
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
          className="mt-4 w-full text-center text-[13px] text-[var(--color-text-link)] hover:underline disabled:opacity-50"
        >
          {isFetchingNextPage ? '로딩 중...' : '더 보기'}
        </button>
      )}
    </div>
  )
}
