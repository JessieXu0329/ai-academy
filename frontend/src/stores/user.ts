import { defineStore } from 'pinia'
import { authApi } from '../api/backend'

interface UserInfo {
  id: string
  email: string | null
  phone: string | null
  nickname: string | null
  avatar: string | null
  role: string
  isSubscribed: boolean
  subscriptionPlan?: string | null
  subscriptionExpiresAt?: string | null
}

export const useUserStore = defineStore('user', {
  state: () => ({
    user: null as UserInfo | null,
    initialized: false,
    showLoginModal: false,
    showVipModal: false,
    showProfileModal: false,
  }),

  getters: {
    isAuthenticated: (state) => Boolean(state.user),
  },

  actions: {
    openLogin() {
      this.showLoginModal = true
    },

    closeLogin() {
      this.showLoginModal = false
    },

    openVip() {
      this.showVipModal = true
    },

    closeVip() {
      this.showVipModal = false
    },

    openProfile() {
      this.showProfileModal = true
    },

    closeProfile() {
      this.showProfileModal = false
    },
    async fetchUser() {
      try {
        const token = localStorage.getItem('accessToken')
        if (!token) {
          this.initialized = true
          return
        }
        const { data } = await authApi.getMe()
        this.user = data
      } catch {
        this.user = null
      } finally {
        this.initialized = true
      }
    },

    setUser(user: UserInfo | null) {
      this.user = user
      this.initialized = true
    },

    clear() {
      this.user = null
      this.initialized = true
      localStorage.removeItem('accessToken')
      localStorage.removeItem('refreshToken')
    },
  },
})
