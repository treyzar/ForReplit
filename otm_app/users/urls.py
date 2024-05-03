from django.urls import path, include

from .views import Register, account, user

urlpatterns = [
    path('', include('django.contrib.auth.urls')),
    path('api/user', user, name='user'),
    path('account/', account, name='account'),
    path('register/', Register.as_view(), name='register'),

]
