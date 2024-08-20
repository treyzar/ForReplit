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

    path('orders/get_contacts', views.get_contacts, name='get_contacts'),
    path('order/<int:order_number>/get_contacts', views.get_contacts, name='get_order_contacts'),
    path('orders/add_contact', views.add_contact, name='add_contact'),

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

    path('orders/', views.orders, name='orders'),
    path('orders/orders_data', views.orders_data, name='orders_data'),
    path('add_order', views.add_order, name='add_order'),
    path('order/<int:order_number>/', views.order_details, name='order_details'),
    path('order/<int:order_number>/info', views.DeviceTableView.as_view(), name='order_device_info'),
    path('order/<int:order_number>/order_edit', views.order_edit, name='order_edit'),
    #path('order/<int:order_number>/recent-actions', views.recent_actions, name='recent_actions'),
    path('order/<int:order_number>/order_history_view/', views.order_history_view, name='order_history_view'),
    path('order/<int:order_number>/upload_file/', views.upload_file, name='upload_file'),
    path('track_modal_open/', views.track_modal_open, name='track_modal_open'),

    path('orders/get_device_rza', views.get_device_rza, name='get_device_rza'),
    path('order/<int:order_number>/get_mod_rza', views.get_mod_rza, name='get_mod_rza'),
    path('order/<int:order_number>/get_device_rza', views.get_device_rza, name='get_order_device_rza'),
    path('order/<int:order_number>/add_new_device_to_order/', views.add_new_device_to_order, name='add_new_device_to_order'),

    path('catalog', views.catalog, name='catalog'),
    path('product_range', views.devices, name='product_range'),

    path('products', views.products, name='products'),
    path('personal', views.personal, name='personal'),


    path('faq', views.faq, name='faq'),
    path('about', views.about, name='about'),
    path('sign_up', views.sign_up, name='sign_up'),

    path('order/<int:order_number>/update-contract-number', views.update_contract_number, name='update_contract_number'),
    path('order/<int:order_number>/update-contract-date', views.update_contract_date, name='update_contract_date'),
    path('order/<int:order_number>/update-contract-amount', views.update_contract_amount, name='update_contract_amount'),
    path('order/<int:order_number>/update-order-intermediary', views.update_order_intermediary, name='update_order_intermediary'),
    path('order/<int:order_number>/update-contract-advance', views.update_contract_advance, name='update_contract_advance'),
    path('order/<int:order_number>/update-contract-intermediate-payment', views.update_contract_intermediate_payment, name='update_contract_intermediate_payment'),
    path('order/<int:order_number>/update-contract-post-payment', views.update_contract_post_payment, name='update_contract_post_payment'),
    path('order/<int:order_number>/update-contract-payment-deadline', views.update_contract_payment_deadline, name='update_contract_payment_deadline'),
    path('order/<int:order_number>/update-order-ship-date', views.update_order_ship_date, name='update_order_ship_date'),
    path('order/<int:order_number>/update_contract_status', views.update_contract_status, name='update_contract_status'),




#    path('order/<str:order_id>', views.view_order, name='order'),
#    # Path to Edit Order
#    path('edit_order', views.edit_order, name='edit_order'),
#    # Path to Delete Order
#    path('delete_order/<str:order_id>', views.delete_order, name='delete_order')
] + static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
