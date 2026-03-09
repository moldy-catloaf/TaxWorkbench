import { useRef, useMemo } from 'react'
import { useWorkItemIndex } from '@/stores/work-item-index'

/**
 * Collect unique assignee names from all work items.
 *
 * Subscribes to _v version counter for reactivity,
 * with a memoized key comparison to avoid unnecessary re-renders when
 * the set of assignees hasn't actually changed.
 */
export function useAssigneeList(): string[] {
  const version = useWorkItemIndex((s) => s._v)
  const prevRef = useRef<{ key: string; result: string[] }>({ key: '', result: [] })

  return useMemo(() => {
    const items = useWorkItemIndex.getState().items
    const names = new Set<string>()
    for (const item of items.values()) {
      if (item.assignee) names.add(item.assignee)
    }
    const key = Array.from(names).sort().join('\0')

    if (key !== prevRef.current.key) {
      prevRef.current = {
        key,
        result: key ? key.split('\0') : [],
      }
    }

    return prevRef.current.result
  }, [version])
}
