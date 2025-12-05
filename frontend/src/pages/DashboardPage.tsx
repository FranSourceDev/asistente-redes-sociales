import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { analyticsAPI } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  FileText,
  Calendar,
  CheckCircle,
  Clock,
  AlertCircle,
  TrendingUp,
  PlusCircle,
  Instagram,
  Facebook,
  Twitter,
  ArrowUpRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface DashboardStats {
  total_posts: number
  published_posts: number
  scheduled_posts: number
  draft_posts: number
  failed_posts: number
  connected_accounts: number
  posts_this_week: number
  posts_this_month: number
}

interface PlatformMetric {
  platform: string
  followers?: number
  impressions?: number
  engagement?: number
  reach?: number
}

const platformIcons: Record<string, React.ComponentType<any>> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
}

const platformColors: Record<string, string> = {
  instagram: 'text-pink-500',
  facebook: 'text-blue-500',
  twitter: 'text-white',
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [platformMetrics, setPlatformMetrics] = useState<PlatformMetric[]>([])
  const [recentPosts, setRecentPosts] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const navigate = useNavigate()
  
  useEffect(() => {
    fetchDashboardData()
  }, [])
  
  const fetchDashboardData = async () => {
    try {
      const response = await analyticsAPI.getDashboard()
      setStats(response.data.stats)
      setPlatformMetrics(response.data.platform_metrics)
      setRecentPosts(response.data.recent_performance)
    } catch (error) {
      console.error('Error fetching dashboard:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  const statCards = [
    {
      title: 'Total Posts',
      value: stats?.total_posts || 0,
      icon: FileText,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'Publicados',
      value: stats?.published_posts || 0,
      icon: CheckCircle,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10',
    },
    {
      title: 'Programados',
      value: stats?.scheduled_posts || 0,
      icon: Clock,
      color: 'text-yellow-500',
      bgColor: 'bg-yellow-500/10',
    },
    {
      title: 'Fallidos',
      value: stats?.failed_posts || 0,
      icon: AlertCircle,
      color: 'text-red-500',
      bgColor: 'bg-red-500/10',
    },
  ]
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="animate-spin text-4xl">⏳</div>
      </div>
    )
  }
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Resumen de tu actividad en redes sociales
          </p>
        </div>
        <Button onClick={() => navigate('/posts/new')} className="gap-2">
          <PlusCircle className="h-4 w-4" />
          Crear Post
        </Button>
      </div>
      
      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card 
            key={stat.title}
            className={cn(
              "animate-fade-in",
              `delay-${(index + 1) * 100}`
            )}
          >
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className={cn("p-3 rounded-xl", stat.bgColor)}>
                  <stat.icon className={cn("h-6 w-6", stat.color)} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                  <p className="text-2xl font-bold">{stat.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      
      {/* Platform metrics & recent posts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Connected platforms */}
        <Card className="animate-fade-in delay-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Plataformas conectadas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {platformMetrics.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No hay cuentas conectadas</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => navigate('/accounts')}
                >
                  Conectar cuentas
                </Button>
              </div>
            ) : (
              platformMetrics.map((metric) => {
                const Icon = platformIcons[metric.platform] || FileText
                return (
                  <div
                    key={metric.platform}
                    className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 border border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "p-2 rounded-lg",
                        metric.platform === 'instagram' && 'gradient-instagram',
                        metric.platform === 'facebook' && 'bg-facebook',
                        metric.platform === 'twitter' && 'bg-black border border-white/20'
                      )}>
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium capitalize">{metric.platform}</p>
                        {metric.followers && (
                          <p className="text-sm text-muted-foreground">
                            {metric.followers.toLocaleString()} seguidores
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {metric.impressions && (
                        <p className="text-sm">
                          <span className="text-muted-foreground">Impresiones:</span>{' '}
                          <span className="font-medium">{metric.impressions.toLocaleString()}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
        
        {/* Recent posts */}
        <Card className="animate-fade-in delay-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Posts recientes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentPosts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No hay posts publicados</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => navigate('/posts/new')}
                >
                  Crear tu primer post
                </Button>
              </div>
            ) : (
              recentPosts.slice(0, 5).map((post) => (
                <div
                  key={post.id}
                  className="flex items-start gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors cursor-pointer"
                  onClick={() => navigate(`/posts/${post.id}/edit`)}
                >
                  <div className="flex gap-1">
                    {post.platforms.map((platform: string) => {
                      const Icon = platformIcons[platform] || FileText
                      return (
                        <div
                          key={platform}
                          className={cn(
                            "p-1.5 rounded",
                            platform === 'instagram' && 'bg-pink-500/20',
                            platform === 'facebook' && 'bg-blue-500/20',
                            platform === 'twitter' && 'bg-white/10'
                          )}
                        >
                          <Icon className={cn("h-3 w-3", platformColors[platform])} />
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{post.content}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(post.published_at).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      
      {/* Activity summary */}
      <Card className="animate-fade-in delay-500">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Esta semana</p>
              <p className="text-3xl font-bold">{stats?.posts_this_week || 0} posts</p>
            </div>
            <div className="h-16 w-px bg-border" />
            <div>
              <p className="text-sm text-muted-foreground">Este mes</p>
              <p className="text-3xl font-bold">{stats?.posts_this_month || 0} posts</p>
            </div>
            <div className="h-16 w-px bg-border" />
            <div>
              <p className="text-sm text-muted-foreground">Cuentas conectadas</p>
              <p className="text-3xl font-bold">{stats?.connected_accounts || 0}</p>
            </div>
            <div className="h-16 w-px bg-border" />
            <div>
              <p className="text-sm text-muted-foreground">Borradores</p>
              <p className="text-3xl font-bold">{stats?.draft_posts || 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}


