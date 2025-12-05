import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePostsStore } from '@/store/postsStore'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  PlusCircle,
  Search,
  Filter,
  MoreVertical,
  Edit,
  Trash2,
  Send,
  Instagram,
  Facebook,
  Twitter,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/utils'

const platformIcons: Record<string, React.ComponentType<any>> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ComponentType<any> }> = {
  draft: { label: 'Borrador', color: 'text-muted-foreground', icon: FileText },
  scheduled: { label: 'Programado', color: 'text-yellow-500', icon: Clock },
  publishing: { label: 'Publicando...', color: 'text-blue-500', icon: Clock },
  published: { label: 'Publicado', color: 'text-green-500', icon: CheckCircle },
  failed: { label: 'Fallido', color: 'text-red-500', icon: AlertCircle },
}

export default function PostsPage() {
  const { posts, total, page, isLoading, fetchPosts, publishPost, deletePost } = usePostsStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const navigate = useNavigate()
  
  useEffect(() => {
    fetchPosts({ status: statusFilter || undefined })
  }, [statusFilter])
  
  const filteredPosts = posts.filter(post =>
    post.content.toLowerCase().includes(searchQuery.toLowerCase())
  )
  
  const handlePublish = async (postId: string) => {
    try {
      await publishPost(postId)
    } catch {
      // Error handled in store
    }
    setOpenMenu(null)
  }
  
  const handleDelete = async (postId: string) => {
    if (window.confirm('¿Estás seguro de eliminar este post?')) {
      try {
        await deletePost(postId)
      } catch {
        // Error handled in store
      }
    }
    setOpenMenu(null)
  }
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Posts</h1>
          <p className="text-muted-foreground mt-1">
            Gestiona todos tus posts en un solo lugar
          </p>
        </div>
        <Button onClick={() => navigate('/posts/new')} className="gap-2">
          <PlusCircle className="h-4 w-4" />
          Crear Post
        </Button>
      </div>
      
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar posts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Todos los estados</option>
            <option value="draft">Borradores</option>
            <option value="scheduled">Programados</option>
            <option value="published">Publicados</option>
            <option value="failed">Fallidos</option>
          </select>
        </div>
      </div>
      
      {/* Posts list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-[40vh]">
          <div className="animate-spin text-4xl">⏳</div>
        </div>
      ) : filteredPosts.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No hay posts</h3>
            <p className="text-muted-foreground mt-1">
              Crea tu primer post para comenzar
            </p>
            <Button onClick={() => navigate('/posts/new')} className="mt-4 gap-2">
              <PlusCircle className="h-4 w-4" />
              Crear Post
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post, index) => {
            const status = statusConfig[post.status]
            const StatusIcon = status.icon
            
            return (
              <Card
                key={post.id}
                className={cn(
                  "animate-fade-in hover:border-primary/50 transition-colors cursor-pointer",
                  `delay-${Math.min((index + 1) * 100, 500)}`
                )}
                onClick={() => navigate(`/posts/${post.id}/edit`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    {/* Platforms */}
                    <div className="flex flex-col gap-1">
                      {post.platforms.map((platform) => {
                        const Icon = platformIcons[platform] || FileText
                        return (
                          <div
                            key={platform}
                            className={cn(
                              "p-2 rounded-lg",
                              platform === 'instagram' && 'gradient-instagram',
                              platform === 'facebook' && 'bg-facebook',
                              platform === 'twitter' && 'bg-black border border-white/20'
                            )}
                          >
                            <Icon className="h-4 w-4 text-white" />
                          </div>
                        )
                      })}
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm line-clamp-2">{post.content}</p>
                      
                      {post.hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {post.hashtags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full"
                            >
                              #{tag}
                            </span>
                          ))}
                          {post.hashtags.length > 3 && (
                            <span className="text-xs text-muted-foreground">
                              +{post.hashtags.length - 3} más
                            </span>
                          )}
                        </div>
                      )}
                      
                      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                        <div className={cn("flex items-center gap-1", status.color)}>
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </div>
                        {post.scheduled_for && (
                          <span>
                            Programado: {formatDateTime(post.scheduled_for)}
                          </span>
                        )}
                        {post.published_at && (
                          <span>
                            Publicado: {formatDateTime(post.published_at)}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenMenu(openMenu === post.id ? null : post.id)
                        }}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                      
                      {openMenu === post.id && (
                        <div className="absolute right-0 top-full mt-1 w-48 bg-popover border border-border rounded-lg shadow-lg py-1 z-50">
                          <button
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-secondary transition-colors"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/posts/${post.id}/edit`)
                            }}
                          >
                            <Edit className="h-4 w-4" />
                            Editar
                          </button>
                          {post.status === 'draft' && (
                            <button
                              className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-secondary transition-colors"
                              onClick={(e) => {
                                e.stopPropagation()
                                handlePublish(post.id)
                              }}
                            >
                              <Send className="h-4 w-4" />
                              Publicar ahora
                            </button>
                          )}
                          <button
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(post.id)
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                            Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
      
      {/* Pagination info */}
      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Mostrando {filteredPosts.length} de {total} posts
          </span>
        </div>
      )}
    </div>
  )
}


