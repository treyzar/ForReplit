from django.urls import path, include
from . import views

urlpatterns = [
    path('get_terminal_data/<int:terminal_id>/', views.get_terminal_data, name='get_terminal_data'),
    path('save_terminal_data/<int:terminal_id>/', views.save_terminal_data, name='save_terminal_data'),
    path('check_terminal_number_uniqueness/', views.check_terminal_number_uniqueness, name='check_terminal_number_uniqueness'),
]
