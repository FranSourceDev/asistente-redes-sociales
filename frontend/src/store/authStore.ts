import { create } from 'zustand'
import { authAPI } from '@/services/api'

interface User {
  id: string
  email: string
  full_name: string
  role: string
  is_active: boolean
  is_verified: boolean
  avatar_url?: string
  created_at: string
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, fullName: string) => Promise<void>
  logout: () => void
  fetchUser: () => Promise<void>
  clearError: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('access_token'),
  isLoading: false,
  error: null,
  
  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await authAPI.login(email, password)
      const { access_token, refresh_token } = response.data
      
      localStorage.setItem('access_token', access_token)
      localStorage.setItem('refresh_token', refresh_token)
      
      // Fetch user data
      const userResponse = await authAPI.getMe()
      
      set({
        user: userResponse.data,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al iniciar sesión',
        isLoading: false,
      })
      throw error
    }
  },
  
  register: async (email: string, password: string, fullName: string) => {
    set({ isLoading: true, error: null })
    try {
      await authAPI.register({ email, password, full_name: fullName })
      
      // Auto login after registration
      const loginResponse = await authAPI.login(email, password)
      const { access_token, refresh_token } = loginResponse.data
      
      localStorage.setItem('access_token', access_token)
      localStorage.setItem('refresh_token', refresh_token)
      
      const userResponse = await authAPI.getMe()
      
      set({
        user: userResponse.data,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al registrarse',
        isLoading: false,
      })
      throw error
    }
  },
  
  logout: () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    set({
      user: null,
      isAuthenticated: false,
    })
  },
  
  fetchUser: async () => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      set({ isAuthenticated: false })
      return
    }
    
    set({ isLoading: true })
    try {
      const response = await authAPI.getMe()
      set({
        user: response.data,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      })
    }
  },
  
  clearError: () => set({ error: null }),
}))


