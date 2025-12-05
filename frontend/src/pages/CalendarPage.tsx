import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePostsStore } from '@/store/postsStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Instagram,
  Facebook,
  Twitter,
  Clock,
  CheckCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const platformIcons: Record<string, React.ComponentType<any>> = {
  instagram: Instagram,
  facebook: Facebook,
  twitter: Twitter,
}

const platformColors: Record<string, string> = {
  instagram: 'bg-pink-500/20 text-pink-500',
  facebook: 'bg-blue-500/20 text-blue-500',
  twitter: 'bg-white/10 text-white',
}

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
]

interface CalendarDay {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
  posts: any[]
}

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const { calendarPosts, fetchCalendarPosts, isLoading } = usePostsStore()
  const navigate = useNavigate()
  
  useEffect(() => {
    const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
    const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)
    
    fetchCalendarPosts(startOfMonth.toISOString(), endOfMonth.toISOString())
  }, [currentDate])
  
  const generateCalendarDays = (): CalendarDay[] => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const startDayOfWeek = firstDay.getDay()
    
    const days: CalendarDay[] = []
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    // Previous month days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(year, month, -i)
      days.push({
        date,
        isCurrentMonth: false,
        isToday: false,
        posts: [],
      })
    }
    
    // Current month days
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day)
      const dayPosts = calendarPosts.filter(post => {
        const postDate = new Date(post.scheduled_for)
        return postDate.toDateString() === date.toDateString()
      })
      
      days.push({
        date,
        isCurrentMonth: true,
        isToday: date.getTime() === today.getTime(),
        posts: dayPosts,
      })
    }
    
    // Next month days to fill the grid
    const remainingDays = 42 - days.length // 6 rows * 7 days
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(year, month + 1, i)
      days.push({
        date,
        isCurrentMonth: false,
        isToday: false,
        posts: [],
      })
    }
    
    return days
  }
  
  const goToPreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  }
  
  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  }
  
  const goToToday = () => {
    setCurrentDate(new Date())
  }
  
  const days = generateCalendarDays()
  const selectedDayPosts = selectedDate
    ? calendarPosts.filter(post => {
        const postDate = new Date(post.scheduled_for)
        return postDate.toDateString() === selectedDate.toDateString()
      })
    : []
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calendario</h1>
          <p className="text-muted-foreground mt-1">
            Vista de tus posts programados
          </p>
        </div>
        <Button onClick={() => navigate('/posts/new')} className="gap-2">
          <PlusCircle className="h-4 w-4" />
          Programar Post
        </Button>
      </div>
      
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Calendar */}
        <Card className="lg:col-span-2 animate-fade-in">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl">
                {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={goToToday}>
                  Hoy
                </Button>
                <Button variant="ghost" size="icon" onClick={goToPreviousMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={goToNextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Days header */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {DAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-sm font-medium text-muted-foreground py-2"
                >
                  {day}
                </div>
              ))}
            </div>
            
            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedDate(day.date)}
                  className={cn(
                    "min-h-[80px] p-1 rounded-lg border transition-colors text-left",
                    day.isCurrentMonth
                      ? "bg-card hover:bg-secondary/50"
                      : "bg-secondary/20 text-muted-foreground",
                    day.isToday && "border-primary",
                    selectedDate?.toDateString() === day.date.toDateString() && "ring-2 ring-primary"
                  )}
                >
                  <span className={cn(
                    "inline-flex w-6 h-6 items-center justify-center rounded-full text-sm",
                    day.isToday && "bg-primary text-primary-foreground"
                  )}>
                    {day.date.getDate()}
                  </span>
                  
                  {/* Post indicators */}
                  <div className="mt-1 space-y-1">
                    {day.posts.slice(0, 2).map((post) => (
                      <div
                        key={post.id}
                        className={cn(
                          "text-xs px-1 py-0.5 rounded truncate",
                          post.status === 'published' ? 'bg-green-500/20 text-green-500' : 'bg-primary/20 text-primary'
                        )}
                      >
                        {new Date(post.scheduled_for).toLocaleTimeString('es-ES', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </div>
                    ))}
                    {day.posts.length > 2 && (
                      <div className="text-xs text-muted-foreground px-1">
                        +{day.posts.length - 2} más
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        
        {/* Selected day details */}
        <Card className="animate-fade-in delay-200">
          <CardHeader>
            <CardTitle className="text-lg">
              {selectedDate ? (
                <>
                  {selectedDate.getDate()} de {MONTHS[selectedDate.getMonth()]}
                </>
              ) : (
                'Selecciona un día'
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedDate ? (
              selectedDayPosts.length > 0 ? (
                <div className="space-y-3">
                  {selectedDayPosts.map((post) => (
                    <div
                      key={post.id}
                      className="p-3 rounded-lg bg-secondary/50 border border-border cursor-pointer hover:bg-secondary/70 transition-colors"
                      onClick={() => navigate(`/posts/${post.id}/edit`)}
                    >
                      <div className="flex items-start gap-2 mb-2">
                        {post.platforms.map((platform: string) => {
                          const Icon = platformIcons[platform]
                          return (
                            <div
                              key={platform}
                              className={cn("p-1 rounded", platformColors[platform])}
                            >
                              <Icon className="h-3 w-3" />
                            </div>
                          )
                        })}
                        <div className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
                          {post.status === 'published' ? (
                            <>
                              <CheckCircle className="h-3 w-3 text-green-500" />
                              <span className="text-green-500">Publicado</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              <span>
                                {new Date(post.scheduled_for).toLocaleTimeString('es-ES', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <p className="text-sm line-clamp-2">{post.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No hay posts para este día</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => navigate('/posts/new')}
                  >
                    Programar post
                  </Button>
                </div>
              )
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p>Selecciona un día para ver los posts programados</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      
      {/* Legend */}
      <div className="flex items-center gap-6 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-primary" />
          <span>Programado</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span>Publicado</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full border-2 border-primary" />
          <span>Hoy</span>
        </div>
      </div>
    </div>
  )
}


