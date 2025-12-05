# Social Media Manager

Dashboard SaaS profesional para automatizar publicaciones en Instagram, Facebook y X (Twitter).

## Características

- **Multi-plataforma**: Publica en Instagram, Facebook y X simultáneamente
- **Programación**: Programa posts para publicar en el futuro
- **Analytics**: Visualiza métricas y rendimiento de tus publicaciones
- **Multi-usuario**: Soporte para múltiples usuarios con sus propias cuentas
- **Dashboard moderno**: Interfaz profesional con tema oscuro

## Stack Tecnológico

### Backend
- **FastAPI**: Framework web moderno y rápido
- **MongoDB**: Base de datos NoSQL con Beanie ODM
- **Celery + Redis**: Cola de tareas para programación de posts
- **JWT**: Autenticación segura

### Frontend
- **React 18**: Biblioteca UI
- **Vite**: Build tool rápido
- **TailwindCSS**: Framework CSS
- **Zustand**: Gestión de estado
- **Recharts**: Gráficos y visualizaciones

## Requisitos previos

1. **Meta Developer App** (para Instagram y Facebook):
   - Crea una app en [developers.facebook.com](https://developers.facebook.com)
   - Configura los permisos: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`

2. **Twitter Developer Account** (para X/Twitter):
   - Crea una app en [developer.twitter.com](https://developer.twitter.com)
   - Configura OAuth 2.0 con los scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`

3. **Docker y Docker Compose** (opcional, para desarrollo con contenedores)

## Instalación

### Opción 1: Con Docker (Recomendado)

```bash
# Clonar el repositorio
git clone <repo-url>
cd asistente-redes-sociales

# Crear archivo .env en backend/
cp backend/.env.example backend/.env
# Editar backend/.env con tus credenciales

# Iniciar todos los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f
```

El frontend estará en http://localhost:5173 y el backend en http://localhost:8000

### Opción 2: Instalación manual

#### Backend

```bash
cd backend

# Crear entorno virtual
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate

# Instalar dependencias
pip install -r requirements.txt

# Crear archivo .env
cp .env.example .env
# Editar .env con tus credenciales

# Iniciar MongoDB y Redis (deben estar corriendo)

# Iniciar el servidor
uvicorn app.main:app --reload

# En otra terminal, iniciar el worker de Celery
celery -A app.workers.celery_app worker --loglevel=info

# En otra terminal, iniciar el scheduler de Celery
celery -A app.workers.celery_app beat --loglevel=info
```

#### Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Iniciar el servidor de desarrollo
npm run dev
```

## Configuración

### Variables de entorno del Backend

```env
# MongoDB
MONGODB_URL=mongodb://localhost:27017
MONGODB_DB_NAME=social_media_manager

# Redis
REDIS_URL=redis://localhost:6379/0

# JWT
SECRET_KEY=tu-clave-secreta-muy-segura

# Meta (Facebook/Instagram)
META_APP_ID=tu-app-id
META_APP_SECRET=tu-app-secret
META_REDIRECT_URI=http://localhost:5173/callback/meta

# Twitter/X
TWITTER_CLIENT_ID=tu-client-id
TWITTER_CLIENT_SECRET=tu-client-secret
TWITTER_REDIRECT_URI=http://localhost:5173/callback/twitter

# Frontend
FRONTEND_URL=http://localhost:5173
```

## Uso

1. **Registro**: Crea una cuenta en el dashboard
2. **Conectar cuentas**: Ve a "Cuentas" y conecta tus redes sociales
3. **Crear post**: Usa el editor para crear contenido
4. **Publicar o programar**: Publica inmediatamente o programa para después
5. **Analytics**: Revisa el rendimiento de tus publicaciones

## API Endpoints

### Autenticación
- `POST /api/v1/auth/register` - Registro de usuario
- `POST /api/v1/auth/login` - Inicio de sesión
- `GET /api/v1/auth/me` - Obtener perfil actual

### Posts
- `GET /api/v1/posts/` - Listar posts
- `POST /api/v1/posts/` - Crear post
- `POST /api/v1/posts/{id}/publish` - Publicar post
- `GET /api/v1/posts/calendar` - Posts para calendario

### Cuentas Sociales
- `GET /api/v1/accounts/` - Listar cuentas conectadas
- `GET /api/v1/accounts/connect/meta` - Conectar Meta
- `GET /api/v1/accounts/connect/twitter` - Conectar Twitter

### Analytics
- `GET /api/v1/analytics/dashboard` - Resumen del dashboard
- `GET /api/v1/analytics/summary` - Estadísticas generales

## Estructura del proyecto

```
asistente-redes-sociales/
├── backend/
│   ├── app/
│   │   ├── api/           # Endpoints REST
│   │   ├── models/        # Modelos MongoDB
│   │   ├── services/      # Lógica de negocio
│   │   └── workers/       # Tareas Celery
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/    # Componentes UI
│   │   ├── pages/         # Páginas
│   │   ├── store/         # Estado (Zustand)
│   │   └── services/      # API client
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## Notas importantes

- **Instagram**: Requiere una cuenta de Instagram Business conectada a una página de Facebook
- **Facebook**: Solo puedes publicar en páginas que administres, no en perfiles personales
- **Twitter**: Soporta tweets de texto e imágenes

## Licencia

MIT


