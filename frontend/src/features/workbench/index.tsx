import { useCallback } from 'react'
import { toast } from 'sonner'
import { GlobalProcessingBar } from './components/GlobalProcessingBar'
import { Header } from './components/Header'
import { DashboardSummary } from './components/DashboardSummary'
import { QuickFilters } from './components/QuickFilters'
import { FilterChips } from './components/FilterChips'
import { StatusTabs } from './components/StatusTabs'
import { StatusBar } from './components/StatusBar'
import { WorkbenchTable } from './components/WorkbenchTable'
import { CommandPalette } from './components/CommandPalette'
import { SearchOverlay } from './components/SearchOverlay'
import { CreateWorkItemDialog } from './components/CreateWorkItemDialog'
import { ExportDialog } from './components/ExportDialog'
import { LoadingOverlay } from './components/LoadingOverlay'
import { DeletedItemsPanel } from './components/DeletedItemsPanel'
import { ConflictDialog } from './components/ConflictDialog'
import { BulkImportDialog } from '@/features/bulk-import/components/BulkImportDialog'
import { AuditDrawer } from '@/features/audit/components/AuditDrawer'
import { RecentChangesPanel } from '@/features/audit/components/RecentChangesPanel'
import { ClientFocusView } from '@/features/client/components/ClientFocusView'
import { ClientDialog } from '@/features/client/components/ClientDialog'
import { DeadLetterPanel } from '@/features/admin/components/DeadLetterPanel'
import { useWorkItemIndexLoader } from './hooks/useWorkItemIndex'
import { useDeltaSync } from './hooks/useDeltaSync'
import { useGlobalKeyboard } from './hooks/useGlobalKeyboard'
import { useUIStore } from '@/stores/ui-store'
import { useWorkItemIndex } from '@/stores/work-item-index'
import { api } from '@/shared/lib/api-client'
import type { WorkItemSummary } from '@/shared/types/api'

export function WorkbenchPage() {
  useWorkItemIndexLoader()
  useDeltaSync()
  useGlobalKeyboard()
  const isBulkImportOpen = useUIStore((s) => s.isBulkImportOpen)
  const toggleBulkImport = useUIStore((s) => s.toggleBulkImport)
  const conflictData = useUIStore((s) => s.conflictData)
  const setConflictData = useUIStore((s) => s.setConflictData)
  const isRecentChangesOpen = useUIStore((s) => s.isRecentChangesOpen)
  const setRecentChangesOpen = useUIStore((s) => s.setRecentChangesOpen)
  const isClientDialogOpen = useUIStore((s) => s.isClientDialogOpen)
  const toggleClientDialog = useUIStore((s) => s.toggleClientDialog)
  const isDeadLetterPanelOpen = useUIStore((s) => s.isDeadLetterPanelOpen)
  const toggleDeadLetterPanel = useUIStore((s) => s.toggleDeadLetterPanel)

  const handleConflictResolve = useCallback(async (resolution: 'mine' | 'server' | Record<string, string>) => {
    if (!conflictData) return
    const { itemId, serverItem, myChanges } = conflictData

    if (resolution === 'server') {
      // Accept server values
      useWorkItemIndex.getState().updateItem(serverItem)
      toast.info('서버 값을 적용했습니다')
    } else if (resolution === 'mine') {
      // Retry with server's current version
      try {
        api.setEtag(`/work-items/${itemId}`, `"${serverItem.version}"`)
        api.setEtag(`/work-items/${itemId}/status`, `"${serverItem.version}"`)

        const { status: statusChange, ...fieldChanges } = myChanges
        let result: WorkItemSummary | undefined

        if ('status' in myChanges) {
          result = await api.patch<WorkItemSummary>(
            `/work-items/${itemId}/status`,
            { status: statusChange },
          )
        }
        if (Object.keys(fieldChanges).length > 0) {
          if (result) api.setEtag(`/work-items/${itemId}`, `"${result.version}"`)
          result = await api.patch<WorkItemSummary>(
            `/work-items/${itemId}`,
            { fields: fieldChanges },
          )
        }
        if (result) {
          useWorkItemIndex.getState().updateItem(result)
        }
        toast.success('내 변경을 적용했습니다')
      } catch {
        toast.error('재시도 실패. 새로고침해주세요')
      }
    } else {
      // Per-field merge: resolution is Record<string, string>
      try {
        api.setEtag(`/work-items/${itemId}`, `"${serverItem.version}"`)
        const mergedFields: Record<string, unknown> = {}
        for (const [fieldName, value] of Object.entries(resolution)) {
          mergedFields[fieldName] = value
        }

        const { status: statusChange, ...fieldChanges } = mergedFields
        let result: WorkItemSummary | undefined

        if ('status' in mergedFields) {
          api.setEtag(`/work-items/${itemId}/status`, `"${serverItem.version}"`)
          result = await api.patch<WorkItemSummary>(
            `/work-items/${itemId}/status`,
            { status: statusChange },
          )
        }
        if (Object.keys(fieldChanges).length > 0) {
          if (result) api.setEtag(`/work-items/${itemId}`, `"${result.version}"`)
          result = await api.patch<WorkItemSummary>(
            `/work-items/${itemId}`,
            { fields: fieldChanges },
          )
        }
        if (result) {
          useWorkItemIndex.getState().updateItem(result)
        }
        toast.success('병합 결과를 적용했습니다')
      } catch {
        toast.error('병합 실패. 새로고침해주세요')
      }
    }
    setConflictData(null)
  }, [conflictData, setConflictData])

  return (
    <div className="flex flex-col h-screen bg-[var(--color-surface)]">
      <GlobalProcessingBar />
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:p-2 focus:bg-[var(--color-brand-accent)] focus:text-white focus:rounded-md focus:left-2 focus:top-2">
        메인 콘텐츠로 건너뛰기
      </a>
      <Header />
      <DashboardSummary />

      {/* Client focus view (shown when a client is focused) */}
      <ClientFocusView />

      {/* Toolbar: Quick Filters */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface-raised)]">
        <QuickFilters />
      </div>
      <FilterChips />

      <DeletedItemsPanel />
      <StatusTabs />

      <main id="main-content" className="flex-1 overflow-hidden bg-[var(--color-surface-raised)] flex flex-col relative">
        <WorkbenchTable />
        <LoadingOverlay />
      </main>

      <StatusBar />

      {/* Overlays */}
      <CreateWorkItemDialog />
      <ExportDialog />
      <BulkImportDialog open={isBulkImportOpen} onClose={toggleBulkImport} />
      <AuditDrawer />
      <CommandPalette />
      <SearchOverlay />
      <RecentChangesPanel open={isRecentChangesOpen} onClose={() => setRecentChangesOpen(false)} />
      <ClientDialog isOpen={isClientDialogOpen} onClose={toggleClientDialog} />
      <DeadLetterPanel open={isDeadLetterPanelOpen} onClose={toggleDeadLetterPanel} />
      <ConflictDialog
        isOpen={!!conflictData}
        conflicts={conflictData?.conflicts ?? []}
        onResolve={handleConflictResolve}
        onCancel={() => {
          // Rollback to server state on cancel
          if (conflictData) {
            useWorkItemIndex.getState().updateItem(conflictData.serverItem)
          }
          setConflictData(null)
        }}
      />

      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {/* Status announcements are handled by sonner toasts */}
      </div>
    </div>
  )
}
