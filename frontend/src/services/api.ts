import axios from 'axios'

const API_BASE_URL = '/api/v1'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refresh_token: refreshToken,
          })
          
          const { access_token, refresh_token } = response.data
          localStorage.setItem('access_token', access_token)
          localStorage.setItem('refresh_token', refresh_token)
          
          originalRequest.headers.Authorization = `Bearer ${access_token}`
          return api(originalRequest)
        } catch {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          window.location.href = '/login'
        }
      }
    }
    
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (data: { email: string; password: string; full_name: string }) =>
    api.post('/auth/register', data),
  
  login: (email: string, password: string) => {
    const formData = new FormData()
    formData.append('username', email)
    formData.append('password', password)
    return api.post('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
  },
  
  getMe: () => api.get('/auth/me'),
  
  updateMe: (data: { full_name?: string; avatar_url?: string }) =>
    api.put('/auth/me', null, { params: data }),
}

// Accounts API
export const accountsAPI = {
  getAll: () => api.get('/accounts/'),
  
  getSummary: () => api.get('/accounts/summary'),
  
  connectMeta: () => api.get('/accounts/connect/meta'),
  
  connectTwitter: () => api.get('/accounts/connect/twitter'),
  
  metaCallback: (code: string, state: string) =>
    api.get('/accounts/callback/meta', { params: { code, state } }),
  
  twitterCallback: (code: string, state: string) =>
    api.get('/accounts/callback/twitter', { params: { code, state } }),
  
  disconnect: (accountId: string) => api.delete(`/accounts/${accountId}`),
}

// Posts API
export const postsAPI = {
  getAll: (params?: { page?: number; per_page?: number; status?: string; platform?: string }) =>
    api.get('/posts/', { params }),
  
  getCalendar: (startDate: string, endDate: string) =>
    api.get('/posts/calendar', { params: { start_date: startDate, end_date: endDate } }),
  
  getOne: (postId: string) => api.get(`/posts/${postId}`),
  
  create: (data: {
    content: string;
    media?: { url: string; type: string }[];
    platforms: string[];
    scheduled_for?: string;
    hashtags?: string[];
  }) => api.post('/posts/', data),
  
  update: (postId: string, data: {
    content?: string;
    media?: { url: string; type: string }[];
    platforms?: string[];
    scheduled_for?: string;
    hashtags?: string[];
  }) => api.put(`/posts/${postId}`, data),
  
  publish: (postId: string) => api.post(`/posts/${postId}/publish`),
  
  delete: (postId: string) => api.delete(`/posts/${postId}`),
  
  uploadMedia: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/posts/upload-media', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

// Analytics API
export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  
  getPostMetrics: (postId: string) => api.get(`/analytics/posts/${postId}/metrics`),
  
  getPlatformAnalytics: (platform: string, period?: string) =>
    api.get(`/analytics/platform/${platform}`, { params: { period } }),
  
  getSummary: () => api.get('/analytics/summary'),
}

export default api


