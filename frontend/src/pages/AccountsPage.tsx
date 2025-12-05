import { useEffect, useState } from 'react'
import { accountsAPI } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Instagram,
  Facebook,
  Twitter,
  Link2,
  Unlink,
  ExternalLink,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface SocialAccount {
  id: string
  platform: string
  username: string
  display_name?: string
  profile_picture_url?: string
  is_active: boolean
  connected_at: string
  page_id?: string
}

const platformConfig = {
  instagram: {
    icon: Instagram,
    name: 'Instagram',
    description: 'Conecta tu cuenta de Instagram Business',
    bgClass: 'gradient-instagram',
    glowClass: 'glow-instagram',
  },
  facebook: {
    icon: Facebook,
    name: 'Facebook',
    description: 'Conecta tu página de Facebook',
    bgClass: 'bg-facebook',
    glowClass: 'glow-facebook',
  },
  twitter: {
    icon: Twitter,
    name: 'X (Twitter)',
    description: 'Conecta tu cuenta de X/Twitter',
    bgClass: 'bg-black border border-white/20',
    glowClass: 'glow-twitter',
  },
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null)
  
  useEffect(() => {
    fetchAccounts()
  }, [])
  
  const fetchAccounts = async () => {
    try {
      const response = await accountsAPI.getAll()
      setAccounts(response.data)
    } catch (error) {
      console.error('Error fetching accounts:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  const handleConnect = async (platform: string) => {
    setConnectingPlatform(platform)
    try {
      let response
      if (platform === 'twitter') {
        response = await accountsAPI.connectTwitter()
      } else {
        response = await accountsAPI.connectMeta()
      }
      
      // Redirect to OAuth URL
      window.location.href = response.data.authorization_url
    } catch (error) {
      console.error('Error connecting:', error)
      setConnectingPlatform(null)
    }
  }
  
  const handleDisconnect = async (accountId: string) => {
    if (!window.confirm('¿Estás seguro de desconectar esta cuenta?')) return
    
    try {
      await accountsAPI.disconnect(accountId)
      setAccounts(accounts.filter(a => a.id !== accountId))
    } catch (error) {
      console.error('Error disconnecting:', error)
    }
  }
  
  const getAccountForPlatform = (platform: string) => {
    return accounts.find(a => a.platform === platform)
  }
  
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
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cuentas Conectadas</h1>
        <p className="text-muted-foreground mt-1">
          Administra tus cuentas de redes sociales
        </p>
      </div>
      
      {/* Platform cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Object.entries(platformConfig).map(([platform, config], index) => {
          const account = getAccountForPlatform(platform)
          const Icon = config.icon
          
          return (
            <Card
              key={platform}
              className={cn(
                "animate-fade-in overflow-hidden",
                `delay-${(index + 1) * 100}`
              )}
            >
              <CardHeader className="relative pb-0">
                <div className={cn(
                  "absolute inset-0 opacity-10",
                  config.bgClass
                )} />
                <div className="relative flex items-center gap-4">
                  <div className={cn(
                    "p-3 rounded-xl",
                    config.bgClass,
                    account && config.glowClass
                  )}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">{config.name}</CardTitle>
                    <CardDescription className="text-xs mt-1">
                      {config.description}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="pt-6">
                {account ? (
                  <div className="space-y-4">
                    {/* Connected account info */}
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                      {account.profile_picture_url ? (
                        <img
                          src={account.profile_picture_url}
                          alt=""
                          className="w-10 h-10 rounded-full"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                          <span className="text-primary font-medium">
                            {account.username.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {account.display_name || account.username}
                        </p>
                        <p className="text-sm text-muted-foreground truncate">
                          @{account.username}
                        </p>
                      </div>
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    </div>
                    
                    {/* Connected date */}
                    <p className="text-xs text-muted-foreground text-center">
                      Conectado el {new Date(account.connected_at).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                    
                    {/* Actions */}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          const urls: Record<string, string> = {
                            instagram: `https://instagram.com/${account.username}`,
                            facebook: `https://facebook.com/${account.page_id || account.username}`,
                            twitter: `https://twitter.com/${account.username}`,
                          }
                          window.open(urls[platform], '_blank')
                        }}
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Ver perfil
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDisconnect(account.id)}
                      >
                        <Unlink className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Not connected state */}
                    <div className="flex items-center justify-center gap-2 p-4 rounded-lg bg-secondary/50 text-muted-foreground">
                      <AlertCircle className="h-5 w-5" />
                      <span>No conectado</span>
                    </div>
                    
                    <Button
                      className={cn("w-full gap-2", config.bgClass, "text-white border-0")}
                      onClick={() => handleConnect(platform)}
                      disabled={connectingPlatform === platform}
                    >
                      {connectingPlatform === platform ? (
                        <span className="animate-spin">⏳</span>
                      ) : (
                        <>
                          <Link2 className="h-4 w-4" />
                          Conectar {config.name}
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
      
      {/* Info section */}
      <Card className="animate-fade-in delay-500">
        <CardContent className="p-6">
          <h3 className="font-semibold mb-2">Información importante</h3>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              <span>
                <strong>Instagram:</strong> Necesitas una cuenta de Instagram Business conectada a una página de Facebook.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              <span>
                <strong>Facebook:</strong> Solo puedes publicar en páginas de Facebook que administres, no en perfiles personales.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary">•</span>
              <span>
                <strong>X (Twitter):</strong> Conecta tu cuenta personal o de empresa de Twitter para publicar tweets.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}


