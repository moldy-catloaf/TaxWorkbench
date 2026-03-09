import { useNotificationStore, type Notification } from '@/stores/notification-store'
import { cn } from '@/shared/lib/cn'

const typeLabels: Record<Notification['type'], string> = {
  overdue: '마감 초과',
  'due-soon': '마감 임박',
  'vip-unassigned': 'VIP 미배정',
  change: '변경 알림',
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative w-11 h-6 rounded-full transition-colors shrink-0',
        checked ? 'bg-[var(--color-brand-accent)]' : 'bg-[var(--color-border-strong)]',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}

export function NotificationSettings() {
  const { settings, updateSettings, setTypeEnabled } = useNotificationStore()

  const handleBrowserToggle = async (enabled: boolean) => {
    if (enabled && 'Notification' in window) {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return
    }
    updateSettings({ browserEnabled: enabled })
  }

  return (
    <div className="p-4 space-y-4">
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">알림 설정</h3>

      <div className="space-y-3">
        <div className="flex items-center justify-between py-1">
          <div>
            <div className="text-sm text-[var(--color-text-primary)]">브라우저 알림</div>
            <div className="text-xs text-[var(--color-text-tertiary)]">데스크톱 푸시 알림</div>
          </div>
          <Toggle checked={settings.browserEnabled} onChange={handleBrowserToggle} />
        </div>

        <div className="flex items-center justify-between py-1">
          <div>
            <div className="text-sm text-[var(--color-text-primary)]">소리</div>
            <div className="text-xs text-[var(--color-text-tertiary)]">알림 수신 시 효과음</div>
          </div>
          <Toggle checked={settings.soundEnabled} onChange={(v) => updateSettings({ soundEnabled: v })} />
        </div>
      </div>

      <div className="border-t border-[var(--color-border)] pt-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-3">
          유형별 알림
        </div>
        <div className="space-y-2.5">
          {(Object.keys(typeLabels) as Notification['type'][]).map((type) => (
            <div key={type} className="flex items-center justify-between py-1">
              <span className="text-sm text-[var(--color-text-secondary)]">{typeLabels[type]}</span>
              <Toggle
                checked={settings.enabledTypes[type]}
                onChange={(v) => setTypeEnabled(type, v)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
