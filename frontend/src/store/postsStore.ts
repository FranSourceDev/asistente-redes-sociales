import { create } from 'zustand'
import { postsAPI } from '@/services/api'

interface Media {
  url: string
  type: 'image' | 'video' | 'carousel'
  thumbnail_url?: string
  alt_text?: string
}

interface PlatformResult {
  platform: string
  success: boolean
  post_id?: string
  post_url?: string
  error_message?: string
  published_at?: string
}

interface Post {
  id: string
  content: string
  media: Media[]
  platforms: string[]
  status: 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed'
  scheduled_for?: string
  platform_results: PlatformResult[]
  hashtags: string[]
  created_at: string
  updated_at: string
  published_at?: string
}

interface PostsState {
  posts: Post[]
  currentPost: Post | null
  calendarPosts: any[]
  total: number
  page: number
  perPage: number
  isLoading: boolean
  error: string | null
  
  fetchPosts: (params?: { page?: number; status?: string; platform?: string }) => Promise<void>
  fetchCalendarPosts: (startDate: string, endDate: string) => Promise<void>
  fetchPost: (postId: string) => Promise<void>
  createPost: (data: any) => Promise<Post>
  updatePost: (postId: string, data: any) => Promise<void>
  publishPost: (postId: string) => Promise<void>
  deletePost: (postId: string) => Promise<void>
  clearCurrentPost: () => void
  clearError: () => void
}

export const usePostsStore = create<PostsState>((set, get) => ({
  posts: [],
  currentPost: null,
  calendarPosts: [],
  total: 0,
  page: 1,
  perPage: 20,
  isLoading: false,
  error: null,
  
  fetchPosts: async (params) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.getAll({
        page: params?.page || get().page,
        per_page: get().perPage,
        status: params?.status,
        platform: params?.platform,
      })
      
      set({
        posts: response.data.posts,
        total: response.data.total,
        page: response.data.page,
        isLoading: false,
      })
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al cargar los posts',
        isLoading: false,
      })
    }
  },
  
  fetchCalendarPosts: async (startDate, endDate) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.getCalendar(startDate, endDate)
      set({
        calendarPosts: response.data,
        isLoading: false,
      })
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al cargar el calendario',
        isLoading: false,
      })
    }
  },
  
  fetchPost: async (postId) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.getOne(postId)
      set({
        currentPost: response.data,
        isLoading: false,
      })
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al cargar el post',
        isLoading: false,
      })
    }
  },
  
  createPost: async (data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.create(data)
      const newPost = response.data
      
      set((state) => ({
        posts: [newPost, ...state.posts],
        total: state.total + 1,
        isLoading: false,
      }))
      
      return newPost
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al crear el post',
        isLoading: false,
      })
      throw error
    }
  },
  
  updatePost: async (postId, data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.update(postId, data)
      const updatedPost = response.data
      
      set((state) => ({
        posts: state.posts.map((p) => (p.id === postId ? updatedPost : p)),
        currentPost: updatedPost,
        isLoading: false,
      }))
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al actualizar el post',
        isLoading: false,
      })
      throw error
    }
  },
  
  publishPost: async (postId) => {
    set({ isLoading: true, error: null })
    try {
      const response = await postsAPI.publish(postId)
      const publishedPost = response.data
      
      set((state) => ({
        posts: state.posts.map((p) => (p.id === postId ? publishedPost : p)),
        currentPost: publishedPost,
        isLoading: false,
      }))
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al publicar el post',
        isLoading: false,
      })
      throw error
    }
  },
  
  deletePost: async (postId) => {
    set({ isLoading: true, error: null })
    try {
      await postsAPI.delete(postId)
      
      set((state) => ({
        posts: state.posts.filter((p) => p.id !== postId),
        total: state.total - 1,
        currentPost: state.currentPost?.id === postId ? null : state.currentPost,
        isLoading: false,
      }))
    } catch (error: any) {
      set({
        error: error.response?.data?.detail || 'Error al eliminar el post',
        isLoading: false,
      })
      throw error
    }
  },
  
  clearCurrentPost: () => set({ currentPost: null }),
  
  clearError: () => set({ error: null }),
}))


