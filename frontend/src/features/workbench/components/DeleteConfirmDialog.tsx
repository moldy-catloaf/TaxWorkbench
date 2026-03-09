import * as AlertDialog from '@radix-ui/react-alert-dialog'

interface DeleteConfirmDialogProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title?: string
  description?: string
}

export function DeleteConfirmDialog({
  open, onConfirm, onCancel,
  title = '업무 삭제',
  description = '이 업무를 삭제하시겠습니까? 삭제 항목에서 복원할 수 있습니다.',
}: DeleteConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(v) => { if (!v) onCancel() }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[90vw] max-w-[400px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-overlay)] p-6 shadow-lg">
          <AlertDialog.Title className="text-sm font-semibold text-[var(--color-text-primary)]">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-xs text-[var(--color-text-secondary)]">
            {description}
          </AlertDialog.Description>
          <div className="flex justify-end gap-2 mt-4">
            <AlertDialog.Cancel
              className="px-3 py-1.5 text-xs rounded-md border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-row-hover)]"
              onClick={onCancel}
            >
              취소
            </AlertDialog.Cancel>
            <AlertDialog.Action
              className="px-3 py-1.5 text-xs rounded-md bg-red-600 text-white hover:bg-red-700"
              onClick={onConfirm}
            >
              삭제
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
