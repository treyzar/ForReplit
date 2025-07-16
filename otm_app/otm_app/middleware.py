from django.conf import settings
from django.shortcuts import redirect
from django.contrib.auth.views import redirect_to_login

EXEMPT_PATHS = [
    settings.LOGIN_URL,              # '/users/login/'
    '/users/register/',              # страница регистрации
    '/users/password_reset/',        # сброс пароля
    '/users/password_reset/done/',   # уведомление о сбросе пароля
    '/users/reset/',
]

class LoginRequiredMiddleware:
    """
    Переводит анонимов на LOGIN_URL, если они заходят не на один из exempt путей
    и не в админку.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info

        # Разрешаем:
        # 1) Если пользователь уже залогинен
        # 2) Если путь в вашем списке «исключений»
        # 3) Если это админка (/admin/)
        # 4) Если это статика или медиа (опционально)
        if (
            request.user.is_authenticated
            or any(path.startswith(p) for p in EXEMPT_PATHS)
            or path.startswith('/admin/')
            or path.startswith(settings.STATIC_URL)
            or path.startswith(settings.MEDIA_URL)
        ):
            return self.get_response(request)

        # Иначе — редиректим на логин с ?next=
        return redirect_to_login(request.get_full_path(), settings.LOGIN_URL)