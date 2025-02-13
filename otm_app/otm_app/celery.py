import os
from celery import Celery

# Указываем модуль настроек Django по умолчанию для 'celery'
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'otm_app.settings')

app = Celery('otm_app')

# Загружаем настройки из Django settings, используя префикс CELERY_
app.config_from_object('django.conf:settings', namespace='CELERY')

# Автоматический поиск задач во всех приложениях, указанных в INSTALLED_APPS
app.autodiscover_tasks()
