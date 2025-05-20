from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views


# Настройка маршрутов API
router = DefaultRouter()
router.register(r'documents', views.DocumentViewSet)
router.register(r'users', views.UserViewSet)
router.register(r'files', views.DocumentFileViewSet)

urlpatterns = [
    # API маршруты
    path('api/', include(router.urls)),

    # HTML маршруты для документов
    path('documents/', views.documents_list, name='documents_list'),
    path('documents/<int:pk>/', views.document_detail, name='document_detail'),
    path('documents/<int:pk>/delete/', views.document_delete, name='document_delete'),
]
