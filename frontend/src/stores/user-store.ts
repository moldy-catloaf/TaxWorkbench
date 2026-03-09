import { create } from 'zustand'
import type { User } from '@/shared/types/api'
import { useUIStore } from '@/stores/ui-store'
import { api } from '@/shared/lib/api-client'

/** Seed users - fallback when API is unavailable */
const SEED_USERS: User[] = [
  { id: 1, name: 'kimtax', role: '대표세무사' },
  { id: 2, name: 'parkacct', role: '담당세무사' },
  { id: 3, name: 'leetax', role: '담당세무사' },
  { id: 4, name: 'choirookie', role: '수습세무사' },
]

interface UserState {
  users: User[]
  currentUser: User
  isLoaded: boolean
  setCurrentUser: (user: User) => void
  loadUsers: () => Promise<void>
}

export const useUserStore = create<UserState>((set, get) => ({
  users: SEED_USERS,
  currentUser: SEED_USERS[0]!,
  isLoaded: false,
  setCurrentUser: (currentUser) => {
    set({ currentUser })
    // Reset quickFilter when switching users to avoid empty results
    const uiState = useUIStore.getState()
    if (uiState.filters.quickFilter === 'mine') {
      uiState.setFilters({ quickFilter: null })
    }
  },
  loadUsers: async () => {
    if (get().isLoaded) return
    try {
      const users = await api.get<User[]>('/users')
      if (users && users.length > 0) {
        const currentUser = get().currentUser
        // Try to keep the same user selected if they exist in API response
        const matched = users.find((u) => u.id === currentUser.id) ?? users[0]!
        set({ users, currentUser: matched, isLoaded: true })
      } else {
        set({ isLoaded: true })
      }
    } catch {
      // API unavailable — keep using SEED_USERS (graceful degradation)
      set({ isLoaded: true })
    }
  },
}))

// Auto-load users on store creation
useUserStore.getState().loadUsers()
