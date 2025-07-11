from django.http import HttpResponseForbidden
from django.conf import settings


class CustomSecurityMiddleware:
    """Middleware для обеспечения дополнительной безопасности"""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Проверка на наличие X-Content-Type-Options заголовка
        response = self.get_response(request)
        response['X-Content-Type-Options'] = 'nosniff'
        response['X-Frame-Options'] = 'SAMEORIGIN'
        response['X-XSS-Protection'] = '1; mode=block'

        # Добавление дополнительных заголовков безопасности
        if not settings.DEBUG and request.is_secure():
            response['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'

        return response