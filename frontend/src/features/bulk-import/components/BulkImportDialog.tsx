import { useState, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/cn'
import { api, ApiError } from '@/shared/lib/api-client'
import { useFocusTrap } from '@/shared/hooks/useFocusTrap'

interface BulkImportDialogProps {
  open: boolean
  onClose: () => void
}

type Step = 'upload' | 'mapping' | 'validate' | 'progress'

interface ParsedData {
  headers: string[]
  rows: string[][]
}

interface ColumnMapping {
  [fileCol: string]: string // fileCol -> system field
}

interface ValidationResult {
  totalRequested: number
  successCount: number
  failedCount: number
  errors: { row: number; field: string; message: string }[]
}

const SYSTEM_FIELDS = [
  { value: '', label: '(무시)' },
  { value: 'clientName', label: '업체명' },
  { value: 'bizNo', label: '사업자번호' },
  { value: 'type', label: '업무유형' },
  { value: 'taxType', label: '세목' },
  { value: 'taxYear', label: '과세연도' },
  { value: 'assignee', label: '담당자' },
  { value: 'dueDate', label: '마감일' },
  { value: 'status', label: '상태' },
  { value: 'priority', label: '우선순위' },
  { value: 'tags', label: '태그' },
  { value: 'memo', label: '메모' },
]

const HEADER_SYNONYMS: Record<string, string> = {
  '거래처명': 'clientName', '업체명': 'clientName', '거래처': 'clientName', 'client': 'clientName',
  '사업자번호': 'bizNo', 'bizno': 'bizNo',
  '업무구분': 'type', '업무유형': 'type', 'type': 'type',
  '세목': 'taxType', 'taxtype': 'taxType',
  '과세연도': 'taxYear', '연도': 'taxYear', 'taxyear': 'taxYear',
  '담당자': 'assignee', '담당': 'assignee', 'assignee': 'assignee',
  '마감일': 'dueDate', '기한': 'dueDate', 'duedate': 'dueDate',
  '상태': 'status', 'status': 'status',
  '우선순위': 'priority', 'priority': 'priority',
  '태그': 'tags', 'tags': 'tags',
  '메모': 'memo', '비고': 'memo', 'memo': 'memo',
}

function guessMapping(header: string): string {
  const lower = header.toLowerCase().trim()
  return HEADER_SYNONYMS[lower] ?? HEADER_SYNONYMS[header.trim()] ?? ''
}

function parseCSV(text: string): ParsedData {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length === 0) return { headers: [], rows: [] }
  const headers = lines[0]!.split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  const rows = lines.slice(1).map((line) =>
    line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')),
  )
  return { headers, rows }
}

