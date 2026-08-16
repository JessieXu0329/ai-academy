import axios from 'axios'

const BASE_URL = import.meta.env.VITE_BACKEND_URL ?? ''

export function formatImageUrl(url: string | null | undefined): string {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url
  }
  const cleanPath = url.startsWith('/') ? url : `/${url}`
  
  if (BASE_URL) {
    return `${BASE_URL.replace(/\/$/, '')}${cleanPath}`
  }
  
  if (typeof window !== 'undefined') {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `http://${window.location.hostname}:3000${cleanPath}`
    }
    return `${window.location.origin}${cleanPath}`
  }
  
  return cleanPath
}


export const backendApi = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
})


// Auto-attach JWT token
backendApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auto-refresh on 401 — silently clear stale tokens, don't interrupt browsing
backendApi.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refreshToken = localStorage.getItem('refreshToken')
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${BASE_URL}/api/auth/refresh`, { refreshToken })
          localStorage.setItem('accessToken', data.accessToken)
          localStorage.setItem('refreshToken', data.refreshToken)
          original.headers.Authorization = `Bearer ${data.accessToken}`
          return axios(original)
        } catch {
          // Refresh failed — clear stale tokens, stay on current page
          localStorage.removeItem('accessToken')
          localStorage.removeItem('refreshToken')
        }
      } else {
        // No refresh token — just clear any stale access token
        localStorage.removeItem('accessToken')
      }
    }
    return Promise.reject(error)
  },
)

// ─── Auth API ──────────────────────────────────────────────────

export const authApi = {
  wechatQrConfig: () =>
    backendApi.get('/api/auth/wechat/qr-config'),

  wechatExchange: (code: string) =>
    backendApi.post('/api/auth/wechat/exchange', { code }),

  wechatBindPhone: (bindingToken: string, phone: string, code: string) =>
    backendApi.post('/api/auth/wechat/bind-phone', { bindingToken, phone, code }),

  register: (email: string, password: string, nickname?: string) =>
    backendApi.post('/api/auth/register', { email, password, nickname }),

  login: (email: string, password: string) =>
    backendApi.post('/api/auth/login', { email, password }),

  adminLogin: (username: string, password: string) =>
    backendApi.post('/api/auth/admin/login', { username, password }),

  phoneSendCode: (phone: string) =>
    backendApi.post('/api/auth/phone/send-code', { phone }),

  phoneVerify: (phone: string, code: string) =>
    backendApi.post('/api/auth/phone/verify', { phone, code }),

  getMe: () => backendApi.get('/api/auth/me'),

  updateProfile: (data: { nickname?: string; avatar?: string }) =>
    backendApi.put('/api/auth/profile', data),

  uploadAvatar: (file: File) => {
    const fd = new FormData()
    fd.append('image', file)
    return backendApi.post('/api/upload/avatar', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  submitQuestionnaire: (data: { aiExperienceLevel: string; interests: string[]; dailyTime: string }) =>
    backendApi.post('/api/auth/questionnaire', data),
}

// ─── Admin API ─────────────────────────────────────────────────

export const adminApi = {
  // Tags
  listTags: () => backendApi.get('/api/admin/tags'),
  createTag: (data: { name: string; type: string; icon?: string; description?: string; category?: string; parentId?: string; sortOrder?: number; url?: string }) =>
    backendApi.post('/api/admin/tags', data),
  updateTag: (id: string, data: { name?: string; type?: string; icon?: string; description?: string; category?: string; parentId?: string; sortOrder?: number; url?: string }) =>
    backendApi.put(`/api/admin/tags/${id}`, data),
  reorderTags: (ids: string[]) =>
    backendApi.put('/api/admin/tags/reorder', { ids }),
  deleteTag: (id: string) =>
    backendApi.delete(`/api/admin/tags/${id}`),

  // Tutorials
  listTutorials: () => backendApi.get('/api/admin/tutorials'),
  createTutorial: (data: any) => backendApi.post('/api/admin/tutorials', data),
  updateTutorial: (id: string, data: any) => backendApi.put(`/api/admin/tutorials/${id}`, data),
  reorderTutorials: (ids: string[]) => backendApi.put('/api/admin/tutorials/reorder', { ids }),
  deleteTutorial: (id: string) => backendApi.delete(`/api/admin/tutorials/${id}`),

  reorderKnowledge: (ids: string[]) => backendApi.put('/api/admin/knowledge/reorder', { ids }),

  listSceneGallery: () => backendApi.get('/api/admin/scene-gallery'),
  updateSceneGallery: (images: Array<{ id: string; title: string; url: string; sortOrder?: number }>) =>
    backendApi.put('/api/admin/scene-gallery', { images }),

  // Stats & Users
  getDashboardStats: () => backendApi.get('/api/admin/dashboard-stats'),
  listUsers: () => backendApi.get('/api/admin/users'),
  updateUserRole: (id: string, role: string) => backendApi.put(`/api/admin/users/${id}/role`, { role }),

  uploadImage: (file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData()
    fd.append('image', file)
    return backendApi.post('/api/upload/image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    })
  },
  uploadImages: (files: File[]) => {
    const fd = new FormData()
    files.forEach((f) => fd.append('images', f))
    return backendApi.post('/api/upload/images', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  uploadVideo: (file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData()
    fd.append('video', file)
    return backendApi.post('/api/upload/video', fd, {
      timeout: 0,
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    })
  },
  uploadAudio: (file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData()
    fd.append('audio', file)
    return backendApi.post('/api/upload/audio', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    })
  },

  listPodcasts: () => backendApi.get('/api/admin/podcasts'),
  updatePodcasts: (podcasts: Array<{ id: string; title: string; description: string; audioUrl: string; createdAt?: string; sortOrder?: number }>) =>
    backendApi.put('/api/admin/podcasts', { podcasts }),

  // Live Settings
  getLiveSettings: () => backendApi.get('/api/admin/live-settings'),
  updateLiveSettings: (data: any) => backendApi.post('/api/admin/live-settings', data),

  // Demands & feedback
  listDemands: () => backendApi.get('/api/admin/demands'),
  listFeedback: () => backendApi.get('/api/admin/feedback'),
}

// ─── Live Settings API (Public) ────────────────────────────────
export const liveApi = {
  getSettings: () => backendApi.get('/api/live-settings'),
}

export const sceneGalleryApi = {
  list: () => backendApi.get('/api/scene-gallery'),
}

export const podcastApi = {
  list: () => backendApi.get('/api/podcasts'),
}


// ─── Tutorials API ─────────────────────────────────────────────

export const tutorialApi = {
  list: (params?: { tag?: string; type?: string; difficulty?: string; q?: string }) =>
    backendApi.get('/api/tutorials', { params }),

  getById: (id: string) => backendApi.get(`/api/tutorials/${id}`),

  getRelated: (id: string) => backendApi.get(`/api/tutorials/${id}/related`),

  submitFeedback: (id: string, result: 'done' | 'stuck') =>
    backendApi.post(`/api/tutorials/${id}/feedback`, { result }),
}

// ─── Tags API ──────────────────────────────────────────────────

export const tagApi = {
  list: (params?: { type?: string }) =>
    backendApi.get('/api/tags', { params }),
}

// ─── Progress API ──────────────────────────────────────────────

export const progressApi = {
  get: () => backendApi.get('/api/progress'),

  start: (tutorialId: string) => backendApi.post('/api/progress/start', { tutorialId }),

  complete: (tutorialId: string) => backendApi.post('/api/progress/complete', { tutorialId }),
}

// ─── Coach API ─────────────────────────────────────────────────

export function coachChatUrl() {
  return `${BASE_URL}/api/coach/chat`
}

// ─── Payment API ───────────────────────────────────────────────

export const paymentApi = {
  createNativeOrder: () =>
    backendApi.post('/api/payment/native/orders'),

  getOrderStatus: (orderId: string) =>
    backendApi.get(`/api/payment/native/orders/${encodeURIComponent(orderId)}`),

  refund: (orderId: string, reason?: string) =>
    backendApi.post('/api/payment/refund', { orderId, reason }),
}

// ─── Tracking ──────────────────────────────────────────────────

export const trackingApi = {
  track: (eventName: string, properties?: Record<string, any>) =>
    backendApi.post('/api/tracking', {
      event_name: eventName,
      properties: properties || {},
      user_id: null,
    }),
}
