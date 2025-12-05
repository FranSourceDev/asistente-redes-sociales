import { useEffect, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { accountsAPI } from '@/services/api'
import { Card, CardContent } from '@/components/ui/card'
import { Sparkles, CheckCircle, AlertCircle } from 'lucide-react'

export default function CallbackPage() {
  const { provider } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')
  
  useEffect(() => {
    handleCallback()
  }, [])
  
  const handleCallback = async () => {
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const error = searchParams.get('error')
    
    if (error) {
      setStatus('error')
      setMessage('Se canceló la conexión')
      setTimeout(() => navigate('/accounts'), 3000)
      return
    }
    
    if (!code || !state) {
      setStatus('error')
      setMessage('Parámetros inválidos')
      setTimeout(() => navigate('/accounts'), 3000)
      return
    }
    
    try {
      if (provider === 'meta') {
        await accountsAPI.metaCallback(code, state)
      } else if (provider === 'twitter') {
        await accountsAPI.twitterCallback(code, state)
      }
      
      setStatus('success')
      setMessage('¡Cuenta conectada exitosamente!')
      setTimeout(() => navigate('/accounts'), 2000)
    } catch (error: any) {
      setStatus('error')
      setMessage(error.response?.data?.detail || 'Error al conectar la cuenta')
      setTimeout(() => navigate('/accounts'), 3000)
    }
  }
  
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-background to-background" />
      <div className="absolute top-1/4 -left-1/4 w-96 h-96 bg-primary/30 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 -right-1/4 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl" />
      
      <Card className="w-full max-w-md relative z-10 animate-fade-in">
        <CardContent className="py-12 text-center">
          {status === 'loading' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="h-16 w-16 rounded-2xl gradient-primary flex items-center justify-center animate-pulse">
                  <Sparkles className="h-8 w-8 text-white" />
                </div>
              </div>
              <h2 className="text-xl font-semibold mb-2">Conectando cuenta...</h2>
              <p className="text-muted-foreground">
                Por favor espera mientras procesamos la conexión
              </p>
              <div className="mt-6 flex justify-center">
                <div className="animate-spin text-3xl">⏳</div>
              </div>
            </>
          )}
          
          {status === 'success' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="h-16 w-16 rounded-2xl bg-green-500/20 flex items-center justify-center">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
              </div>
              <h2 className="text-xl font-semibold mb-2 text-green-500">¡Éxito!</h2>
              <p className="text-muted-foreground">{message}</p>
              <p className="text-sm text-muted-foreground mt-4">
                Redirigiendo...
              </p>
            </>
          )}
          
          {status === 'error' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="h-16 w-16 rounded-2xl bg-destructive/20 flex items-center justify-center">
                  <AlertCircle className="h-8 w-8 text-destructive" />
                </div>
              </div>
              <h2 className="text-xl font-semibold mb-2 text-destructive">Error</h2>
              <p className="text-muted-foreground">{message}</p>
              <p className="text-sm text-muted-foreground mt-4">
                Redirigiendo...
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}