function generateTemplate(): void {
  const headers = ['업체명', '사업자번호', '업무유형', '세목', '과세연도', '담당자', '마감일', '우선순위', '태그', '메모']
  const example = ['(주)한빛테크', '123-45-67890', 'FILING', 'CORPORATE_TAX', '2026', 'kimtax', '2026-03-31', 'NORMAL', 'VIP', '특이사항']
  const csv = [headers.join(','), example.join(',')].join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'bulk-import-template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export function BulkImportDialog({ open, onClose }: BulkImportDialogProps) {
  const [step, setStep] = useState<Step>('upload')
  const [parsed, setParsed] = useState<ParsedData | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [showErrors, setShowErrors] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const reset = useCallback(() => {
    setStep('upload')
    setParsed(null)
    setMapping({})
    setValidationResult(null)
    setImporting(false)
    setProgress({ done: 0, total: 0 })
    setShowErrors(false)
  }, [])

  const handleClose = useCallback(() => {
    const hadSuccess = validationResult && validationResult.successCount > 0
    reset()
    onClose()
    if (hadSuccess) {
      window.location.reload()
    }
  }, [reset, onClose, validationResult])

  const handleFile = useCallback((file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      const data = parseCSV(text)
      if (data.headers.length === 0) {
        toast.error('파일을 읽을 수 없습니다')
        return
      }
      setParsed(data)
      // Auto-map columns
      const autoMap: ColumnMapping = {}
      data.headers.forEach((h) => {
        autoMap[h] = guessMapping(h)
      })
      setMapping(autoMap)
      setStep('mapping')
    }
    reader.readAsText(file, 'UTF-8')
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile],
  )

  const handleValidateAndImport = useCallback(
    async (_excludeErrors: boolean) => {
      if (!parsed) return
      setImporting(true)
      setStep('progress')

      // Build mapped items
      const items = parsed.rows.map((row) => {
        const item: Record<string, unknown> = {}
        parsed.headers.forEach((h, i) => {
          const field = mapping[h]
          if (field && row[i]) {
            item[field] = row[i]
          }
        })
        return item
      })

      const CHUNK = 1000
      const total = items.length
      setProgress({ done: 0, total })

      let totalSuccess = 0
      let totalFailed = 0
      const allErrors: ValidationResult['errors'] = []

      for (let i = 0; i < total; i += CHUNK) {
        const chunk = items.slice(i, i + CHUNK)
        try {
          const result = await api.post<ValidationResult>('/work-items/bulk', chunk)
          totalSuccess += result.successCount
          totalFailed += result.failedCount
          allErrors.push(...result.errors.map((e) => ({ ...e, row: e.row + i })))
        } catch (err) {
          totalFailed += chunk.length
          const detail = err instanceof ApiError && err.problem
            ? (err.problem.detail ?? err.problem.title ?? `HTTP ${err.status}`)
            : err instanceof Error ? err.message : '알 수 없는 오류'
          allErrors.push({ row: i + 1, field: 'API', message: detail })
        }
        setProgress({ done: Math.min(i + CHUNK, total), total })
      }

      setValidationResult({
        totalRequested: total,
        successCount: totalSuccess,
        failedCount: totalFailed,
        errors: allErrors,
      })
      setImporting(false)
      if (allErrors.length > 0) setShowErrors(true)

      if (totalSuccess > 0 && totalFailed === 0) {
        toast.success(`${totalSuccess}건 등록 완료`)
      } else if (totalSuccess > 0 && totalFailed > 0) {
        const firstErr = allErrors[0]
        const errDetail = firstErr ? `: ${firstErr.message}` : ''
        toast.warning(`${totalSuccess}건 성공, ${totalFailed}건 실패${errDetail}`, { duration: 8000 })
      } else if (totalFailed > 0) {
        const firstErr = allErrors[0]
        const errDetail = firstErr ? `: ${firstErr.message}` : ''
        toast.error(`${totalFailed}건 실패${errDetail}`, { duration: 8000 })
      }
    },
    [parsed, mapping],
  )

  const dialogRef = useFocusTrap(open)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-label="대량 업무 등록" ref={dialogRef}>
      <div className="absolute inset-0 bg-black/40" onClick={handleClose} />
      <div className="relative max-w-[560px] w-full max-h-[85vh] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
            {step === 'upload' && '대량 업무 등록'}
            {step === 'mapping' && '컬럼 매핑 확인'}
            {step === 'validate' && '검증 결과'}
            {step === 'progress' && (importing ? '등록 중...' : '등록 완료')}
          </h2>
          <div className="flex items-center gap-3">
            {parsed && (
              <span className="text-xs text-[var(--color-text-tertiary)] tabular-nums">
                {parsed.rows.length}건
              </span>
            )}
            <button onClick={handleClose} className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>

        {/* Step 1: Upload */}
        {step === 'upload' && (
          <div className="px-5 py-6">
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[var(--color-border)] hover:border-[var(--color-border-focus)] p-8 cursor-pointer transition-colors"
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-[var(--color-text-tertiary)]">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.5" />
                <polyline points="14,2 14,8 20,8" stroke="currentColor" strokeWidth="1.5" />
                <line x1="12" y1="18" x2="12" y2="12" stroke="currentColor" strokeWidth="1.5" />
                <polyline points="9,15 12,12 15,15" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <p className="text-xs text-[var(--color-text-secondary)]">
                CSV 파일을 여기에 드래그하거나 클릭하여 선택
              </p>
              <p className="text-xs text-[var(--color-text-tertiary)]">
                지원 형식: .csv (UTF-8)
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFile(file)
              }}
            />
            <button
              onClick={generateTemplate}
              className="mt-3 text-[13px] text-[var(--color-text-link)] hover:underline"
            >
              템플릿 다운로드
            </button>
          </div>
        )}

        {/* Step 2: Mapping */}
        {step === 'mapping' && parsed && (
          <div className="px-5 py-4 space-y-4">
            <div className="space-y-2">
              {parsed.headers.map((header) => (
                <div key={header} className="flex items-center gap-2">
                  <span className="w-32 text-xs text-[var(--color-text-secondary)] truncate" title={header}>
                    "{header}"
                  </span>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-[var(--color-text-tertiary)] shrink-0">
                    <path d="M3 7h8M8 4l3 3-3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <select
                    value={mapping[header] ?? ''}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [header]: e.target.value }))
                    }
                    className="flex-1 h-7 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
                  >
                    {SYSTEM_FIELDS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Preview */}
            <div>
              <p className="text-xs font-medium text-[var(--color-text-tertiary)] mb-1">
                미리보기 (첫 3행)
              </p>
              <div className="overflow-x-auto rounded border border-[var(--color-border)]">
                <table className="text-xs w-full">
                  <thead>
                    <tr className="bg-[var(--color-surface-sunken)]">
                      {parsed.headers.map((h) => (
                        <th key={h} className="px-2 py-1 text-left font-medium text-[var(--color-text-tertiary)]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 3).map((row, i) => (
                      <tr key={i} className="border-t border-[var(--color-border)]">
                        {row.map((cell, j) => (
                          <td key={j} className="px-2 py-1 text-[var(--color-text-secondary)] truncate max-w-[120px]">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setStep('upload')}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] transition-colors"
              >
                이전
              </button>
              <button
                onClick={() => handleValidateAndImport(false)}
                disabled={!Object.values(mapping).some(Boolean)}
                className={cn(
                  'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
                  'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50',
                )}
              >
                등록 시작
              </button>
            </div>
          </div>
        )}

        {/* Step 3/4: Progress + Results */}
        {step === 'progress' && (
          <div className="px-5 py-4 space-y-4">
            {/* Progress bar */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-[var(--color-text-secondary)]">
                  {importing ? '처리 중...' : '완료'}
                </span>
                <span className="text-xs tabular-nums text-[var(--color-text-tertiary)]">
                  {progress.done.toLocaleString()} / {progress.total.toLocaleString()}건
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--color-surface-sunken)] overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    importing ? 'bg-[var(--color-brand-accent)]' : 'bg-[var(--color-status-done)]',
                  )}
                  style={{ width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* Results */}
            {validationResult && !importing && (
              <div className="space-y-2">
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-[var(--color-status-done)]">
                    성공: {validationResult.successCount.toLocaleString()}건
                  </span>
                  {validationResult.failedCount > 0 && (
                    <span className="text-[var(--color-error)]">
                      실패: {validationResult.failedCount.toLocaleString()}건
                    </span>
                  )}
                </div>

                {validationResult.errors.length > 0 && (
                  <div>
                    <button
                      onClick={() => setShowErrors(!showErrors)}
                      className="text-[13px] text-[var(--color-text-link)] hover:underline"
                    >
                      {showErrors ? '오류 숨기기' : `오류 상세 보기 (${validationResult.errors.length}건)`}
                    </button>
                    {showErrors && (
                      <div className="mt-2 max-h-40 overflow-y-auto rounded border border-[var(--color-border)]">
                        <table className="text-xs w-full">
                          <thead>
                            <tr className="bg-[var(--color-surface-sunken)] sticky top-0">
                              <th className="px-2 py-1 text-left font-medium text-[var(--color-text-tertiary)]">행</th>
                              <th className="px-2 py-1 text-left font-medium text-[var(--color-text-tertiary)]">필드</th>
                              <th className="px-2 py-1 text-left font-medium text-[var(--color-text-tertiary)]">오류</th>
                            </tr>
                          </thead>
                          <tbody>
                            {validationResult.errors.slice(0, 50).map((err, i) => (
                              <tr key={i} className="border-t border-[var(--color-border)]">
                                <td className="px-2 py-1 tabular-nums text-[var(--color-text-secondary)]">{err.row + 1}</td>
                                <td className="px-2 py-1 text-[var(--color-text-secondary)]">{err.field}</td>
                                <td className="px-2 py-1 text-[var(--color-error)]">{err.message}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            {!importing && (
              <div className="flex items-center justify-end pt-2">
                <button
                  onClick={handleClose}
                  className={cn(
                    'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
                    'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)]',
                  )}
                >
                  닫기
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
