import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api } from '@/shared/lib/api-client'
import { cn } from '@/shared/lib/cn'
import { StatusBadge } from '@/features/workbench/components/StatusBadge'
import { AuditTimeline } from './AuditTimeline'
import type { WorkItemDetail } from '@/shared/types/api'

type DrawerTab = 'detail' | 'history' | 'memo'

export function AuditDrawer() {
  const isOpen = useUIStore((s) => s.isDrawerOpen)
  const selectedId = useUIStore((s) => s.selectedWorkItemId)
  const setDrawerOpen = useUIStore((s) => s.setDrawerOpen)
  const [activeTab, setActiveTab] = useState<DrawerTab>('detail')

  // Get summary from index — subscribe via _v version counter
  useWorkItemIndex((s) => s._v)
  const summary = selectedId ? useWorkItemIndex.getState().items.get(selectedId) : undefined

  // Fetch full detail when drawer is open
  const { data: detail } = useQuery({
    queryKey: ['work-item-detail', selectedId],
    queryFn: () => api.get<WorkItemDetail>(`/work-items/${selectedId}`),
    enabled: isOpen && selectedId !== null,
  })

  if (!isOpen || !selectedId || !summary) return null

  const tabs: { key: DrawerTab; label: string }[] = [
    { key: 'detail', label: '상세' },
    { key: 'history', label: '이력' },
    { key: 'memo', label: '메모' },
  ]

  const tierLabel =
    summary.tier === 'VIP'
      ? 'VIP'
      : summary.tier === 'PREMIUM'
        ? 'Premium'
        : ''

  return (
    <div className="fixed right-0 top-14 bottom-0 w-80 border-l border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg z-40 flex flex-col">
      {/* Header */}
      <div className="px-4 pt-3 pb-2 border-b border-[var(--color-border)]">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] truncate pr-2">
            {summary.clientName}
          </h3>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]"
            aria-label="서랍 닫기"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={summary.status} compact />
          {tierLabel && (
            <span
              className={cn(
                'text-xs font-medium px-1.5 py-0.5 rounded',
                summary.tier === 'VIP'
                  ? 'bg-[var(--color-tier-vip-bg)] text-[var(--color-tier-vip)]'
                  : 'bg-[var(--color-tier-premium-bg)] text-[var(--color-tier-premium)]',
              )}
            >
              {tierLabel}
            </span>
          )}
          {summary.bizNo && (
            <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
              {summary.bizNo}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'relative flex-1 py-2 text-xs font-medium transition-colors',
              activeTab === tab.key
                ? 'text-[var(--color-text-primary)]'
                : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]',
            )}
          >
            {tab.label}
            {activeTab === tab.key && (
              <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[var(--color-brand-accent)]" />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'detail' && (
          <DetailTab summary={summary} detail={detail ?? null} />
        )}
        {activeTab === 'history' && <AuditTimeline workItemId={selectedId} />}
        {activeTab === 'memo' && (
          <MemoTab workItemId={selectedId} initialMemo={detail?.memo ?? ''} />
        )}
      </div>
    </div>
  )
}

function MemoTab({ workItemId, initialMemo }: { workItemId: number; initialMemo: string }) {
  const [memo, setMemo] = useState(initialMemo)
  const [isDirty, setIsDirty] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setMemo(initialMemo)
    setIsDirty(false)
  }, [initialMemo])

  const saveMemo = useCallback(async () => {
    if (!isDirty || isSaving) return
    setIsSaving(true)
    try {
      await api.patch(`/work-items/${workItemId}`, { fields: { memo } })
      setIsDirty(false)
      toast.success('메모 저장됨', { duration: 2000 })
    } catch {
      toast.error('메모 저장 실패')
    } finally {
      setIsSaving(false)
    }
  }, [workItemId, memo, isDirty, isSaving])

  return (
    <div className="px-4 py-3 flex flex-col gap-2">
      <textarea
        ref={textareaRef}
        value={memo}
        onChange={(e) => { setMemo(e.target.value); setIsDirty(true) }}
        onBlur={saveMemo}
        placeholder="메모를 입력하세요..."
        className="w-full min-h-[120px] p-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[13px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] outline-none focus:border-[var(--color-border-focus)] resize-y"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--color-text-tertiary)]">
          {isDirty ? (
            <span className="text-[var(--color-warning)]">변경됨</span>
          ) : isSaving ? (
            <span className="text-[var(--color-info)]">저장 중...</span>
          ) : null}
        </span>
        <button
          onClick={saveMemo}
          disabled={!isDirty || isSaving}
          className={cn(
            'px-3 py-1 text-xs rounded-md transition-colors',
            isDirty && !isSaving
              ? 'bg-[var(--color-brand-accent)] text-white hover:bg-[var(--color-brand-accent-hover)]'
              : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)] cursor-default',
          )}
        >
          {isSaving ? '저장 중...' : '저장'}
        </button>
      </div>
    </div>
  )
}

function DetailTab({
  summary,
  detail: _detail,
}: {
  summary: NonNullable<ReturnType<typeof useWorkItemIndex.getState>['items'] extends Map<number, infer V> ? V : never>
  detail: WorkItemDetail | null
}) {
  const rows: { label: string; value: string | null }[] = [
    { label: '업체명', value: summary.clientName },
    { label: '사업자번호', value: summary.bizNo },
    { label: '세목', value: summary.taxType },
    { label: '귀속연도', value: summary.taxYear?.toString() ?? null },
    { label: '담당자', value: summary.assignee },
    {
      label: '마감일',
      value: summary.dueDate
        ? new Date(summary.dueDate).toLocaleDateString('ko-KR')
        : null,
    },
    { label: '우선순위', value: summary.priority },
    { label: '태그', value: summary.tags.length > 0 ? summary.tags.join(', ') : null },
    {
      label: '수정일',
      value: new Date(summary.updatedAt).toLocaleString('ko-KR'),
    },
  ]

  return (
    <div className="px-4 py-3">
      <dl className="space-y-2">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex items-start gap-2">
            <dt className="w-16 shrink-0 text-xs font-medium text-[var(--color-text-tertiary)] pt-0.5">
              {label}
            </dt>
            <dd className="text-xs text-[var(--color-text-primary)]">
              {value ?? (
                <span className="text-[var(--color-text-tertiary)] italic">-</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
