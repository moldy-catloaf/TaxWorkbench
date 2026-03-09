import { useEffect, type ReactNode } from 'react'
import { useUIStore } from '@/stores/ui-store'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useUIStore((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement

    if (theme === 'system') {
      root.classList.remove('light', 'dark')
    } else {
      root.classList.remove('light', 'dark')
      root.classList.add(theme)
    }
  }, [theme])

  return <>{children}</>
}
