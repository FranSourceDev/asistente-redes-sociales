import { useEffect, useState } from 'react'
import { analyticsAPI } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Instagram,
  Facebook,
  Twitter,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { cn } from '@/lib/utils'

const platformIcons: Record<string, React.ComponentType<any>> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
}

const platformColors: Record<string, string> = {
  instagram: '#E4405F',
  facebook: '#1877F2',
  twitter: '#FFFFFF',
}

const CHART_COLORS = ['#8B5CF6', '#EC4899', '#3B82F6', '#10B981']

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [summary, setSummary] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  
  useEffect(() => {
    fetchAnalytics()
  }, [period])
  
  const fetchAnalytics = async () => {
    setIsLoading(true)
    try {
      const response = await analyticsAPI.getSummary()
      setSummary(response.data)
    } catch (error) {
      console.error('Error fetching analytics:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  // Generate chart data from posts_by_date
  const getChartData = () => {
    if (!summary?.posts_by_date) return []
    
    const data = Object.entries(summary.posts_by_date).map(([date, values]: [string, any]) => ({
      date: new Date(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }),
      posts: values.total,
      published: values.published,
    }))
    
    return data.slice(-14) // Last 14 days
  }
  
  const getPlatformDistribution = () => {
    if (!summary?.platform_distribution) return []
    
    return Object.entries(summary.platform_distribution)
      .filter(([_, value]) => (value as number) > 0)
      .map(([name, value], index) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value,
        color: platformColors[name] || CHART_COLORS[index],
      }))
  }
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="animate-spin text-4xl">⏳</div>
      </div>
    )
  }
  
  const chartData = getChartData()
  const platformData = getPlatformDistribution()
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Métricas y rendimiento de tus publicaciones
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={period === 'week' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('week')}
          >
            7 días
          </Button>
          <Button
            variant={period === 'month' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('month')}
          >
            30 días
          </Button>
        </div>
      </div>
      
      {/* Summary stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="animate-fade-in">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10">
                <BarChart3 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total posts</p>
                <p className="text-2xl font-bold">{summary?.total_posts || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="animate-fade-in delay-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-green-500/10">
                <TrendingUp className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Publicados</p>
                <p className="text-2xl font-bold">{summary?.published_posts || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="animate-fade-in delay-200">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-blue-500/10">
                <Eye className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tasa de éxito</p>
                <p className="text-2xl font-bold">{summary?.success_rate || 0}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="animate-fade-in delay-300">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-yellow-500/10">
                <TrendingUp className="h-6 w-6 text-yellow-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Promedio/día</p>
                <p className="text-2xl font-bold">{summary?.avg_posts_per_day || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Activity chart */}
        <Card className="animate-fade-in delay-400">
          <CardHeader>
            <CardTitle className="text-lg">Actividad de publicaciones</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorPosts" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis
                    dataKey="date"
                    stroke="#888"
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1a1a2e',
                      border: '1px solid #333',
                      borderRadius: '8px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="posts"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorPosts)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                No hay datos disponibles
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* Platform distribution */}
        <Card className="animate-fade-in delay-500">
          <CardHeader>
            <CardTitle className="text-lg">Distribución por plataforma</CardTitle>
          </CardHeader>
          <CardContent>
            {platformData.length > 0 ? (
              <div className="flex items-center gap-8">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie
                      data={platformData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {platformData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1a1a2e',
                        border: '1px solid #333',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-3">
                  {platformData.map((item) => {
                    const platform = item.name.toLowerCase()
                    const Icon = platformIcons[platform] || BarChart3
                    return (
                      <div key={item.name} className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <Icon className="h-4 w-4" style={{ color: item.color }} />
                        <span className="text-sm">{item.name}</span>
                        <span className="text-sm text-muted-foreground ml-auto">
                          {item.value} posts
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                No hay datos disponibles
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      
      {/* Platform stats cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {Object.entries(summary?.platform_distribution || {}).map(([platform, count], index) => {
          const Icon = platformIcons[platform] || BarChart3
          const total = summary?.total_posts || 1
          const percentage = Math.round(((count as number) / total) * 100)
          
          return (
            <Card key={platform} className={cn("animate-fade-in", `delay-${(index + 1) * 100}`)}>
              <CardContent className="p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div
                    className="p-3 rounded-xl"
                    style={{
                      backgroundColor: `${platformColors[platform]}20`,
                    }}
                  >
                    <Icon
                      className="h-6 w-6"
                      style={{ color: platformColors[platform] }}
                    />
                  </div>
                  <div>
                    <p className="font-medium capitalize">{platform}</p>
                    <p className="text-sm text-muted-foreground">{count} publicaciones</p>
                  </div>
                </div>
                
                {/* Progress bar */}
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${percentage}%`,
                      backgroundColor: platformColors[platform],
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {percentage}% del total
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}


