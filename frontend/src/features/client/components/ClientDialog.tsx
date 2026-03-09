import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/cn'
import { api } from '@/shared/lib/api-client'
import type { Client, ClientTier, ClientType } from '@/shared/types/api'

interface ClientDialogProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: (client: Client) => void
}

const BIZNO_PATTERN = /^\d{3}-\d{2}-\d{5}$/

export function ClientDialog({ isOpen, onClose, onCreated }: ClientDialogProps) {
  const [name, setName] = useState('')
  const [bizNo, setBizNo] = useState('')
  const [type, setType] = useState<ClientType>('INDIVIDUAL')
  const [tier, setTier] = useState<ClientTier>('BASIC')
  const [ceoName, setCeoName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = useCallback(() => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs['name'] = '업체명을 입력하세요'
    if (type === 'CORPORATE' && bizNo && !BIZNO_PATTERN.test(bizNo)) {
      errs['bizNo'] = '형식: ###-##-#####'
    }
    if (type === 'CORPORATE' && !bizNo) {
      errs['bizNo'] = '법인은 사업자번호 필수'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }, [name, bizNo, type])

  const handleSubmit = useCallback(async () => {
    if (!validate()) return
    setSubmitting(true)
    try {
      const result = await api.post<Client>('/clients', {
        name: name.trim(),
        bizNo: bizNo || null,
        type,
        tier,
        ceoName: ceoName || null,
      })
      toast.success('고객사 등록 완료')
      onCreated?.(result)
      onClose()
      // Reset
      setName('')
      setBizNo('')
      setType('INDIVIDUAL')
      setTier('BASIC')
      setCeoName('')
    } catch {
      toast.error('등록 실패')
    } finally {
      setSubmitting(false)
    }
  }, [name, bizNo, type, tier, ceoName, validate, onClose, onCreated])

  // Auto-format bizNo
  function handleBizNoChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 10)
    let formatted = digits
    if (digits.length > 3) formatted = digits.slice(0, 3) + '-' + digits.slice(3)
    if (digits.length > 5) formatted = digits.slice(0, 3) + '-' + digits.slice(3, 5) + '-' + digits.slice(5)
    setBizNo(formatted)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-[420px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)]">
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">고객사 등록</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--color-surface-sunken)] text-[var(--color-text-tertiary)]">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 3L11 11M11 3L3 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <Field label="업체명" required error={errors['name']}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
            />
          </Field>

          <Field label="유형" required>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ClientType)}
              className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
            >
              <option value="INDIVIDUAL">개인</option>
              <option value="CORPORATE">법인</option>
            </select>
          </Field>

          <Field label="사업자번호" required={type === 'CORPORATE'} error={errors['bizNo']}>
            <input
              value={bizNo}
              onChange={(e) => handleBizNoChange(e.target.value)}
              placeholder="000-00-00000"
              className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)] tabular-nums"
            />
          </Field>

          <Field label="등급">
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as ClientTier)}
              className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none"
            >
              <option value="BASIC">Basic</option>
              <option value="PREMIUM">Premium</option>
              <option value="VIP">VIP</option>
            </select>
          </Field>

          <Field label="대표자명">
            <input
              value={ceoName}
              onChange={(e) => setCeoName(e.target.value)}
              className="w-full h-8 px-2 text-xs rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
            />
          </Field>

          {type === 'CORPORATE' && !bizNo && (
            <div className="flex items-center gap-1.5 text-[13px] text-[var(--color-warning)]">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M6 1L11 10H1L6 1Z" stroke="currentColor" strokeWidth="1.2" />
                <path d="M6 5V7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="6" cy="8.5" r="0.5" fill="currentColor" />
              </svg>
              법인: 사업자번호(###-##-#####) 필수
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className={cn(
              'px-4 py-1.5 rounded-md text-xs font-medium text-white transition-colors',
              'bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50',
            )}
          >
            {submitting ? '등록 중...' : '등록'}
          </button>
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
