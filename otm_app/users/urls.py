from django.urls import path, include
from .views import *
from rest_framework.authtoken import views
urlpatterns = [
    path('', include('django.contrib.auth.urls')),
    path('api/user', user, name='user'),
    path('api/register/', RegisterAPIView.as_view(), name='api_register'),
    path('api/token/', views.obtain_auth_token, name='api_login'),
    path('default_account/profile_info', default_profile_info, name='default_profile_info'),
    path('default_account/', default_account, name='default_account_page'),
    path('account/', account, name='account'),
    path('account/profile_info', profile_info, name='profile_info'),
    path('account/statistics', sales_statistics, name='sales_statistics'),
    path('account/get_orders_for_calendar/', get_orders_for_calendar, name='get_orders_for_calendar'),
    path('account/get_orders_for_date/', get_orders_for_date, name='get_orders_for_date'),
    path('register/', Register.as_view(), name='register'),
    path('get_token/', get_csrf_token)
]
