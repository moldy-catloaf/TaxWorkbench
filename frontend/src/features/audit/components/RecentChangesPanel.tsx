import { useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api-client'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { FieldDiff } from './FieldDiff'
import { cn } from '@/shared/lib/cn'
import { useDebounce } from '@/shared/hooks/useDebounce'
import type { WorkItemSummary } from '@/shared/types/api'

interface RecentChangeItem {
  id: number
  workItemId: number
  clientName: string | null
  fieldName: string
  oldValue: string | null
  newValue: string | null
  changedBy: string
  changedAt: string
  changeReason: string | null
}

interface RecentChangesResult {
  items: RecentChangeItem[]
  hasMore: boolean
  page: number
  size: number
}

interface RecentChangesPanelProps {
  open: boolean
  onClose: () => void
}

type TabType = 'changes' | 'deleted'

const TIME_FILTERS = [
  { label: '5분', value: 5 },
  { label: '15분', value: 15 },
  { label: '1시간', value: 60 },
  { label: '오늘', value: 1440 },
]

const TIME_FILTER_ALL = { label: '전체', value: 0 }

const USERS = ['kimtax', 'parkacct', 'leetax', 'choirookie']

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  const M = String(d.getMonth() + 1).padStart(2, '0')
  const D = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${M}/${D} ${h}:${m}`
}

export function RecentChangesPanel({ open, onClose }: RecentChangesPanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('changes')
  const [timeFilter, setTimeFilter] = useState(15)
  const [userFilter, setUserFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const debouncedSearch = useDebounce(searchQuery, 300)
  const queryClient = useQueryClient()

  // 검색어 없어지면 전체 필터 → 오늘로 자동 전환
  const effectiveTimeFilter = (!debouncedSearch && timeFilter === 0) ? 1440 : timeFilter

  // Change history query
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } =
    useInfiniteQuery({
      queryKey: ['recent-changes', userFilter, debouncedSearch],
      queryFn: async ({ pageParam }) => {
        const params = new URLSearchParams({
          page: String(pageParam),
          size: '30',
        })
        if (userFilter) params.set('changedBy', userFilter)
        if (debouncedSearch) params.set('search', debouncedSearch)

        return api.get<RecentChangesResult>(
          `/work-items/history/recent?${params.toString()}`,
        )
      },
      initialPageParam: 0,
      getNextPageParam: (lastPage) =>
        lastPage.hasMore ? lastPage.page + 1 : undefined,
      enabled: open && activeTab === 'changes',
    })

  // Deleted items query
  const { data: deletedData, isLoading: isDeletedLoading, isError: isDeletedError } = useInfiniteQuery({
    queryKey: ['deleted-items'],
    queryFn: async () => {
      const items = await api.get<WorkItemSummary[]>('/work-items/deleted')
      return { items, hasMore: false, page: 0, size: items.length }
    },
    initialPageParam: 0,
    getNextPageParam: () => undefined,
    enabled: open && activeTab === 'deleted',
  })

  if (!open) return null

  const allItems = data?.pages.flatMap((p) => p.items) ?? []

  // Client-side time filter
  const now = Date.now()
  const filtered = effectiveTimeFilter > 0
    ? allItems.filter((item) => {
        const diff = now - new Date(item.changedAt).getTime()
        return diff <= effectiveTimeFilter * 60 * 1000
      })
    : allItems

  const deletedItems = deletedData?.pages.flatMap((p) => p.items) ?? []

  // Revert a change (apply oldValue back)
  const handleRevert = async (item: RecentChangeItem) => {
    const { workItemId, fieldName, oldValue } = item
    try {
      const isStatusField = fieldName === 'status'
      const endpoint = isStatusField
        ? `/work-items/${workItemId}/status`
        : `/work-items/${workItemId}`
      const body = isStatusField
        ? { status: oldValue }
        : { fields: { [fieldName]: oldValue } }

      // Get current version for ETag
      const currentItem = useWorkItemIndex.getState().items.get(workItemId)
      if (currentItem) {
        api.setEtag(endpoint, `"${currentItem.version}"`)
      }

      const result = await api.patch<WorkItemSummary>(endpoint, body)
      useWorkItemIndex.getState().updateItem(result)
      toast.success('변경 되돌리기 완료')
      // Refresh history
      queryClient.invalidateQueries({ queryKey: ['recent-changes'] })
    } catch {
      toast.error('되돌리기 실패')
    }
  }

  // Restore a deleted item
  const handleRestore = async (itemId: number) => {
    try {
      const result = await api.post<WorkItemSummary>(`/work-items/${itemId}/restore`, {})
      useWorkItemIndex.getState().updateItem(result)
      toast.success('항목 복원 완료')
      queryClient.invalidateQueries({ queryKey: ['deleted-items'] })
    } catch {
      toast.error('복원 실패')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-[600px] max-h-[85vh] flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              변경 이력
            </h2>
            {/* Tabs */}
            <div className="flex gap-1 rounded-lg bg-[var(--color-surface-sunken)] p-0.5">
              <button
                onClick={() => setActiveTab('changes')}
                className={cn(
                  'px-3 py-1 text-[13px] font-medium rounded-md transition-colors',
                  activeTab === 'changes'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]',
                )}
              >
                수정 이력
              </button>
              <button
                onClick={() => setActiveTab('deleted')}
                className={cn(
                  'px-3 py-1 text-[13px] font-medium rounded-md transition-colors',
                  activeTab === 'deleted'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]',
                )}
              >
                삭제 항목
                {deletedItems.length > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--color-error)] text-white text-[11px]">
                    {deletedItems.length}
                  </span>
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>

        {/* Changes tab */}
        {activeTab === 'changes' && (
          <>
            {/* Filters */}
            <div className="px-5 py-2 border-b border-[var(--color-border)] flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1">
                {TIME_FILTERS.map((tf) => (
                  <button
                    key={tf.value}
                    onClick={() => setTimeFilter(tf.value)}
                    className={cn(
                      'px-2 py-0.5 text-xs rounded-full border transition-colors',
                      timeFilter === tf.value
                        ? 'border-[var(--color-brand-accent)] bg-[var(--color-brand-accent)] text-white'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)]',
                    )}
                  >
                    {tf.label}
                  </button>
                ))}
                {/* 전체 필터는 검색어가 있을 때만 표시 */}
                {debouncedSearch && (
                  <button
                    onClick={() => setTimeFilter(TIME_FILTER_ALL.value)}
                    className={cn(
                      'px-2 py-0.5 text-xs rounded-full border transition-colors',
                      timeFilter === TIME_FILTER_ALL.value
                        ? 'border-[var(--color-brand-accent)] bg-[var(--color-brand-accent)] text-white'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)]',
                    )}
                  >
                    {TIME_FILTER_ALL.label}
                  </button>
                )}
              </div>
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="h-6 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
              >
                <option value="">전체 사용자</option>
                {USERS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="검색 (업체명, 값...)"
                className="flex-1 min-w-[120px] h-6 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            {/* Change list */}
            <div className="flex-1 overflow-y-auto px-5 py-3">
              {isError ? (
                <div className="py-8 flex flex-col items-center gap-2 text-center">
                  <span className="text-xs text-[var(--color-error)]">
                    변경 이력을 불러오지 못했습니다
                  </span>
                  <span className="text-xs text-[var(--color-text-tertiary)]">
                    백엔드 서버가 실행 중인지 확인해주세요
                  </span>
                </div>
              ) : isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-10 rounded bg-[var(--color-surface-sunken)] animate-pulse" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-8 flex flex-col items-center gap-2 text-center">
                  <span className="text-xs text-[var(--color-text-tertiary)]">
                    {allItems.length === 0
                      ? '변경 이력이 없습니다'
                      : `최근 ${TIME_FILTERS.find((t) => t.value === effectiveTimeFilter)?.label ?? '오늘'} 이내 변경 이력이 없습니다`}
                  </span>
                  {allItems.length === 0 && (
                    <span className="text-xs text-[var(--color-text-tertiary)]">
                      항목을 수정하면 이곳에 변경 내역이 기록됩니다
                    </span>
                  )}
                  {allItems.length > 0 && effectiveTimeFilter > 0 && (
                    <button
                      onClick={() => setTimeFilter(1440)}
                      className="text-xs text-[var(--color-text-link)] hover:underline"
                    >
                      오늘 전체 이력 보기 ({allItems.length}건)
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  {filtered.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-center gap-2.5 py-2 px-2 rounded-md hover:bg-[var(--color-row-hover)] transition-colors"
                    >
                      <span className="w-[80px] shrink-0 text-xs tabular-nums text-[var(--color-text-tertiary)]">
                        {formatDateTime(item.changedAt)}
                      </span>
                      <span className="w-[64px] shrink-0 text-xs font-medium text-[var(--color-text-secondary)] truncate">
                        {item.changedBy}
                      </span>
                      <span className="w-[72px] shrink-0 text-xs text-[var(--color-text-secondary)] truncate" title={item.clientName ?? ''}>
                        {item.clientName ?? `#${item.workItemId}`}
                      </span>
                      <div className="flex-1 min-w-0">
                        <FieldDiff
                          fieldName={item.fieldName}
                          oldValue={item.oldValue}
                          newValue={item.newValue}
                        />
                      </div>
                      <button
                        onClick={() => handleRevert(item)}
                        title="이 변경 되돌리기"
                        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 text-xs font-medium rounded border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] hover:text-[var(--color-text-primary)]"
                      >
                        되돌리기
                      </button>
                    </div>
                  ))}

                  {hasNextPage && (
                    <button
                      onClick={() => fetchNextPage()}
                      disabled={isFetchingNextPage}
                      className="mt-2 w-full text-center text-[13px] text-[var(--color-text-link)] hover:underline disabled:opacity-50 py-2"
                    >
                      {isFetchingNextPage ? '로딩 중...' : '더 보기'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Deleted items tab */}
        {activeTab === 'deleted' && (
          <div className="flex-1 overflow-y-auto px-5 py-3">
            {isDeletedError ? (
              <div className="py-8 flex flex-col items-center gap-2 text-center">
                <span className="text-xs text-[var(--color-error)]">
                  삭제 항목을 불러오지 못했습니다
                </span>
                <span className="text-xs text-[var(--color-text-tertiary)]">
                  백엔드 서버가 실행 중인지 확인해주세요
                </span>
              </div>
            ) : isDeletedLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 rounded bg-[var(--color-surface-sunken)] animate-pulse" />
                ))}
              </div>
            ) : deletedItems.length === 0 ? (
              <div className="py-8 flex flex-col items-center gap-2 text-center">
                <span className="text-xs text-[var(--color-text-tertiary)]">
                  삭제된 항목이 없습니다
                </span>
                <span className="text-xs text-[var(--color-text-tertiary)]">
                  항목 삭제 시 이곳에서 복원할 수 있습니다
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                {deletedItems.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center gap-3 py-2.5 px-3 rounded-md hover:bg-[var(--color-row-hover)] transition-colors border border-transparent hover:border-[var(--color-border)]"
                  >
                    <div className="w-5 h-5 rounded bg-[var(--color-error-bg)] flex items-center justify-center shrink-0">
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                        <path d="M2 3H8M3.5 3V2.5C3.5 2.224 3.724 2 4 2H6C6.276 2 6.5 2.224 6.5 2.5V3M4 4.5V7M6 4.5V7M3 3V8C3 8.276 3.224 8.5 3.5 8.5H6.5C6.776 8.5 7 8.276 7 8V3" stroke="var(--color-error)" strokeWidth="0.8" strokeLinecap="round" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--color-text-primary)] truncate">{item.clientName}</span>
                        {item.bizNo && <span className="text-xs text-[var(--color-text-tertiary)] tabular-nums">{item.bizNo}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-[var(--color-text-tertiary)]">{item.taxType ?? '-'}</span>
                        <span className="text-xs text-[var(--color-text-tertiary)]">{item.assignee ?? '미배정'}</span>
                        <span className="text-xs text-[var(--color-text-tertiary)] tabular-nums">{item.dueDate ? new Date(item.dueDate).toLocaleDateString('ko-KR') : '-'}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRestore(item.id)}
                      className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity px-2.5 py-1 text-xs font-medium rounded-md bg-[var(--color-brand-accent)] text-white hover:bg-[var(--color-brand-accent-hover)]"
                    >
                      복원
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
