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


    # Catalog
    path('catalog', views.catalog, name='catalog'),
    path('catalog/devices_relay_terminals', views.devices_relay_terminals, name='devices_relay_terminals'),
    path('catalog/devices_relay_terminals/relay_terminals_data', views.relay_terminals_data,
         name='relay_terminals_data'),
    path('add_relay_terminal', views.add_relay_terminal, name='add_relay_terminal'),
    path('delete_relay_terminal/<int:terminal_id>/', views.delete_relay_terminal, name='delete_relay_terminal'),
    path('delete_multiple_relay_terminals/', views.delete_multiple_relay_terminals,
         name='delete_multiple_relay_terminals'),
    path('catalog/devices_relay_terminals/<int:device_id>/detail/', views.detail_relay_terminal, name='detail_relay_terminal'),
    path('get_relay_terminal/<int:terminal_id>/', views.get_relay_terminal, name='get_relay_terminal'),
    path('edit_relay_terminal/', views.edit_relay_terminal, name='edit_relay_terminal'),
    path('catalog/devices_relay_terminals/<int:device_id>/modification-data/', views.get_modification_data,
         name='get_modification_data'),
    path('catalog/devices_relay_terminals/<int:device_id>/modification-data/<int:mod_id>/', views.get_modification_data,
         name='get_modification_data_mod'),
# Добавляем в конец списка urlpatterns, в секцию relay terminals
    path('catalog/devices_relay_terminals/<int:device_id>/add-modification/', views.add_modification_to_device,
         name='add_modification_to_device'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/', views.get_device_modifications,
         name='get_device_modifications'),
    path('catalog/devices_relay_terminals/<int:device_id>/edit-modification/<int:mod_id>/', views.edit_modification,
         name='edit_modification'),
    path('catalog/devices_relay_terminals/<int:device_id>/delete-modification/<int:mod_id>/', views.delete_modification,
         name='delete_modification'),


    path('catalog/devices_power_devices', views.devices_power_devices, name='devices_power_devices'),
    path('catalog/devices_power_devices/power_devices_data', views.power_devices_data, name='power_devices_data'),
    path('add_power_device', views.add_power_device, name='add_power_device'),
    path('delete_power_device/<int:power_device_id>/', views.delete_power_device, name='delete_power_device'),
    path('delete_multiple_power_devices/', views.delete_multiple_power_devices, name='delete_multiple_power_devices'),
    path('get_power_device/<int:power_device_id>/', views.get_power_device, name='get_power_device'),
    path('edit_power_device/', views.edit_power_device, name='edit_power_device'),


    path('catalog/devices_nku_devices', views.devices_nku_devices, name='devices_nku_devices'),
    path('catalog/devices_nku_devices/nku_devices_data', views.nku_devices_data, name='nku_devices_data'),
    path('add_nku_device', views.add_nku_device, name='add_nku_device'),
    path('delete_nku_device/<int:nku_device_id>/', views.delete_nku_device, name='delete_nku_device'),
    path('delete_multiple_nku_devices/', views.delete_multiple_nku_devices, name='delete_multiple_nku_devices'),
    path('get_nku_device/<int:nku_device_id>/', views.get_nku_device, name='get_nku_device'),
    path('edit_nku_device/', views.edit_nku_device, name='edit_nku_device'),
]
