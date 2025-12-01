from rest_framework import permissions
from rest_framework.permissions import SAFE_METHODS
class IsAuthenticatedOrReadPublic(permissions.BasePermission):
    """
    GET списка доступных шаблонов разрешён всем (public; а если аутентифицирован – public ∪ mine).
    Ничего писать/менять тут не даём (только чтение), поэтому хватит AllowAny.
    Оставлено как задел, если потом расширишь ViewSet.
    """
    def has_permission(self, request, view):
        return True

class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    Пользовательское решение, которое позволяет только владельцам объекта редактировать его.
    """

    def has_object_permission(self, request, view, obj):
        # Разрешения на чтение разрешены для любого запроса
        if request.method in permissions.SAFE_METHODS:
            return True

        # Разрешения на запись только владельцу
        return obj.created_by == request.user

class IsOwnerOrStaffOrReadOnly(permissions.BasePermission):
    """
    SAFE: всем. Создавать/обновлять/удалять: владелец или staff.
    """
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        u = request.user
        return bool(u and u.is_authenticated and (u.is_staff or obj.owner_id == u.id))
