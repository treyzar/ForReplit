from django.urls import path, include
from . import views

urlpatterns = [
    path('get_terminal_data/<int:terminal_id>/', views.get_terminal_data, name='get_terminal_data'),
    path('save_terminal_data/<int:terminal_id>/', views.save_terminal_data, name='save_terminal_data'),
    path('check_terminal_number_uniqueness/', views.check_terminal_number_uniqueness, name='check_terminal_number_uniqueness'),
    path('save_terminal_numbers/', views.save_terminal_numbers, name='save_terminal_numbers'),
    path('get_terminals_without_numbers/<int:order_number>/', views.get_terminals_without_numbers, name='get_terminals_without_numbers'),
    path('get_max_terminal_numbers/<int:order_number>/', views.get_max_terminal_numbers, name='get_max_terminal_numbers'),
    path('check_batch_terminal_numbers/', views.check_batch_terminal_numbers, name='check_batch_terminal_numbers'),
]
