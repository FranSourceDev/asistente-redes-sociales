from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "social_media_manager",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.scheduler"]
)

# Celery configuration
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=300,  # 5 minutes max per task
    worker_prefetch_multiplier=1,
    task_acks_late=True,
)

# Schedule periodic tasks
celery_app.conf.beat_schedule = {
    "check-scheduled-posts": {
        "task": "app.workers.scheduler.check_scheduled_posts",
        "schedule": 60.0,  # Every minute
    },
    "refresh-expiring-tokens": {
        "task": "app.workers.scheduler.refresh_expiring_tokens",
        "schedule": crontab(hour="*/6"),  # Every 6 hours
    },
}


