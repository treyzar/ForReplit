from django.contrib import admin
from django.urls import path, include
from . import views

from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.conf.urls.static import static


urlpatterns = [
    path('', views.main_page, name='home'),

    path('orders/get_related_orders', views.get_related_orders, name='get_related_orders'),
    path('order/<int:order_number>/get_related_orders', views.get_related_orders, name='get_order_related_orders'),

    path('orders/get_countries', views.get_countries, name='get_countries'),
    path('order/<int:order_number>/get_countries', views.get_countries, name='get_order_countries'),
    path('orders/check_country', views.check_country, name='check_country'),
    path('orders/add_country', views.add_country, name='add_country'),

    path('orders/get_customers', views.get_customers, name='get_customers'),
    path('order/<int:order_number>/get_customers', views.get_customers, name='get_order_customers'),
    path('orders/check_customer', views.check_customer, name='check_customer'),
    path('orders/add_customer', views.add_customer, name='add_customer'),

    path('orders/get_affiliates', views.get_affiliates, name='get_affiliates'),
    path('order/<int:order_number>/get_affiliates', views.get_affiliates, name='get_order_affiliates'),
    path('orders/check_affiliate', views.check_affiliate, name='check_affiliate'),
    path('orders/add_affiliate', views.add_affiliate, name='add_affiliate'),

    path('orders/get_divisions', views.get_divisions, name='get_divisions'),
    path('order/<int:order_number>/get_divisions', views.get_divisions, name='get_order_divisions'),
    path('orders/check_division', views.check_division, name='check_division'),
    path('orders/add_division', views.add_division, name='add_division'),

    path('orders/get_objects', views.get_objects, name='get_objects'),
    path('order/<int:order_number>/get_objects', views.get_objects, name='get_order_objects'),
    path('orders/get_all_objects', views.get_all_objects, name='get_all_objects'),
    path('order/<int:order_number>/get_all_objects', views.get_all_objects, name='get_order_all_objects'),
    path('orders/check_order_object', views.check_order_object, name='check_order_object'),
    path('orders/add_order_object', views.add_order_object, name='add_order_object'),

    path('orders/get_equipments', views.get_equipments, name='get_equipments'),
    path('order/<int:order_number>/get_equipments', views.get_equipments, name='get_order_equipments'),
    path('orders/check_equipment', views.check_equipment, name='check_equipment'),
    path('orders/add_equipment', views.add_equipment, name='add_equipment'),

    path('orders/get_pqs', views.get_pqs, name='get_pqs'),
    path('order/<int:order_number>/get_pqs', views.get_pqs, name='get_order_pqs'),
    path('orders/check_pq', views.check_pq, name='check_pq'),
    path('orders/add_pq', views.add_pq, name='add_pq'),

    path('orders/get_works', views.get_works, name='get_works'),
    path('order/<int:order_number>/get_works', views.get_works, name='get_order_works'),
    path('orders/check_work', views.check_work, name='check_work'),
    path('orders/add_work', views.add_work, name='add_work'),

    path('orders/get_intermediary', views.get_intermediary, name='get_intermediary'),
    path('order/<int:order_number>/get_intermediary', views.get_intermediary, name='get_order_intermediary'),
    path('orders/check_intermediary', views.check_intermediary, name='check_intermediary'),
    path('orders/add_intermediary', views.add_intermediary, name='add_intermediary'),

    path('orders/get_designer', views.get_designer, name='get_designer'),
    path('order/<int:order_number>/get_designer', views.get_designer, name='get_order_designer'),
    path('orders/check_designer', views.check_designer, name='check_designer'),
    path('orders/add_designer', views.add_designer, name='add_designer'),

    path('orders/get_manager', views.get_manager, name='get_manager'),
    path('order/<int:order_number>/get_manager', views.get_manager, name='get_order_manager'),

    path('orders/next_number/', views.get_next_order_number, name='orders_next_number'),
    #path('orders/', views.orders, name='orders'),
    path('orders/', views.orders_update, name='orders'),
    path('orders/orders_data', views.orders_data, name='orders_data'),
    path('add_order', views.add_order, name='add_order'),
    path('add_order_update', views.add_order_update, name='add_order_update'),
    path('order/<int:order_number>/', views.order_details, name='order_details'),
    path('order/<int:order_number>/order_detail_data', views.order_detail_data, name='order_detail_data'),
    path('order/<int:order_number>/order_edit', views.order_edit, name='order_edit'),
    path('order/<int:order_number>/edit_order_update', views.edit_order_update, name='edit_order_update'),
    #path('order/<int:order_number>/recent-actions', views.recent_actions, name='recent_actions'),
    path('order/<int:order_number>/order_history_view/', views.order_history_view, name='order_history_view'),
    path('order/<int:order_number>/upload_file/', views.upload_file, name='upload_file'),
    path('track_modal_open/', views.track_modal_open, name='track_modal_open'),

    # path('orders/get_device_rza', views.get_device_rza, name='get_device_rza'),
    # path('order/<int:order_number>/get_mod_rza', views.get_mod_rza, name='get_mod_rza'),
    # path('order/<int:order_number>/get_device_rza', views.get_device_rza, name='get_order_device_rza'),
    # path('order/<int:order_number>/add_new_device_to_order/', views.add_new_device_to_order, name='add_new_device_to_order'),

    path('catalog', views.catalog, name='catalog'),
    path('catalog/devices_relay_terminals', views.devices_relay_terminals, name='devices_relay_terminals'),
    path('catalog/devices_relay_terminals/relay_terminals_data', views.relay_terminals_data, name='relay_terminals_data'),
    path('add_relay_terminal', views.add_relay_terminal, name='add_relay_terminal'),
    path('delete_relay_terminal/<int:terminal_id>/', views.delete_relay_terminal, name='delete_relay_terminal'),
    path('delete_multiple_relay_terminals/', views.delete_multiple_relay_terminals, name='delete_multiple_relay_terminals'),
    path('get_relay_terminal/<int:terminal_id>/', views.get_relay_terminal, name='get_relay_terminal'),
    path('edit_relay_terminal/', views.edit_relay_terminal, name='edit_relay_terminal'),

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


    path('products', views.products, name='products'),
    path('personal', views.personal, name='personal'),

    path('directories', views.directories, name='directories'),

    path('directories/customer_directory', views.directory_customers, name='directory_customers'),
    path('directories/directory_customers/customers_data', views.customers_data, name='customers_data'),
    path('delete-customer/<int:customer_id>/', views.delete_customer, name='delete_customer'),
    path('delete-multiple-customers/', views.delete_multiple_customers, name='delete_multiple_customers'),
    path('get-customer/<int:customer_id>/', views.get_customer, name='get_customer'),
    path('edit-customer/', views.edit_customer, name='edit_customer'),
    path('add-customer-directory/', views.add_customer_directory, name='add_customer_directory'),

    path('directories/directory_affiliates', views.directory_affiliates, name='directory_affiliates'),
    path('directories/directory_affiliates/affiliates_data', views.affiliates_data, name='affiliates_data'),
    path('delete-affiliate/<int:affiliate_id>/', views.delete_affiliate, name='delete_affiliate'),
    path('delete-multiple-affiliates/', views.delete_multiple_affiliates, name='delete_multiple_affiliates'),
    path('get-affiliate/<int:affiliate_id>/', views.get_affiliate, name='get_affiliate'),
    path('edit-affiliate/', views.edit_affiliate, name='edit_affiliate'),
    path('add-affiliate-directory/', views.add_affiliate_directory, name='add_affiliate_directory'),

    path('directories/directory_divisions', views.directory_divisions, name='directory_divisions'),
    path('directories/directory_divisions/divisions_data', views.divisions_data, name='divisions_data'),
    path('delete-division/<int:division_id>/', views.delete_division, name='delete_division'),
    path('delete-multiple-divisions/', views.delete_multiple_divisions, name='delete_multiple_divisions'),
    path('get-division/<int:division_id>/', views.get_division, name='get_division'),
    path('edit-division/', views.edit_division, name='edit_division'),
    path('add-division-directory/', views.add_division_directory, name='add_division_directory'),

    path('directories/directory_objects', views.directory_objects, name='directory_objects'),
    path('directories/directory_objects/objects_data', views.objects_data, name='objects_data'),
    path('delete-object/<int:object_id>/', views.delete_object, name='delete_object'),
    path('delete-multiple-objects/', views.delete_multiple_objects, name='delete_multiple_objects'),
    path('get-object/<int:object_id>/', views.get_object_dir, name='get_object'),
    path('edit-object/', views.edit_object, name='edit_object'),
    path('add-object-directory/', views.add_object_directory, name='add_object_directory'),

    path('directories/directory_intermediaries', views.directory_intermediaries, name='directory_intermediaries'),
    path('directories/directory_intermediaries/intermediaries_data', views.intermediaries_data, name='intermediaries_data'),
    path('delete-intermediary/<int:intermediary_id>/', views.delete_intermediary, name='delete_intermediary'),
    path('delete-multiple-intermediaries/', views.delete_multiple_intermediaries, name='delete_multiple_intermediaries'),
    path('get-intermediary/<int:intermediary_id>/', views.get_intermediary_dir, name='get_intermediary'),
    path('edit-intermediary/', views.edit_intermediary, name='edit_intermediary'),
    path('add-intermediary-directory/', views.add_intermediary_directory, name='add_intermediary_directory'),

    path('directories/directory_pqs', views.directory_pqs, name='directory_pqs'),
    path('directories/directory_pqs/pqs_data', views.pqs_data, name='pqs_data'),
    path('delete-pq/<int:pq_id>/', views.delete_pq, name='delete_pq'),
    path('delete-multiple-pqs/', views.delete_multiple_pqs, name='delete_multiple_pqs'),
    path('get-pq/<int:pq_id>/', views.get_pq_dir, name='get_pq'),
    path('edit-pq/', views.edit_pq, name='edit_pq'),
    path('add-pq-directory/', views.add_pq_directory, name='add_pq_directory'),

    path('add_contact/', views.add_contact, name='add_contact'),

    path('faq', views.faq, name='faq'),
    path('about', views.about, name='about'),
    path('sign_up', views.sign_up, name='sign_up'),

    path('order/<int:order_number>/update-contract-main', views.update_contract_main, name='update_contract_main'),
    path('order/<int:order_number>/update-contract-condition', views.update_contract_condition, name='update_contract_condition'),
    path('order/<int:order_number>/update_contract_status', views.update_contract_status, name='update_contract_status'),

    path('order/<int:order_number>/<int:pq_id>/check_tco/', views.check_tco, name='check_tco'),
    path('order/<int:order_number>/create_tco', views.create_tco, name='create_tco'),
    path('update-tco/<int:tco_id>/', views.update_tco, name='update_tco'),
    path('tco/<int:tco_id>/doc/', views.generate_tco_doc, name='generate_tco_doc'),
    path('order/<int:order_number>/update_pq_from_order', views.update_pq_from_order, name='update_pq_from_order'),
    path('order/<int:order_number>/delete_pq_from_order', views.delete_pq_from_order, name='delete_pq_from_order'),

    path('order/<int:order_number>/specification_data', views.specification_data, name='specification_data'),
    path('api/get_device_types/', views.get_device_types, name='get_device_types'),
    path('get_existing_specifications/', views.get_existing_specifications, name='get_existing_specifications'),
    path('api/specifications/<int:spec_id>/groups/', views.api_spec_groups, name='api_spec_groups'),
    path('api/<int:order_number>/get_tco_order_objects/', views.get_tco_order_objects, name='get_tco_order_objects'),

    path('get_tco_manager/', views.get_tco_manager, name='get_tco_manager'),
    path('get_tco_works/', views.get_tco_works, name='get_tco_works'),
    path('get_cities/', views.get_cities, name='get_cities'),

    path('api/orders/', views.api_orders, name='api_orders'),
    path('api/tcos/', views.api_tcos, name='api_tcos'),
    path('api/participants/', views.api_participants, name='api_participants'),
    path('api/specifications/', views.api_specifications, name='api_specifications'),
    path('api/specifications/<int:spec_id>/devices/', views.api_specification_devices, name='api_specification_devices'),
    path('api/typical-schemes/', views.api_typical_schemes, name='api_typical_schemes'),
    path('api/typical-schemes/<int:scheme_id>/devices/', views.api_typical_scheme_devices,
       name='api_typical_scheme_devices'),
    path('api/create-specification/', views.api_create_specification, name='api_create_specification'),

    path('api/get_device_rza/', views.get_device_rza, name='get_device_rza'),
    path('api/get_mod_rza/', views.get_mod_rza, name='get_mod_rza'),

    path('api/get_parameter_to_spec/', views.get_parameter_to_spec, name='get_parameter_to_spec'),



#    path('order/<str:order_id>', views.view_order, name='order'),
#    # Path to Edit Order
#    path('edit_order', views.edit_order, name='edit_order'),
#    # Path to Delete Order
#    path('delete_order/<str:order_id>', views.delete_order, name='delete_order')
] + static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
