import { useSyncExternalStore } from 'react'

let count = 0
let listeners: Set<() => void> = new Set()

function notify() { listeners.forEach(l => l()) }

export const globalProcessing = {
  start() { count++; notify() },
  end() { count = Math.max(0, count - 1); notify() },
  get active() { return count > 0 },
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}
function getSnapshot() { return count > 0 }

export function GlobalProcessingBar() {
  const active = useSyncExternalStore(subscribe, getSnapshot)
  if (!active) return null

  return (
    <div className="fixed top-0 left-0 right-0 h-[3px] z-[100] overflow-hidden bg-[var(--color-border)]">
      <div className="h-full bg-[var(--color-brand-accent)] animate-indeterminate-bar" />
    </div>
  )
}
