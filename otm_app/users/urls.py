from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView
from .views import *
urlpatterns = [
    path('', include('django.contrib.auth.urls')),
    path('api/user', user, name='user'),
    path('api/register/', RegisterView.as_view(), name='api_register'),
    path('api/login', LoginView.as_view(), name='api_login'),
    path('api/account/', AccountView.as_view(), name='api_account'),
    path('api/account/default/', DefaultAccountView.as_view(), name='api_default_account'),
    path('api/profile/', ProfileInfoView.as_view(), name='api_profile'),
    path('api/profile/default/', DefaultProfileInfoView.as_view(), name='api_default_profile'),
    path('api/sales-statistics/', SalesStatisticsView.as_view(), name='api_sales_stats'),
    path('api/calendar-orders/', CalendarOrdersView.as_view(), name='api_calendar_orders'),
    path('api/orders-by-date/', OrdersByDateView.as_view(), name='api_orders_by_date'),
    path('api/get_tokens/',TokenRefreshView.as_view(), name='get_tokens'),
    path('api/logout/', LogoutView.as_view(), name='api_logout'),
    path('default_account/profile_info', default_profile_info, name='default_profile_info'),
    path('default_account/', default_account, name='default_account_page'),
    path('account/', account, name='account'),
    path('account/profile_info', profile_info, name='profile_info'),
    path('account/statistics', sales_statistics, name='sales_statistics'),
    path('account/get_orders_for_calendar/', get_orders_for_calendar, name='get_orders_for_calendar'),
    path('account/get_orders_for_date/', get_orders_for_date, name='get_orders_for_date'),
    path('register/', Register.as_view(), name='register'),
    path('api/is-admin', is_admin_view, name='is_admin')
]
