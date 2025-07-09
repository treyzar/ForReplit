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
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/paginated/',
         views.get_device_modifications_paginated, name='get_device_modifications_paginated'),

    # Добавление, редактирование и удаление модификации на странице серии
    path('catalog/devices_relay_terminals/<int:device_id>/add-modification/', views.add_modification_to_device,
         name='add_modification_to_device'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/', views.get_device_modifications,
         name='get_device_modifications'),
    path('catalog/devices_relay_terminals/<int:device_id>/edit-modification/<int:mod_id>/', views.edit_modification,
         name='edit_modification'),
    path('catalog/devices_relay_terminals/<int:device_id>/delete-modification/<int:mod_id>/', views.delete_modification,
         name='delete_modification'),

    # Управление параметрами серий
    path('catalog/devices_relay_terminals/<int:device_id>/parameters/available/',
         views.get_available_parameters_for_series, name='get_available_parameters_for_series'),
    path('catalog/devices_relay_terminals/<int:device_id>/parameters/add/',
         views.add_parameter_to_series, name='add_parameter_to_series'),
    path('catalog/devices_relay_terminals/<int:device_id>/parameters/<int:param_id>/remove/',
         views.remove_parameter_from_series, name='remove_parameter_from_series'),

    # Управление компонентами серий
    path('catalog/devices_relay_terminals/<int:device_id>/components/available/',
         views.get_available_components_for_series, name='get_available_components_for_series'),
    path('catalog/devices_relay_terminals/<int:device_id>/components/add/',
         views.add_component_to_series, name='add_component_to_series'),
    path('catalog/devices_relay_terminals/<int:device_id>/components/<int:comp_id>/remove/',
         views.remove_component_from_series, name='remove_component_from_series'),

    # Управление параметрами модификации
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/parameters/available/',
         views.get_available_parameters, name='get_available_parameters'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/parameters/add/',
         views.add_parameter_to_modification, name='add_parameter_to_modification'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/parameters/<int:param_id>/remove/',
         views.remove_parameter_from_modification, name='remove_parameter_from_modification'),

    # Управление компонентами модификации
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/components/available/',
         views.get_available_components, name='get_available_components'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/components/add/',
         views.add_component_to_modification, name='add_component_to_modification'),
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/components/<int:comp_id>/remove/',
         views.remove_component_from_modification, name='remove_component_from_modification'),

    # =========================================================================
    # СИСТЕМА ФИЛЬТРАЦИИ МОДИФИКАЦИЙ
    # =========================================================================

    # Получение данных для фильтров (параметры и компоненты)
    path('catalog/devices_relay_terminals/<int:device_id>/filter/data/',
         views.get_filter_data, name='get_filter_data'),

    # Применение фильтров (POST)
    path('catalog/devices_relay_terminals/<int:device_id>/filter/apply/',
         views.apply_filters, name='apply_filters'),

    # Получение модификаций по фильтрам (GET с параметрами)
    path('catalog/devices_relay_terminals/<int:device_id>/filter/modifications/',
         views.get_modifications_by_filters, name='get_modifications_by_filters'),


    # =========================================================================
    # ГЕНЕРАЦИЯ ИЗОБРАЖЕНИЙ ТЕРМИНАЛОВ
    # =========================================================================

    # Генерация изображения модификации
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/terminal-image/',
         views.generate_modification_terminal_image,
         name='generate_modification_terminal_image'),

    # Получение информации о размещении компонентов модификации (без генерации изображения)
    path('catalog/devices_relay_terminals/<int:device_id>/modifications/<int:mod_id>/layout-info/',
         views.get_modification_layout_info,
         name='get_modification_layout_info'),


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
