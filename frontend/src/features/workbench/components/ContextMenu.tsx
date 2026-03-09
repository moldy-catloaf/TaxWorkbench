import { useEffect, useRef } from 'react'

interface RowContextMenuProps {
  position: { x: number; y: number }
  onOpenDrawer: () => void
  onCopy: () => void
  onDelete: () => void
  onClose: () => void
}

export function RowContextMenu({
  position, onOpenDrawer, onCopy, onDelete, onClose,
}: RowContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [onClose])

  return (
    <div
      ref={menuRef}
      className="fixed min-w-[180px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-overlay)] shadow-lg py-1 z-50"
      style={{ left: position.x, top: position.y }}
    >
      <button
        className="flex items-center justify-between px-3 py-1.5 text-xs text-[var(--color-text-primary)] cursor-pointer hover:bg-[var(--color-row-hover)] outline-none w-full text-left"
        onClick={onOpenDrawer}
      >
        서랍 열기
        <span className="text-xs text-[var(--color-text-tertiary)] ml-4">Space</span>
      </button>

      <button
        className="flex items-center justify-between px-3 py-1.5 text-xs text-[var(--color-text-primary)] cursor-pointer hover:bg-[var(--color-row-hover)] outline-none w-full text-left"
        onClick={onCopy}
      >
        복사
        <span className="text-xs text-[var(--color-text-tertiary)] ml-4">Ctrl+C</span>
      </button>

      <div className="h-px my-1 bg-[var(--color-border)]" />

      <button
        className="flex items-center justify-between px-3 py-1.5 text-xs text-red-600 cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/20 outline-none w-full text-left"
        onClick={onDelete}
      >
        삭제
        <span className="text-xs text-[var(--color-text-tertiary)] ml-4">Delete</span>
      </button>
    </div>
  )
}
