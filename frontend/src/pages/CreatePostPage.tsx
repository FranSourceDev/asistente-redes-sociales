import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePostsStore } from '@/store/postsStore'
import { accountsAPI, postsAPI } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Instagram,
  Facebook,
  Twitter,
  Image as ImageIcon,
  X,
  Calendar,
  Send,
  Save,
  ArrowLeft,
  Hash,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConnectedAccount {
  platform: string
  username: string
  profile_picture_url?: string
  is_connected: boolean
}

const platformConfig = {
  instagram: {
    icon: Instagram,
    name: 'Instagram',
    maxLength: 2200,
    bgClass: 'gradient-instagram',
    checkClass: 'bg-pink-500',
  },
  facebook: {
    icon: Facebook,
    name: 'Facebook',
    maxLength: 63206,
    bgClass: 'bg-facebook',
    checkClass: 'bg-blue-500',
  },
  twitter: {
    icon: Twitter,
    name: 'X (Twitter)',
    maxLength: 280,
    bgClass: 'bg-black border border-white/20',
    checkClass: 'bg-white',
  },
}

export default function CreatePostPage() {
  const { id } = useParams()
  const isEditing = !!id
  const navigate = useNavigate()
  
  const { currentPost, fetchPost, createPost, updatePost, publishPost, clearCurrentPost } = usePostsStore()
  
  const [content, setContent] = useState('')
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [hashtags, setHashtags] = useState<string[]>([])
  const [hashtagInput, setHashtagInput] = useState('')
  const [scheduledFor, setScheduledFor] = useState('')
  const [mediaFiles, setMediaFiles] = useState<{ url: string; type: string }[]>([])
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  
  useEffect(() => {
    fetchConnectedAccounts()
    if (isEditing) {
      fetchPost(id)
    }
    return () => clearCurrentPost()
  }, [id])
  
  useEffect(() => {
    if (currentPost && isEditing) {
      setContent(currentPost.content)
      setSelectedPlatforms(currentPost.platforms)
      setHashtags(currentPost.hashtags)
      setScheduledFor(currentPost.scheduled_for ? currentPost.scheduled_for.slice(0, 16) : '')
      setMediaFiles(currentPost.media)
    }
  }, [currentPost])
  
  const fetchConnectedAccounts = async () => {
    try {
      const response = await accountsAPI.getSummary()
      setConnectedAccounts(response.data)
    } catch (error) {
      console.error('Error fetching accounts:', error)
    }
  }
  
  const togglePlatform = (platform: string) => {
    setSelectedPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    )
  }
  
  const addHashtag = () => {
    const tag = hashtagInput.trim().replace(/^#/, '')
    if (tag && !hashtags.includes(tag)) {
      setHashtags([...hashtags, tag])
    }
    setHashtagInput('')
  }
  
  const removeHashtag = (tag: string) => {
    setHashtags(hashtags.filter(t => t !== tag))
  }
  
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    
    setIsLoading(true)
    try {
      for (const file of Array.from(files)) {
        const response = await postsAPI.uploadMedia(file)
        setMediaFiles(prev => [...prev, {
          url: response.data.url,
          type: response.data.type,
        }])
      }
    } catch (error) {
      console.error('Error uploading media:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  const removeMedia = (index: number) => {
    setMediaFiles(prev => prev.filter((_, i) => i !== index))
  }
  
  const handleSave = async (publish: boolean = false) => {
    if (!content.trim() || selectedPlatforms.length === 0) {
      alert('Por favor, escribe contenido y selecciona al menos una plataforma')
      return
    }
    
    setIsSaving(true)
    try {
      const postData = {
        content,
        platforms: selectedPlatforms,
        hashtags,
        media: mediaFiles,
        scheduled_for: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
      }
      
      let savedPost
      if (isEditing) {
        await updatePost(id, postData)
        savedPost = { id }
      } else {
        savedPost = await createPost(postData)
      }
      
      if (publish) {
        await publishPost(savedPost.id)
      }
      
      navigate('/posts')
    } catch (error) {
      console.error('Error saving post:', error)
    } finally {
      setIsSaving(false)
    }
  }
  
  const getCharacterCount = () => {
    const minLimit = Math.min(
      ...selectedPlatforms.map(p => platformConfig[p as keyof typeof platformConfig]?.maxLength || 2200)
    )
    return { current: content.length, limit: minLimit }
  }
  
  const charCount = getCharacterCount()
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/posts')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isEditing ? 'Editar Post' : 'Crear Post'}
          </h1>
          <p className="text-muted-foreground mt-1">
            Publica en múltiples plataformas a la vez
          </p>
        </div>
      </div>
      
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Editor */}
        <div className="lg:col-span-2 space-y-6">
          {/* Platform selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Selecciona plataformas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {Object.entries(platformConfig).map(([platform, config]) => {
                  const account = connectedAccounts.find(a => a.platform === platform)
                  const isConnected = account?.is_connected
                  const isSelected = selectedPlatforms.includes(platform)
                  const Icon = config.icon
                  
                  return (
                    <button
                      key={platform}
                      onClick={() => isConnected && togglePlatform(platform)}
                      disabled={!isConnected}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all duration-200",
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50",
                        !isConnected && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <div className={cn("p-2 rounded-lg", config.bgClass)}>
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <div className="text-left">
                        <p className="font-medium">{config.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {isConnected ? account?.username : 'No conectado'}
                        </p>
                      </div>
                      {isSelected && (
                        <div className={cn("ml-2 w-5 h-5 rounded-full flex items-center justify-center", config.checkClass)}>
                          <span className="text-white text-xs">✓</span>
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
          
          {/* Content editor */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Contenido</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Textarea
                  placeholder="¿Qué quieres compartir?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[200px] text-base"
                />
                <div className="flex justify-between mt-2 text-sm">
                  <span className="text-muted-foreground">
                    {charCount.current} / {charCount.limit} caracteres
                  </span>
                  {charCount.current > charCount.limit && (
                    <span className="text-destructive">
                      Excede el límite para alguna plataforma
                    </span>
                  )}
                </div>
              </div>
              
              {/* Hashtags */}
              <div>
                <Label className="mb-2 block">Hashtags</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Añadir hashtag"
                      value={hashtagInput}
                      onChange={(e) => setHashtagInput(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addHashtag())}
                      className="pl-10"
                    />
                  </div>
                  <Button type="button" variant="secondary" onClick={addHashtag}>
                    Añadir
                  </Button>
                </div>
                {hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm"
                      >
                        #{tag}
                        <button
                          onClick={() => removeHashtag(tag)}
                          className="hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Media upload */}
              <div>
                <Label className="mb-2 block">Multimedia</Label>
                <div className="flex flex-wrap gap-3">
                  {mediaFiles.map((media, index) => (
                    <div key={index} className="relative w-24 h-24 rounded-lg overflow-hidden bg-secondary">
                      <img
                        src={media.url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => removeMedia(index)}
                        className="absolute top-1 right-1 p-1 bg-black/50 rounded-full hover:bg-black/70"
                      >
                        <X className="h-3 w-3 text-white" />
                      </button>
                    </div>
                  ))}
                  <label className="w-24 h-24 rounded-lg border-2 border-dashed border-border hover:border-primary/50 flex flex-col items-center justify-center cursor-pointer transition-colors">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground mt-1">Añadir</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={handleMediaUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Sidebar */}
        <div className="space-y-6">
          {/* Schedule */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Programar
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                min={new Date().toISOString().slice(0, 16)}
              />
              {scheduledFor && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => setScheduledFor('')}
                >
                  Eliminar programación
                </Button>
              )}
            </CardContent>
          </Card>
          
          {/* Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Vista previa</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                {mediaFiles.length > 0 && (
                  <div className="mb-3 rounded-lg overflow-hidden">
                    <img
                      src={mediaFiles[0].url}
                      alt=""
                      className="w-full h-32 object-cover"
                    />
                  </div>
                )}
                <p className="text-sm whitespace-pre-wrap">
                  {content || 'Tu contenido aparecerá aquí...'}
                </p>
                {hashtags.length > 0 && (
                  <p className="text-sm text-primary mt-2">
                    {hashtags.map(t => `#${t}`).join(' ')}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          
          {/* Actions */}
          <div className="space-y-3">
            <Button
              className="w-full gap-2"
              onClick={() => handleSave(true)}
              disabled={isSaving || selectedPlatforms.length === 0}
            >
              <Send className="h-4 w-4" />
              {scheduledFor ? 'Programar' : 'Publicar ahora'}
            </Button>
            <Button
              variant="secondary"
              className="w-full gap-2"
              onClick={() => handleSave(false)}
              disabled={isSaving}
            >
              <Save className="h-4 w-4" />
              Guardar borrador
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}


