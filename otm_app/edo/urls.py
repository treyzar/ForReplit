from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

# Настройка маршрутов API
router = DefaultRouter()
router.register(r'documents', views.DocumentViewSet, basename='document')
router.register(r'users', views.UserViewSet, basename='user')
router.register(r'files', views.DocumentFileViewSet, basename='file')
router.register(r"templates", views.TemplateViewSet, basename="templates")

urlpatterns = [
    path('api/', include(router.urls)),
    # HTML-роуты можно оставить как есть или убрать позже:
    path('documents/', views.documents_list, name='documents_list'),
    path('documents/<int:pk>/', views.document_detail, name='document_detail'),
    path('documents/<int:pk>/delete/', views.document_delete, name='document_delete'),
]
