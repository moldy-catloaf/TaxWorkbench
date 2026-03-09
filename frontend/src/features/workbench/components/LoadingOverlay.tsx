import { useEffect, useState } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'

export function LoadingOverlay() {
  const isLoading = useWorkItemIndex((s) => s.isLoading)
  const loadedCount = useWorkItemIndex((s) => s.loadedCount)
  const totalExpected = useWorkItemIndex((s) => s.totalExpected)
  const isComplete = useWorkItemIndex((s) => s.isComplete)
  const [visible, setVisible] = useState(false)
  const [fadeOut, setFadeOut] = useState(false)

  // Show/hide
  useEffect(() => {
    if (isLoading) {
      setVisible(true)
      setFadeOut(false)
    } else if (isComplete && visible) {
      setFadeOut(true)
      const timer = setTimeout(() => {
        setVisible(false)
        setFadeOut(false)
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [isLoading, isComplete, visible])

  if (!visible) return null

  const percentage = totalExpected
    ? Math.min(Math.round((loadedCount / totalExpected) * 100), 100)
    : null

  // 95% 이상이면 "정리 중" 단계 — 숫자가 멈춰 보이는 구간을 자연스럽게 처리
  const isFinalizing = percentage !== null && percentage >= 95

  return (
    <div
      className={`absolute inset-0 z-20 flex items-center justify-center bg-[var(--color-surface)]/60 backdrop-blur-[2px] transition-opacity duration-400 ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4 animate-loading-enter">
        {/* Spinner area */}
        <div className="relative flex items-center justify-center w-20 h-20">
          {isFinalizing ? (
            /* 정리 단계: 바운싱 도트로 전환 */
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-1" />
              <span className="inline-block w-3 h-3 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-2" />
              <span className="inline-block w-3 h-3 rounded-full bg-[var(--color-brand-accent)] animate-sync-dot-3" />
            </div>
          ) : (
            /* 로딩 단계: 회전 스피너 + 퍼센트 */
            <>
              <svg
                className="absolute inset-0 w-20 h-20 animate-spin-slow"
                viewBox="0 0 80 80"
                fill="none"
              >
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  stroke="var(--color-border)"
                  strokeWidth="3"
                />
                <path
                  d="M40 6 A34 34 0 0 1 74 40"
                  stroke="var(--color-brand-accent)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              {percentage !== null && (
                <span className="text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {percentage}%
                </span>
              )}
            </>
          )}
        </div>

        {/* Progress bar */}
        <div className="w-48 h-1.5 rounded-full bg-[var(--color-surface-sunken)] overflow-hidden">
          {isFinalizing ? (
            /* 정리 단계: indeterminate bar */
            <div className="h-full rounded-full bg-[var(--color-brand-accent)] animate-indeterminate-bar" />
          ) : percentage !== null ? (
            <div
              className="h-full rounded-full bg-[var(--color-brand-accent)] transition-[width] duration-700 ease-out"
              style={{ width: `${percentage}%` }}
            />
          ) : (
            <div className="h-full rounded-full bg-[var(--color-brand-accent)] animate-shimmer-bar" />
          )}
        </div>

        {/* Message */}
        <p className="text-xs text-[var(--color-text-secondary)] animate-pulse-subtle">
          {isFinalizing
            ? '데이터 정리 중...'
            : loadedCount > 0
              ? `${loadedCount.toLocaleString()}건 로딩 중...`
              : '데이터를 불러오고 있습니다...'}
        </p>
      </div>
    </div>
  )
}
