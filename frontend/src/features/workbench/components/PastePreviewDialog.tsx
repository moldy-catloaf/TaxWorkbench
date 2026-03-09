import type { PasteData } from '../hooks/useClipboardPaste'
import { FIELD_LABELS } from '@/shared/lib/labels'
import { useFocusTrap } from '@/shared/hooks/useFocusTrap'

const fieldLabels = FIELD_LABELS

interface PastePreviewDialogProps {
  data: PasteData
  onApply: () => void
  onCancel: () => void
}

export function PastePreviewDialog({ data, onApply, onCancel }: PastePreviewDialogProps) {
  const focusTrapRef = useFocusTrap(true)
  const fields = new Set<string>()
  for (const u of data.updates) {
    for (const key of Object.keys(u.changes)) {
      fields.add(key)
    }
  }
  const fieldList = Array.from(fields)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onCancel}>
      <div
        ref={focusTrapRef}
        className="max-w-[560px] w-full max-h-[70vh] bg-[var(--color-surface-overlay)] rounded-lg border border-[var(--color-border)] shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--color-border)]">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            붙여넣기 미리보기
          </h3>
          <p className="text-[13px] text-[var(--color-text-tertiary)] mt-0.5">
            {data.updates.length}건의 업무에 {fieldList.length}개 필드를 변경합니다
          </p>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto px-4 py-2">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-left py-1.5 pr-2 text-xs font-semibold text-[var(--color-text-tertiary)] uppercase">
                  업체명
                </th>
                {fieldList.map((f) => (
                  <th
                    key={f}
                    className="text-left py-1.5 px-2 text-xs font-semibold text-[var(--color-text-tertiary)] uppercase"
                  >
                    {fieldLabels[f] ?? f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.updates.map(({ itemId, clientName, changes }) => (
                <tr
                  key={itemId}
                  className="border-b border-[var(--color-border)] last:border-0"
                >
                  <td className="py-1.5 pr-2 text-[var(--color-text-primary)] font-medium truncate max-w-[140px]">
                    {clientName}
                  </td>
                  {fieldList.map((f) => (
                    <td key={f} className="py-1.5 px-2">
                      {f in changes ? (
                        <span className="inline-block rounded px-1.5 py-0.5 bg-[var(--color-success-bg)] text-[var(--color-text-primary)]">
                          {String(changes[f] ?? '-')}
                        </span>
                      ) : (
                        <span className="text-[var(--color-text-tertiary)]">-</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 rounded-md text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-sunken)] transition-colors"
          >
            취소
          </button>
          <button
            onClick={onApply}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] transition-colors"
          >
            {data.updates.length}건 적용
          </button>
        </div>
      </div>
    </div>
  )
}
