import { useState, useEffect, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/cn'
import { api } from '@/shared/lib/api-client'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { useUserStore } from '@/stores/user-store'
import { useFocusTrap } from '@/shared/hooks/useFocusTrap'
import type { Client, WorkType, TaxType, WorkItemSummary } from '@/shared/types/api'

interface WorkItemRequest {
  clientId: number
  type: WorkType
  assignee: string | null
  dueDate: string | null
  taxType: TaxType | null
  taxYear: number | null
  tags: string[]
  memo: string | null
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  FILING: '신고',
  BOOKKEEPING: '기장',
  CONSULTING: '상담',
  OTHER: '기타',
}

const TAX_TYPE_LABELS: Record<TaxType, string> = {
  CORPORATE_TAX: '법인세',
  INCOME_TAX: '소득세',
  VAT: '부가가치세',
  WITHHOLDING_TAX: '원천세',
}

interface BatchItem {
  taxType: TaxType
  label: string
  checked: boolean
}

const BATCH_PRESETS: BatchItem[] = [
  { taxType: 'CORPORATE_TAX', label: '법인세 신고', checked: false },
  { taxType: 'INCOME_TAX', label: '소득세 신고', checked: false },
  { taxType: 'VAT', label: '부가세 신고', checked: false },
  { taxType: 'WITHHOLDING_TAX', label: '원천세 신고', checked: false },
]

export function CreateWorkItemDialog() {
  const { isCreateDialogOpen, toggleCreateDialog } = useUIStore()
  const updateItem = useWorkItemIndex((s) => s.updateItem)
  const { users, currentUser } = useUserStore()

  // Mode toggle
  const [mode, setMode] = useState<'single' | 'batch'>('single')

  // Batch mode state
  const [batchItems, setBatchItems] = useState<BatchItem[]>(BATCH_PRESETS.map(p => ({ ...p })))
  const [batchSubmitting, setBatchSubmitting] = useState(false)

  // Form state
  const [clientId, setClientId] = useState<number | null>(null)
  const [type, setType] = useState<WorkType>('FILING')
  const [assignee, setAssignee] = useState<string>(currentUser.name)
  const [dueDate, setDueDate] = useState('')
  const [taxType, setTaxType] = useState<TaxType | ''>('')
  const [taxYear, setTaxYear] = useState<string>(String(new Date().getFullYear()))
  const [tags, setTags] = useState('')
  const [memo, setMemo] = useState('')

  // Client search
  const [clients, setClients] = useState<Client[]>([])
  const [clientSearch, setClientSearch] = useState('')
  const [isClientDropdownOpen, setClientDropdownOpen] = useState(false)
  const clientInputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Fetch clients when dialog opens (cached for 5 minutes to avoid redundant requests)
  const clientCacheRef = useRef<{ data: Client[]; fetchedAt: number } | null>(null)
  useEffect(() => {
    if (!isCreateDialogOpen) return
    const cache = clientCacheRef.current
    const CACHE_TTL = 5 * 60 * 1000 // 5 minutes
    if (cache && Date.now() - cache.fetchedAt < CACHE_TTL) {
      setClients(cache.data)
      return
    }
    api.get<Client[]>('/clients?page=0&size=200')
      .then((res) => {
        clientCacheRef.current = { data: res, fetchedAt: Date.now() }
        setClients(res)
      })
      .catch(() => toast.error('업체 목록 로딩 실패'))
  }, [isCreateDialogOpen])

  // Escape to close
  useEffect(() => {
    if (!isCreateDialogOpen) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') toggleCreateDialog()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [isCreateDialogOpen, toggleCreateDialog])

  // Close client dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        clientInputRef.current &&
        !clientInputRef.current.contains(e.target as Node)
      ) {
        setClientDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      (c.bizNo && c.bizNo.includes(clientSearch)),
  )

  const selectedClient = clients.find((c) => c.id === clientId)

  const resetForm = useCallback(() => {
    setClientId(null)
    setType('FILING')
    setAssignee(currentUser.name)
    setDueDate('')
    setTaxType('')
    setTaxYear(String(new Date().getFullYear()))
    setTags('')
    setMemo('')
    setClientSearch('')
    setErrors({})
    setMode('single')
    setBatchItems(BATCH_PRESETS.map(p => ({ ...p })))
  }, [currentUser.name])

  const validate = useCallback(() => {
    const errs: Record<string, string> = {}
    if (!clientId) errs['client'] = '업체를 선택하세요'
    if (taxYear && (isNaN(Number(taxYear)) || Number(taxYear) < 2000 || Number(taxYear) > 2099)) {
      errs['taxYear'] = '올바른 연도를 입력하세요'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }, [clientId, taxYear])

  const doSubmit = useCallback(async (keepOpen: boolean) => {
    if (!validate()) return
    setSubmitting(true)
    try {
      const body: WorkItemRequest = {
        clientId: clientId!,
        type,
        assignee: assignee || null,
        dueDate: dueDate || null,
        taxType: (taxType as TaxType) || null,
        taxYear: taxYear ? Number(taxYear) : null,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        memo: memo || null,
      }
      const result = await api.post<WorkItemSummary>('/work-items', body)
      updateItem(result)
      toast.success('업무가 생성되었습니다')
      if (keepOpen) {
        // Reset fields but keep client selected for batch creation
        const savedClientId = clientId
        const savedClientSearch = ''
        setType('FILING')
        setDueDate('')
        setTaxType('')
        setTags('')
        setMemo('')
        setErrors({})
        setClientId(savedClientId)
        setClientSearch(savedClientSearch)
      } else {
        resetForm()
        toggleCreateDialog()
      }
    } catch {
      toast.error('업무 생성 실패')
    } finally {
      setSubmitting(false)
    }
  }, [clientId, type, assignee, dueDate, taxType, taxYear, tags, memo, validate, updateItem, resetForm, toggleCreateDialog])

  const handleSubmit = useCallback(() => doSubmit(false), [doSubmit])
  const handleSubmitAndContinue = useCallback(() => doSubmit(true), [doSubmit])

  const handleBatchSubmit = useCallback(async () => {
    if (!clientId) {
      setErrors({ client: '업체를 선택하세요' })
      return
    }
    const selected = batchItems.filter(b => b.checked)
    if (selected.length === 0) {
      toast.error('최소 1개 세목을 선택하세요')
      return
    }
    setBatchSubmitting(true)
    let successCount = 0
    for (const item of selected) {
      try {
        const body: WorkItemRequest = {
          clientId: clientId!,
          type: 'FILING',
          assignee: assignee || null,
          dueDate: null,
          taxType: item.taxType,
          taxYear: taxYear ? Number(taxYear) : null,
          tags: [],
          memo: null,
        }
        const result = await api.post<WorkItemSummary>('/work-items', body)
        updateItem(result)
        successCount++
      } catch {
        toast.error(`${item.label} 생성 실패`)
      }
    }
    setBatchSubmitting(false)
    if (successCount > 0) {
      toast.success(`${successCount}건 업무가 생성되었습니다`)
      resetForm()
      toggleCreateDialog()
    }
  }, [clientId, batchItems, assignee, taxYear, updateItem, resetForm, toggleCreateDialog])

  const handleClose = useCallback(() => {
    resetForm()
    toggleCreateDialog()
  }, [resetForm, toggleCreateDialog])

  const dialogRef = useFocusTrap(isCreateDialogOpen)

  if (!isCreateDialogOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label="새 업무 생성" ref={dialogRef}>
      <div className="absolute inset-0 bg-black/40" onClick={handleClose} />
      <div className="relative w-[480px] max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">새 업무 생성</h2>
            <div className="flex items-center rounded-md border border-[var(--color-border)] overflow-hidden">
              <button
                onClick={() => setMode('single')}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium transition-colors',
                  mode === 'single'
                    ? 'bg-[var(--color-brand-accent)] text-white'
                    : 'text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-sunken)]',
                )}
              >
                개별
              </button>
              <button
                onClick={() => setMode('batch')}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium transition-colors',
                  mode === 'batch'
                    ? 'bg-[var(--color-brand-accent)] text-white'
                    : 'text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-sunken)]',
                )}
              >
                빠른 등록
              </button>
            </div>
          </div>
          <button onClick={handleClose} className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        {/* Form */}
        <div className="px-5 py-4 space-y-3">
          {/* Client selector (shared between modes) */}
          <Field label="업체" required error={errors['client']}>
            <div className="relative">
              <input
                ref={clientInputRef}
                value={clientId ? selectedClient?.name ?? '' : clientSearch}
                onChange={(e) => {
                  setClientSearch(e.target.value)
                  setClientId(null)
                  setClientDropdownOpen(true)
                }}
                onFocus={() => setClientDropdownOpen(true)}
                placeholder="업체명 또는 사업자번호 검색"
                className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
              />
              {clientId && (
                <button
                  onClick={() => {
                    setClientId(null)
                    setClientSearch('')
                    clientInputRef.current?.focus()
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                </button>
              )}
              {isClientDropdownOpen && !clientId && (
                <div
                  ref={dropdownRef}
                  className="absolute left-0 right-0 top-full mt-1 max-h-40 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg z-50"
                >
                  {filteredClients.length === 0 ? (
                    <div className="px-3 py-2 text-[13px] text-[var(--color-text-tertiary)]">
                      검색 결과 없음
                    </div>
                  ) : (
                    filteredClients.slice(0, 30).map((client) => (
                      <button
                        key={client.id}
                        onClick={() => {
                          setClientId(client.id)
                          setClientSearch('')
                          setClientDropdownOpen(false)
                        }}
                        className="flex items-center justify-between w-full px-3 py-1.5 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-row-hover)] transition-colors"
                      >
                        <span className="font-medium">{client.name}</span>
                        {client.bizNo && (
                          <span className="text-xs text-[var(--color-text-tertiary)] tabular-nums">{client.bizNo}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </Field>

          {/* Shared: assignee + taxYear */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="담당자">
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
              >
                <option value="">미지정</option>
                {users.map((user) => (
                  <option key={user.id} value={user.name}>{user.name}</option>
                ))}
              </select>
            </Field>

            <Field label="과세연도" error={errors['taxYear']}>
              <input
                value={taxYear}
                onChange={(e) => setTaxYear(e.target.value)}
                placeholder="2026"
                className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)] tabular-nums"
              />
            </Field>
          </div>

          {mode === 'batch' ? (
            <>
              {/* Batch mode: tax type checkboxes */}
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-tertiary)] mb-2">
                  생성할 세목 선택 <span className="text-[var(--color-error)]">*</span>
                </label>
                <div className="space-y-1.5">
                  {batchItems.map((item, idx) => (
                    <label
                      key={item.taxType}
                      className={cn(
                        'flex items-center gap-2.5 px-3 py-2 rounded-md border cursor-pointer transition-all',
                        item.checked
                          ? 'border-[var(--color-brand-accent)] bg-[var(--color-selection-bg)]'
                          : 'border-[var(--color-border)] hover:bg-[var(--color-row-hover)]',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => {
                          const next = batchItems.map((b, i) =>
                            i === idx ? { taxType: b.taxType, label: b.label, checked: e.target.checked } : b
                          )
                          setBatchItems(next)
                        }}
                        className="w-3.5 h-3.5 rounded accent-[var(--color-brand-accent)]"
                      />
                      <span className="text-xs font-medium text-[var(--color-text-primary)]">
                        {item.label}
                      </span>
                      <span className="text-xs text-[var(--color-text-tertiary)] ml-auto">
                        마감일 자동계산
                      </span>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setBatchItems(batchItems.map(b => ({ ...b, checked: true })))}
                  className="mt-2 text-xs text-[var(--color-brand-accent)] hover:underline"
                >
                  전체 선택
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Single mode: detailed form */}
              <Field label="업무유형" required>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as WorkType)}
                  className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
                >
                  {Object.entries(WORK_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </Field>

              <Field label="세목">
                <select
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as TaxType | '')}
                  className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
                >
                  <option value="">선택 안함</option>
                  {Object.entries(TAX_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </Field>

              <Field label="마감일">
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
                />
              </Field>

              <Field label="태그">
                <input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="쉼표로 구분 (예: 긴급, 1차검토)"
                  className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
                />
              </Field>

              <Field label="메모">
                <textarea
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  rows={3}
                  className="w-full px-2 py-1.5 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)] resize-none"
                />
              </Field>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            onClick={handleClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] transition-colors"
          >
            취소
          </button>
          {mode === 'batch' ? (
            <button
              onClick={handleBatchSubmit}
              disabled={batchSubmitting}
              className={cn(
                'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
                'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50',
              )}
            >
              {batchSubmitting ? '생성 중...' : `${batchItems.filter(b => b.checked).length}건 일괄 생성`}
            </button>
          ) : (
            <>
              <button
                onClick={handleSubmitAndContinue}
                disabled={submitting}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:bg-[var(--color-surface-sunken)] transition-colors disabled:opacity-50"
              >
                생성 후 계속
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className={cn(
                  'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
                  'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50',
                )}
              >
                {submitting ? '생성 중...' : '생성'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[var(--color-text-tertiary)] mb-1">
        {label}
        {required && <span className="text-[var(--color-error)] ml-0.5">*</span>}
      </label>
      {children}
      {error && (
        <p className="mt-0.5 text-xs text-[var(--color-error)]">{error}</p>
      )}
    </div>
  )
}
