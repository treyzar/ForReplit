from decimal import Decimal, InvalidOperation

import logging
from html import escape

# from django.core import serializers
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator, EmptyPage, PageNotAnInteger
from django.db.models.functions import Concat, Cast
from django.db import transaction, IntegrityError
from django.forms.models import model_to_dict
from django.shortcuts import render, reverse, redirect
from django.http import HttpResponseRedirect, HttpResponse, JsonResponse, HttpResponseBadRequest
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views import generic, View
from django.views.decorators.csrf import csrf_exempt, csrf_protect
from docxtpl import DocxTemplate
# from rest_framework import generics, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.request import Request
# from .models import *
# from users.models import User
from django.contrib import messages
from simple_history.models import DeletedObject

from otm_app.settings import RUSSIAN_STOP_WORDS
from .forms import *
from devices.forms import *
# from django.views.generic import View
from rest_framework.views import APIView
# from rest_framework.permissions import IsAuthenticated
# import logging
from django.shortcuts import get_object_or_404
import json
from django.views.decorators.http import require_GET, require_POST, require_http_methods
# from rest_framework.decorators import api_view
from .serializers import OrderSerializer, CustomerSerializer, AffiliateSerializer, DivisionSerializer, ObjectSerializer, \
    IntermediarySerializer, PQSerializer, EquipmentSerializer
from django.core.cache import cache
from django.db.models import Q, F, Value, ManyToManyField, When, CharField, Case, Count, Sum, IntegerField, Subquery


# from silk.profiling.profiler import silk_profile

@login_required
def get_next_order_number(request):
    max_no = Order.objects.aggregate(Max('order_number'))['order_number__max'] or 0
    return JsonResponse({'next': max_no + 1})


@require_GET
@login_required
def get_countries(request, order_number=None):
    if order_number is not None:
        queryset = Country.objects.all()

        # Получаем поисковый запрос 'q', если он есть
        search_query = request.GET.get('q', None)

        # Если 'q' передан и он не пустой, фильтруем queryset
        if search_query:
            queryset = queryset.filter(country__icontains=search_query)

        # Преобразуем данные в нужный формат и возвращаем как JSON
        data = list(queryset.values('id', 'country'))
        return JsonResponse(data, safe=False)
    else:
        queryset = Country.objects.all()

        # Получаем поисковый запрос 'q', если он есть
        search_query = request.GET.get('q', None)

        # Если 'q' передан и он не пустой, фильтруем queryset
        if search_query:
            queryset = queryset.filter(country__icontains=search_query)

        # Преобразуем данные в нужный формат и возвращаем как JSON
        data = list(queryset.values('id', 'country'))
        return JsonResponse(data, safe=False)


@require_POST
@login_required
def check_country(request):
    existing_country = request.POST.get('country')
    if existing_country:
        country_exists = Country.objects.filter(country=existing_country).exists()
        data = {
            'exists': country_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid country data'}, status=400)


@require_POST
@login_required
def add_country(request):
    new_country = request.POST.get('country')
    if new_country:
        country = Country.objects.create(country=new_country)
        data = {
            'id': country.id,
            'country': country.country
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid country data'}, status=400)


@require_GET
@login_required
def get_customers(request, order_number=None):
    country_id = request.GET.get('countryId', None)
    if order_number is not None:
        if country_id:
            customers = Customer.objects.filter(country_id=country_id).values('id', 'customer')
            return JsonResponse(list(customers), safe=False)
        else:
            return JsonResponse([], safe=False)
    else:
        if country_id:
            customers = Customer.objects.filter(country_id=country_id).values('id', 'customer')
            return JsonResponse(list(customers), safe=False)
        else:
            return JsonResponse([], safe=False)


@require_POST
@login_required
def check_customer(request):
    existing_customer = request.POST.get('customer')
    if existing_customer:
        customer_exists = Customer.objects.filter(customer=existing_customer).exists()
        data = {
            'exists': customer_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid customer data'}, status=400)


@require_POST
@login_required
def add_customer(request):
    new_customer = request.POST.get('customerName')
    new_customer_full = request.POST.get('customerFullName')
    new_country_id = request.POST.get('countryId')
    if new_customer:
        customer = Customer.objects.create(customer=new_customer, customer_full=new_customer_full,
                                           country_id=new_country_id)
        data = {
            'id': customer.id,
            'customer': customer.customer,
            'customer_full': new_customer_full,
            'country_id': customer.country_id
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid customer data'}, status=400)


@require_GET
@login_required
def get_affiliates(request, order_number=None):
    customer_id = request.GET.get('customerIds', None)
    if order_number is not None:
        if customer_id:
            affiliates = Affiliate.objects.filter(customer_id=customer_id).values('id', 'affiliate')
            return JsonResponse(list(affiliates), safe=False)
        else:
            return JsonResponse([], safe=False)
    else:
        if customer_id:
            affiliates = Affiliate.objects.filter(customer_id=customer_id).values('id', 'affiliate')
            return JsonResponse(list(affiliates), safe=False)
        else:
            return JsonResponse([], safe=False)


@require_POST
@login_required
def check_affiliate(request):
    existing_affiliate = request.POST.get('affiliate')
    if existing_affiliate:
        affiliate_exists = Affiliate.objects.filter(affiliate=existing_affiliate).exists()
        data = {
            'exists': affiliate_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid affiliate data'}, status=400)


@require_POST
@login_required
def add_affiliate(request):
    new_affiliate = request.POST.get('affiliateName')
    new_affiliate_full = request.POST.get('affiliateFullName')
    new_customer_id = request.POST.get('customerId')
    if new_affiliate:
        affiliate = Affiliate.objects.create(affiliate=new_affiliate, affiliate_full=new_affiliate_full,
                                             customer_id=new_customer_id)
        data = {
            'id': affiliate.id,
            'affiliate': affiliate.affiliate,
            'customer_id': affiliate.customer_id
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid affiliate data'}, status=400)


@require_GET
@login_required
def get_divisions(request, order_number=None):
    affiliate_ids = request.GET.getlist('affiliateIds[]')

    # Всегда используем select_related для оптимизации запроса
    divisions = Division.objects.filter(affiliate_id__in=affiliate_ids) \
        .select_related('affiliate') \
        .values('id', 'division', 'affiliate__affiliate')

    # Формируем данные с названием филиала
    data = [
        {
            'id': item['id'],
            'division': f"{item['division']} [{item['affiliate__affiliate']}]"  # Форматируем строку
        }
        for item in divisions
    ]

    return JsonResponse(data, safe=False)


@require_POST
@login_required
def check_division(request):
    existing_division = request.POST.get('division')
    existing_affiliate_id = request.POST.get('affiliateId')
    if existing_division:
        division_exists = Division.objects.filter(division=existing_division,
                                                  affiliate_id=existing_affiliate_id).exists()
        data = {
            'exists': division_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid division data'}, status=400)


@require_POST
@login_required
def add_division(request):
    new_division = request.POST.get('divisionName')
    new_affiliate_id = request.POST.get('affiliateId')
    if new_division:
        division = Division.objects.create(division=new_division, affiliate_id=new_affiliate_id)
        data = {
            'id': division.id,
            'division': division.division,
            'affiliate_id': division.affiliate_id
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid division data'}, status=400)


@require_GET
@login_required
def get_objects(request, order_number=None):
    division_ids = request.GET.getlist('divisionIds[]')

    objects_order = Object.objects.filter(division_id__in=division_ids) \
        .select_related('division').values('id', 'object', 'division__division')

    data = [
        {
            'id': item['id'],
            'object': f"{item['object']} [{item['division__division']}]"  # Форматируем строку
        }
        for item in objects_order
    ]

    return JsonResponse(data, safe=False)


@require_GET
@login_required
def get_all_objects(request, order_number=None):
    # Берём term из Select2 и переименовываем в search, как в api_tcos
    search = request.GET.get('search', '').strip()
    page = int(request.GET.get('page', 1))
    per_page = 20

    qs = Object.objects.all()
    if order_number is not None:
        qs = qs.filter(object__icontains=search)

    # Фильтрация по строке поиска
    if search:
        qs = qs.filter(object__icontains=search)

    # Пагинация
    paginator = Paginator(qs, per_page)
    try:
        page_obj = paginator.page(page)
    except EmptyPage:
        page_obj = paginator.page(paginator.num_pages)

    # Формируем ответ в том же виде, что и api_tcos
    data = {
        "results": [
            {"id": obj.id, "text": obj.object}
            for obj in page_obj
        ],
        "pagination": {
            "more": page_obj.has_next()
        }
    }
    return JsonResponse(data, safe=False)


@require_POST
@login_required
def check_order_object(request):
    existing_order_object = request.POST.get('OrderObject')
    existing_division_id = request.POST.get('divisionId')
    if existing_order_object and existing_division_id == '':
        order_object_exists = Object.objects.filter(object=existing_order_object).exists()
        data = {
            'exists': order_object_exists
        }
        return JsonResponse(data)
    else:
        if existing_order_object and existing_division_id != '':
            order_object_exists = Object.objects.filter(object=existing_order_object,
                                                        division_id=existing_division_id).exists()
            data = {
                'exists': order_object_exists
            }
            return JsonResponse(data)
        else:
            return JsonResponse({'error': 'Invalid OrderObject data'}, status=400)


@require_POST
@login_required
def add_order_object(request):
    new_order_object = request.POST.get('OrderObjectName')
    new_division_id = request.POST.get('divisionId')
    if new_order_object and new_division_id is None:
        order_object = Object.objects.create(object=new_order_object, division_id='')
        data = {
            'id': order_object.id,
            'object': order_object.object,
            'division_id': order_object.division_id
        }
        return JsonResponse(data)
    else:
        if new_order_object and new_division_id is not None:
            order_object = Object.objects.create(object=new_order_object, division_id=new_division_id)
            data = {
                'id': order_object.id,
                'object': order_object.object,
                'division_id': order_object.division_id
            }
            return JsonResponse(data)
        else:
            return JsonResponse({'error': 'Invalid division data'}, status=400)


@require_GET
@login_required
def get_equipments(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Equipment.objects.all().filter(equipment__icontains=q).values('id', 'equipment')
            json = list(data)
            return JsonResponse(json, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Equipment.objects.all().filter(equipment__icontains=q).values('id', 'equipment')
            json = list(data)
            return JsonResponse(json, safe=False)


@require_POST
@login_required
def check_equipment(request):
    existing_equipment = request.POST.get('equipment')
    if existing_equipment:
        equipment_exists = Equipment.objects.filter(equipment=existing_equipment).exists()
        data = {
            'exists': equipment_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid equipment data'}, status=400)


@require_POST
@login_required
def add_equipment(request):
    new_equipment = request.POST.get('equipment')
    if new_equipment:
        equipment = Equipment.objects.create(equipment=new_equipment)
        data = {
            'id': equipment.id,
            'equipment': equipment.equipment
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid equipment data'}, status=400)


@require_GET
@login_required
def get_pqs(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = PQ.objects.all().filter(pq__icontains=q).values('id', 'pq')
            json = list(data)
            return JsonResponse(json, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = PQ.objects.all().filter(pq__icontains=q).values('id', 'pq')
            json = list(data)
            return JsonResponse(json, safe=False)


@require_POST
@login_required
def check_pq(request):
    existing_pq = request.POST.get('pq')
    if existing_pq:
        pq_exists = PQ.objects.filter(pq=existing_pq).exists()
        data = {
            'exists': pq_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid pq data'}, status=400)


@require_POST
@login_required
def add_pq(request):
    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Неправильный формат JSON'}, status=400)

    pq_short = payload.get('pq')
    pq_full = payload.get('pq_full', '')
    contacts = payload.get('contacts', [])

    if not pq_short:
        return JsonResponse({'error': 'Не задано поле pq'}, status=400)

    pq = PQ.objects.create(pq=pq_short, pq_full=pq_full)

    for c in contacts:
        name = c.get('name')
        if not name:
            continue
        contact = Contact.objects.create(
            name=name,
            post=c.get('post', ''),
            email=c.get('email', ''),
            phone=c.get('phone', ''),
            address=c.get('address', ''),
        )
        contact.pqs.add(pq)

    return JsonResponse({'id': pq.id, 'pq': pq.pq})


@require_GET
@login_required
def get_works(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = TypeOfWork.objects.all().filter(TypeOfWork__icontains=q).values('id', 'TypeOfWork')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = TypeOfWork.objects.all().filter(TypeOfWork__icontains=q).values('id', 'TypeOfWork')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)


@require_POST
@login_required
def check_work(request):
    existing_work = request.POST.get('TypeOfWork')
    if existing_work:
        work_exists = TypeOfWork.objects.filter(TypeOfWork=existing_work).exists()
        data = {
            'exists': work_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid work data'}, status=400)


@require_POST
@login_required
def add_work(request):
    new_work = request.POST.get('TypeOfWork')
    if new_work:
        work = TypeOfWork.objects.create(TypeOfWork=new_work)
        data = {
            'id': work.id,
            'TypeOfWork': work.TypeOfWork
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid work data'}, status=400)


@require_GET
@login_required
def get_intermediary(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Intermediary.objects.all().filter(intermediary__icontains=q).values('id', 'intermediary')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Intermediary.objects.all().filter(intermediary__icontains=q).values('id', 'intermediary')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)


@require_POST
@login_required
def check_intermediary(request):
    existing_intermediary = request.POST.get('intermediary')
    if existing_intermediary:
        intermediary_exists = Intermediary.objects.filter(intermediary=existing_intermediary).exists()
        data = {
            'exists': intermediary_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid intermediary data'}, status=400)


@require_POST
@login_required
def add_intermediary(request):
    new_intermediary = request.POST.get('intermediary')
    if new_intermediary:
        intermediary = Intermediary.objects.create(intermediary=new_intermediary)
        data = {
            'id': intermediary.id,
            'intermediary': intermediary.intermediary
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid intermediary data'}, status=400)


@require_GET
@login_required
def get_designer(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Designer.objects.all().filter(designer__icontains=q).values('id', 'designer')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Designer.objects.all().filter(designer__icontains=q).values('id', 'designer')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)


@require_POST
@login_required
def check_designer(request):
    existing_designer = request.POST.get('designer')
    if existing_designer:
        designer_exists = Designer.objects.filter(designer=existing_designer).exists()
        data = {
            'exists': designer_exists
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid designer data'}, status=400)


@require_POST
@login_required
def add_designer(request):
    new_designer = request.POST.get('designer')
    if new_designer:
        designer = Designer.objects.create(designer=new_designer)
        data = {
            'id': designer.id,
            'designer': designer.designer
        }
        return JsonResponse(data)
    else:
        return JsonResponse({'error': 'Invalid designer data'}, status=400)


@login_required
def get_manager(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = User.objects.filter(groups__name='менеджер по региону').filter(
                Q(first_name__icontains=q) | Q(last_name__icontains=q)
            ).values('id',
                     'first_name',
                     'last_name')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
        else:
            data = User.objects.filter(groups__name='менеджер по региону').values('id',
                                                                                  'first_name',
                                                                                  'last_name')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = User.objects.filter(groups__name='менеджер по региону').filter(
                Q(first_name__icontains=q) | Q(last_name__icontains=q)
            ).values('id',
                     'first_name',
                     'last_name')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
        else:
            data = User.objects.filter(groups__name='менеджер по региону').values('id',
                                                                                  'first_name',
                                                                                  'last_name')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)


@require_GET
@login_required
def get_related_orders(request, order_number=None):
    if order_number is not None:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Order.objects.all().filter(order_number__icontains=q).values('id', 'order_number')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
        else:
            data = Order.objects.all().values('id', 'order_number')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
    else:
        if 'q' in request.GET:
            q = request.GET.get('q')
            data = Order.objects.all().filter(order_number__icontains=q).values('id', 'order_number')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)
        else:
            data = Order.objects.all().values('id', 'order_number')
            json_data = list(data)
            return JsonResponse(json_data, safe=False)


@login_required
def orders(request, *args, **kwargs):
    return render(request, 'main/orders.html')


def orders_update(request, *args, **kwargs):
    return render(request, 'main/orders_update.html')


# Настройка логирования
logging.basicConfig(level=logging.DEBUG)


@login_required
def orders_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = Order.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(order_number__icontains=term) |
                        Q(related_orders__order_number__icontains=term) |
                        Q(country__country__icontains=term) |
                        Q(customer__customer__icontains=term) |
                        Q(affiliates__affiliate__icontains=term) |
                        Q(divisions__division__icontains=term) |
                        Q(objects_order__object__icontains=term) |
                        Q(equipments__equipment__icontains=term) |
                        Q(equipments_zip__equipment__icontains=term) |
                        Q(works__TypeOfWork__icontains=term) |
                        Q(pqs__pq__icontains=term) |
                        Q(tender_number__icontains=term) |
                        Q(order_status__icontains=term) |
                        Q(ship_date__icontains=term) |
                        Q(note__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = Order.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs.select_related("country", "customer") \
        .prefetch_related("related_orders", "affiliates", "divisions", "objects_order",
                          "works", "equipments", "pqs", "equipments_zip")

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = [
        'order_number', 'related_orders__order_number', 'country__country',
        'customer__customer', 'affiliates__affiliate', 'divisions__division',
        'objects_order__object', 'equipments__equipment', 'equipments_zip__equipment',
        'works__TypeOfWork', 'tender_number', 'pqs__pq', 'order_status', 'ship_date'
    ]

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('-order_number')
    else:
        qs = qs.order_by('-order_number')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = OrderSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        # cust_id = od.get('customer_id')
        # cust_name = od.get('customer') or ''
        # if cust_id is not None:
        #     customer_display = f"[{cust_id}] {cust_name}"
        # else:
        #     customer_display = cust_name

        equipment_items = []
        for item in od.get('equipments', []):
            equipment_items.append(item)
        for item in od.get('equipments_zip', []):
            equipment_items.append(f"{item} [ЗИП]")

        combined_equipments = '; <br>'.join(equipment_items)

        data.append({
            'order_number': od['order_number'],
            'related_orders': '; <br>'.join(od.get('related_orders', [])),
            'country': od.get('country', ''),
            # 'customer': customer_display,
            'customer': od.get('customer', ''),
            'affiliates': '; <br>'.join(od.get('affiliates', [])),
            'divisions': '; <br>'.join(od.get('divisions', [])),
            'objects_order': '; <br>'.join(od.get('objects_order', [])),
            'equipments': combined_equipments,
            'works': '; <br>'.join(od.get('works', [])),
            'pqs': '; <br>'.join(od.get('pqs', [])),
            'tender_number': od['tender_number'],
            'order_status': od['order_status'],
            'ship_date': od['ship_date'],
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


def find_missing_order_numbers(request):
    """
    Находит пропущенные номера заказов и возвращает их в виде списка
    и сгруппированных диапазонов.
    """
    # Получаем все номера заказов как QuerySet
    order_numbers_qs = Order.objects.annotate(
        order_number_int=Cast('order_number', IntegerField())
    ).values_list('order_number_int', flat=True).order_by('order_number_int')

    # Используем .first() и .last() для получения первого и последнего элементов
    min_num = order_numbers_qs.first()
    max_num = order_numbers_qs.last()

    # Проверяем, есть ли вообще номера в базе
    if min_num is None:
        return JsonResponse({'missing_formatted': []})

    # Преобразуем QuerySet в set для сверхбыстрой проверки наличия
    existing_numbers_set = set(order_numbers_qs)

    missing = []

    # Итерируемся по полному диапазону от min до max
    for num in range(min_num, max_num + 1):
        if num not in existing_numbers_set:
            missing.append(num)

    # Группируем последовательные номера в диапазоны для удобного отображения
    if not missing:
        return JsonResponse({'missing_formatted': []})

    ranges = []
    start = missing[0]
    for i in range(1, len(missing)):
        if missing[i] != missing[i - 1] + 1:
            end = missing[i - 1]
            if start == end:
                ranges.append(str(start))
            else:
                ranges.append(f"{start}-{end}")
            start = missing[i]

    # Добавляем последний диапазон или число
    end = missing[-1]
    if start == end:
        ranges.append(str(start))
    else:
        ranges.append(f"{start}-{end}")

    return JsonResponse({'missing_formatted': ranges})


@login_required
@require_POST
def add_order_update(request):
    """
    Принимает JSON с полями заказа, валидирует через OrderForm,
    сохраняет заказ и создаёт папку на диске.
    Возвращает JSON { success: True, order_id: ... } или { success: False, errors: {...} }.
    """
    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse(
            {'success': False, 'errors': {'__all__': ['Некорректный формат JSON']}},
            status=400
        )

    # Используем Django Form для валидации
    form = OrderForm(data)
    if not form.is_valid():
        # form.errors — dict: поле → список сообщений
        return JsonResponse({'success': False, 'errors': form.errors}, status=400)

    # Сохраняем модель
    with transaction.atomic():
        # блокируем строки, чтобы избежать гонок
        last = Order.objects.select_for_update().aggregate(max_num=Max('order_number'))['max_num'] or 0
        new_number = last + 1

        # сохраняем новый заказ с уникальным номером
        order = form.save(commit=False)
        order.order_number = new_number
        order.save()
        form.save_m2m()

        # 2) Работа с OrderPQ — теперь у order есть PK, можно безопасно писать в промежуточную модель
        OrderPQ.objects.filter(order=order).delete()
        for idx, pq in enumerate(form.cleaned_data.get('pqs', []), start=1):
            OrderPQ.objects.create(order=order, pq=pq, order_index=idx)

    # Создание папки на локальном диске по заданному пути
    folder_path = '/home/marketing/disk_otm/dogovor/' + str(order.order_number)  # Адрес, где будет лежать папка
    os.makedirs(folder_path, exist_ok=True)  # Создание папки, если она не существует

    # Успешный ответ
    return JsonResponse({'success': True, 'order_id': order.pk})


@login_required
def order_details(request, order_number):
    order = get_object_or_404(Order, order_number=order_number)
    contract = Contract.objects.filter(order=order).first()
    tco = TechnicalCommercialOffer.objects.filter(order=order).order_by('-version')
    form = OrderForm(instance=order)
    form_device_type = DeviceTypeForm(instance=order)
    form_terminal = TerminalInOrderForm(instance=order)  # вернуть потом, когда будет привязка к объекту (order=order)
    form_cabinet = CabinetInOrderForm(instance=order)
    form_panel = PanelInOrderForm(instance=order)
    form_power_device = PowerDeviceInOrderForm(instance=order)
    form_nku = NkuInOrderForm(instance=order)
    form_inbres = InbresInOrderForm(instance=order)
    form_related = RelatedDeviceInOrderForm(instance=order)
    form_soft = SoftInOrderForm(instance=order)
    form_zip_terminal = ZipTerminalInOrderForm(instance=order)
    form_zip_cabinet = ZipCabinetInOrderForm(instance=order)
    form_other = OtherDeviceInOrderForm(instance=order)
    actions = UserAction.objects.filter(order=order).order_by('-timestamp')
    history = order.history.all()  # Получение всех исторических записей для данного заказа

    files = [{'name': os.path.basename(file.file_otm.name), 'url': file.file_otm.url, 'size': file.file_otm.size,
              'time': file.upload_time} for file in order.file_otm.all()]
    terminal_in_order = TerminalInOrder.objects.filter(order_number=order.id)
    cabinet_in_order = CabinetInOrder.objects.filter(order_number=order.id)
    panel_in_order = PanelInOrder.objects.filter(order_number=order.id)
    power_in_order = PowerDeviceInOrder.objects.filter(order_number=order.id)
    objects_order = order.objects_order.all()
    terminal_not_in_object = TerminalInOrder.objects.filter(terminal_in_object=None)
    intermediary_form = IntermediaryForm(instance=order)
    pq_form = PqForm(instance=order)

    # Подготовка истории заказа с разницей
    history_with_diff = []
    for record in history:
        changes = []
        if record.prev_record:
            diff = record.diff_against(record.prev_record, foreign_keys_are_objs=True)
            for change in diff.changes:
                field = Order._meta.get_field(change.field)
                verbose_name = field.verbose_name
                old_value = change.old
                new_value = change.new

                # Обработка ManyToManyField
                if isinstance(field, ManyToManyField):
                    old_value = ', '.join(
                        [str(item[field.m2m_reverse_field_name()]) for item in change.old] if change.old else [])
                    new_value = ', '.join(
                        [str(item[field.m2m_reverse_field_name()]) for item in change.new] if change.new else [])
                elif isinstance(old_value, DeletedObject):
                    old_value = f"Удаленный объект ({old_value.pk})"
                elif isinstance(new_value, DeletedObject):
                    new_value = f"Удаленный объект ({new_value.pk})"

                # Обработка полей с choices
                if hasattr(field, 'choices') and field.choices:
                    old_value = dict(field.choices).get(old_value, old_value)
                    new_value = dict(field.choices).get(new_value, new_value)

                changes.append({
                    'field': verbose_name,
                    'old': old_value,
                    'new': new_value,
                })
        history_with_diff.append({
            'record': record,
            'changes': changes,
            'history_type': record.history_type,
        })

    # Подготовка истории контракта с разницей
    history_with_diff_contract = []
    if contract:
        history_contract = contract.history_contract.all()
        for record in history_contract:
            changes = []
            if record.prev_record:
                diff = record.diff_against(record.prev_record, foreign_keys_are_objs=True)
                for change in diff.changes:
                    field = Contract._meta.get_field(change.field)
                    verbose_name = field.verbose_name
                    old_value = change.old
                    new_value = change.new

                    # Обработка ManyToManyField
                    if isinstance(field, ManyToManyField):
                        old_value = ', '.join(
                            [str(item[field.m2m_reverse_field_name()]) for item in change.old] if change.old else [])
                        new_value = ', '.join(
                            [str(item[field.m2m_reverse_field_name()]) for item in change.new] if change.new else [])
                    elif isinstance(old_value, DeletedObject):
                        old_value = f"Удаленный объект ({old_value.pk})"
                    elif isinstance(new_value, DeletedObject):
                        new_value = f"Удаленный объект ({new_value.pk})"

                    # Обработка полей с choices
                    if hasattr(field, 'choices') and field.choices:
                        old_value = dict(field.choices).get(old_value, old_value)
                        new_value = dict(field.choices).get(new_value, new_value)

                    changes.append({
                        'field': verbose_name,
                        'old': old_value,
                        'new': new_value,
                    })
            history_with_diff_contract.append({
                'record': record,
                'changes': changes,
                'history_type': record.history_type,
            })

    # Получаем участников запроса, отсортированных по полю order_index
    pq_list = (
        order.pqs.through.objects.filter(order=order)
        .select_related('pq')
        .order_by('order_index')
        .prefetch_related('pq__contact_set')
    )

    context = {
        'form_device_type': form_device_type,
        'form_terminal': form_terminal,
        'form_cabinet': form_cabinet,
        'form_panel': form_panel,
        'form_power_device': form_power_device,
        'form_nku': form_nku,
        'form_inbres': form_inbres,
        'form_related': form_related,
        'form_soft': form_soft,
        'form_zip_terminal': form_zip_terminal,
        'form_zip_cabinet': form_zip_cabinet,
        'form_other': form_other,
        'form': form,
        'order': order,
        'contract': contract,
        'tco': tco,
        'order_status': order.order_status,
        'actions': actions,
        'history_with_diff': history_with_diff,
        'history_with_diff_contract': history_with_diff_contract,
        'files': files,
        'terminal_in_order': terminal_in_order,
        'cabinet_in_order': cabinet_in_order,
        'intermediary_form': intermediary_form,
        'pq_form': pq_form,
        'pq_list': pq_list,
    }

    return render(request, 'main/order_details/order_details.html', context)


logger = logging.getLogger(__name__)


@login_required
def order_edit(request, order_number, *args, **kwargs):
    order = get_object_or_404(Order, order_number=order_number)
    if request.method == 'POST':
        form = OrderEditForm(request.POST, instance=order)
        if form.is_valid():
            try:
                form.save()

                # Создаем экземпляр UserAction
                user = request.user if request.user.is_authenticated else None
                user_id = user.id if user else None

                # Получаем экземпляр модели User
                user_instance = User.objects.get(id=user_id) if user_id else None

                action_type = 'addition' if order._state.adding else 'change'
                field_changed = list(form.changed_data)

                # Получаем verbose_name измененного поля
                verbose_names = []
                for field_name in field_changed:
                    field = Order._meta.get_field(field_name)
                    verbose_names.append(field.verbose_name)

                UserAction.objects.create(
                    action_type=action_type,
                    field_changed=', '.join(verbose_names),
                    order=order,
                    user=user_instance
                )
                messages.success(request, "Заказ обновлен", extra_tags='order_edit_success')
                return HttpResponse(status=204)
            except Exception as e:
                logger.error(f"Error saving form: {str(e)}")
                return JsonResponse({'success': False, 'errors': str(e)}, status=500)
        else:
            errors = form.errors.as_json()
            logger.error(f"Form errors: {errors}")
            return JsonResponse({'success': False, 'errors': errors}, status=400)
    else:
        # Получение всех связанных объектов, которые уже выбраны в заказе
        order_related_orders = order.related_orders.all()
        order_affiliates = order.affiliates.all()
        order_divisions = order.divisions.all()
        order_objects_order = order.objects_order.all()
        order_equipments = order.equipments.all()
        order_pqs = order.pqs.all()
        order_works = order.works.all()
        order_contacts = order.contacts.all()

        # Установка queryset для каждого поля в форме
        form = OrderEditForm(instance=order)
        form.fields['related_orders'].queryset = order_related_orders
        form.fields['affiliates'].queryset = order_affiliates
        form.fields['divisions'].queryset = order_divisions
        form.fields['objects_order'].queryset = order_objects_order
        form.fields['equipments'].queryset = order_equipments
        form.fields['pqs'].queryset = order_pqs
        form.fields['works'].queryset = order_works
        form.fields['contacts'].queryset = order_contacts
        context = {
            'form': form,
            'order': order,
        }
        return render(request, 'main/order_details/order_edit.html', context)


@login_required
def edit_order_update(request, order_number, *args, **kwargs):
    order = get_object_or_404(
        Order.objects
        .select_related('country', 'customer', 'intermediary')
        .prefetch_related(
            'related_orders',
            'managers',
            'affiliates',
            'divisions__affiliate',  # чтобы сразу подтянуть affiliate у division
            'objects_order__division',  # чтобы сразу подтянуть division у object
            'equipments',
            'equipments_zip',
            'works',
            'pqs',
            'file_otm',
            'contacts',
        ),
        order_number=order_number
    )

    # Вспомогательная функция для GET для формирования списков {'id', 'text'} с защитой от любых ошибок
    def safe_list(qs, id_attr, text_func):
        result = []
        for obj in qs:
            try:
                text = text_func(obj)
            except Exception:
                text = ''
            result.append({'id': getattr(obj, id_attr), 'text': text})
        return result

    # Новый хелпер для POST: возвращает просто ['текст1', 'текст2', …]
    def safe_text_list(qs, text_func):
        result = []
        for obj in qs:
            try:
                txt = text_func(obj)
            except Exception:
                txt = ''
            result.append(txt)
        return result

    if request.method == 'GET':
        # Базовые данные
        data = model_to_dict(order)

        # Собираем ID связанных объектов
        data.update({
            'related_orders': safe_list(
                order.related_orders.all(),
                'id',
                lambda ro: str(ro.order_number)
            ),
            'country': order.country.id if order.country else None,
            'country_text': order.country.country if order.country else '',
            'customer': order.customer.id if order.customer else None,
            'customer_text': order.customer.customer if order.customer else '',
            'affiliates': safe_list(
                order.affiliates.all(),
                'id',
                lambda a: a.affiliate or ''
            ),
            'divisions': safe_list(
                order.divisions.all(),
                'id',
                lambda d: f"{d.division} [{d.affiliate.affiliate}]" if d.affiliate else d.division or ''
            ),
            'objects_order': safe_list(
                order.objects_order.all(),
                'id',
                lambda o: f"{o.object}"
                          + (f" [{o.division.division}]" if o.division else "")
            ),
            'equipments': safe_list(
                order.equipments.all(),
                'id',
                lambda e: e.equipment or ''
            ),
            'equipments_zip': safe_list(
                order.equipments_zip.all(),
                'id',
                lambda e: e.equipment or ''
            ),
            'works': safe_list(
                order.works.all(),
                'id',
                lambda w: w.TypeOfWork or ''
            ),
            'pqs': safe_list(
                order.pqs.all(),
                'id',
                lambda pq: pq.pq or ''
            ),
            'managers': safe_list(
                order.managers.all(),
                'id',
                lambda u: u.get_full_name()
            ),
            'managers_text': safe_text_list(
                order.managers.all(),
                lambda u: u.get_full_name()
            ),
            'contacts': safe_list(
                order.contacts.all(),
                'id',
                lambda c: f"{c.first_name} {c.last_name}".strip() if c.first_name or c.last_name else str(c)
            ),
            'intermediary': order.intermediary.id if order.intermediary else None,
            'intermediary_text': order.intermediary.intermediary if order.intermediary else '',
        })

        # Теперь вручную добавляем file_otm как список словарей:
        data['file_otm'] = [
            {
                'id': f.id,
                'name': os.path.basename(f.file_otm.name),  # например, имя файла
                'url': f.file_otm.url,  # прямой URL
                'uploaded': f.upload_time.isoformat(),
            }
            for f in order.file_otm.all()
        ]

        # Форматируем даты
        data['start_date'] = order.start_date.isoformat() if order.start_date else None
        data['ship_date'] = order.ship_date.isoformat() if order.ship_date else None

        return JsonResponse(data)

    if request.method == 'POST':
        try:
            payload = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse(
                {'success': False, 'errors': {'__all__': ['Некорректный JSON']}},
                status=400
            )

            # 1) Валидация простых полей через ModelForm
        form = OrderForm(payload, instance=order)
        if not form.is_valid():
            return JsonResponse({'success': False, 'errors': form.errors}, status=400)

        order = form.save()

        data = {
            'country_text': order.country.country if order.country else '',
            'customer_text': order.customer.customer if order.customer else '',
            'managers': [
                {
                    'id': u.id,
                }
                for u in order.managers.all()
            ],
            'managers_text': safe_text_list(
                order.managers.all(),
                lambda u: u.get_full_name()
            ),
            'intermediary_text': order.intermediary.intermediary if order.intermediary else '',
            'affiliates': safe_text_list(
                order.affiliates.all(),
                lambda a: a.affiliate or ''
            ),
            'divisions': safe_text_list(
                order.divisions.all(),
                lambda d: f"{d.division} [{d.affiliate.affiliate}]" if d.affiliate else (d.division or '')
            ),
            'objects_order': safe_text_list(
                order.objects_order.all(),
                lambda o: o.object + (f" [{o.division.division}]" if o.division else '')
            ),
            'equipments': safe_text_list(
                order.equipments.all(),
                lambda e: e.equipment or ''
            ),
            'equipments_zip': safe_text_list(
                order.equipments_zip.all(),
                lambda e: e.equipment or ''
            ),
            'works': safe_text_list(
                order.works.all(),
                lambda w: w.TypeOfWork or ''
            ),
            'pqs': safe_text_list(
                order.pqs.all(),
                lambda pq: pq.pq or ''
            ),
            'contacts': safe_text_list(
                order.contacts.all(),
                lambda contact: contact.Contact or ''
            ),
            'related_orders': [
                {
                    'order_number': ro.order_number,
                    'url': reverse("order_details", args=[ro.order_number])  # Добавляем URL
                }
                for ro in order.related_orders.all()
            ],
            'start_date': order.start_date.isoformat() if order.start_date else '',
            'ship_date': order.ship_date.isoformat() if order.ship_date else '',
            'tender_number': order.tender_number,
            'note': order.note,
            'order_number': order.order_number,
            'order_status': order.order_status,
        }

        return JsonResponse({'success': True, 'order_id': order.id, 'data': data})


@login_required
def get_device_rza(request, order_number=None):
    qs = DeviceRZA.objects.all().select_related('device_category')
    if 'q' in request.GET:
        q = request.GET.get('q')
        qs = qs.filter(rza_code__icontains=q)
    # выбираем поля + связанное имя категории
    data = qs.values(
        'id',
        'rza_code',
        'rza_name_rod',
        'device_category',
        'device_category__device_category'  # имя категории
    )
    # Переименуем ключ в удобный JS-стиль
    result = [
        {
            'id': item['id'],
            'rza_code': item['rza_code'],
            'rza_name_rod': item['rza_name_rod'],
            'device_category': item['device_category'],
            'device_category_name': item['device_category__device_category'],
        }
        for item in data
    ]
    return JsonResponse(result, safe=False)


@login_required
def get_mod_rza(request, order_number=None):
    terminal_id = request.GET.get('terminalId', None)
    if order_number is not None:
        if terminal_id:
            data = ModRZA.objects.all().filter(device_rza=terminal_id).values('id', 'mod_code')
            return JsonResponse(list(data), safe=False)
        else:
            return JsonResponse([], safe=False)
    else:
        if terminal_id:
            data = ModRZA.objects.all().filter(device_rza=terminal_id).values('id', 'mod_code')
            return JsonResponse(list(data), safe=False)
        else:
            return JsonResponse([], safe=False)


@login_required
def add_new_device_to_order(request, order_number):
    order = get_object_or_404(Order, order_number=order_number)

    if request.method == 'POST':
        form_device_type = DeviceTypeForm(request.POST)
        form_terminal = TerminalInOrderForm(
            request.POST)  # Когда добавлю привязку к объекту, то заменить в скобках на (order=order, data=request.POST)
        form_cabinet = CabinetInOrderForm(request.POST)
        form_panel = PanelInOrderForm(request.POST)
        form_power = PowerDeviceInOrderForm(request.POST)

        if form_device_type.is_valid():
            device_type = form_device_type.cleaned_data['device_type']

            if device_type.id == 1:
                if form_terminal.is_valid():
                    quantity_terminal = form_terminal.cleaned_data['quantity_terminal']
                    instances_terminal = []

                    for _ in range(quantity_terminal):
                        instance_terminal = form_terminal.save(commit=False)
                        instance_terminal.order_number = order  # Привязка к заказу
                        instance_terminal.terminal_in_cab = "N"
                        instances_terminal.append(instance_terminal)

                    TerminalInOrder.objects.bulk_create(instances_terminal)
                    messages.success(request, "Оборудование добавлено", extra_tags='add_new_device_to_order_success')
                    return HttpResponseRedirect(reverse('order_details', args=[order_number]))
                else:
                    errors_terminal = form_terminal.errors.as_json()
                    return JsonResponse({'success': False, 'errors_terminal': errors_terminal}, status=400)
            elif device_type.id == 2:
                if form_cabinet.is_valid() and form_terminal.is_valid():
                    terminals_data = json.loads(request.POST.get('terminals'))
                    quantity_cabinet = form_cabinet.cleaned_data['quantity_cabinet']
                    instances_cabinet = []

                    for _ in range(quantity_cabinet):
                        cabinet = CabinetInOrder(order_number=order, device_type_id=device_type.id,
                                                 price_per_cabinet=form_cabinet.cleaned_data['price_per_cabinet'])
                        cabinet.save()

                        for terminal_data in terminals_data:
                            terminal_code = terminal_data['terminal']
                            device_code_instance = DeviceRZA.objects.get(id=terminal_code)
                            terminal_mod = terminal_data['terminal_mod']
                            quantity_terminal = terminal_data['quantity_terminal']

                            if terminal_mod not in '':
                                device_mod_instance = ModRZA.objects.get(id=terminal_mod)

                                for _ in range(int(quantity_terminal)):
                                    terminal = TerminalInOrder.objects.create(
                                        order_number=order,
                                        device_type_id=1,
                                        terminal=device_code_instance,
                                        terminal_in_cab="Y",
                                        terminal_mod=device_mod_instance
                                    )
                                    cabinet.terminal.add(terminal)  # Устанавливаем связь между шкафом и терминалом
                            else:
                                for _ in range(int(quantity_terminal)):
                                    terminal = TerminalInOrder.objects.create(
                                        order_number=order,
                                        device_type_id=1,
                                        terminal=device_code_instance,
                                        terminal_in_cab="Y",
                                    )
                                    cabinet.terminal.add(terminal)  # Устанавливаем связь между шкафом и терминалом
                    messages.success(request, "Оборудование добавлено", extra_tags='add_new_device_to_order_success')
                    return HttpResponseRedirect(reverse('order_details', args=[order_number]))
                else:
                    errors_terminal = form_terminal.errors.as_json()
                    errors_cabinet = form_cabinet.errors.as_json()
                    return JsonResponse({'success': False, 'errors_terminal': errors_terminal,
                                         'errors_cabinet': errors_cabinet}, status=400)
            elif device_type.id == 3:
                if form_panel.is_valid() and form_terminal.is_valid():
                    terminals_data = json.loads(request.POST.get('terminals'))
                    quantity_panel = form_panel.cleaned_data['quantity_panel']

                    for _ in range(quantity_panel):
                        panel = PanelInOrder(order_number=order, device_type_id=device_type.id,
                                             price_per_panel=form_panel.cleaned_data['price_per_panel'])
                        panel.save()

                        for terminal_data in terminals_data:
                            terminal_code = terminal_data['terminal']
                            device_code_instance = DeviceRZA.objects.get(id=terminal_code)
                            terminal_mod = terminal_data['terminal_mod']
                            device_mod_instance = ModRZA.objects.get(id=terminal_mod)
                            quantity_terminal = terminal_data['quantity_terminal']

                            for _ in range(int(quantity_terminal)):
                                terminal = TerminalInOrder.objects.create(
                                    order_number=order,
                                    device_type_id=1,
                                    terminal=device_code_instance,
                                    terminal_in_cab="Y",
                                    terminal_mod=device_mod_instance
                                )
                                panel.terminal.add(terminal)  # Устанавливаем связь между панелью и терминалом
                    messages.success(request, "Оборудование добавлено", extra_tags='add_new_device_to_order_success')
                    return HttpResponseRedirect(reverse('order_details', args=[order_number]))
                else:
                    errors_terminal = form_terminal.errors.as_json()
                    errors_panel = form_panel.errors.as_json()
                    return JsonResponse({'success': False, 'errors_terminal': errors_terminal,
                                         'errors_cabinet': errors_panel}, status=400)
            elif device_type.id == 4:
                if form_power.is_valid():
                    quantity_power = form_power.cleaned_data['quantity_power_device']
                    instances_power = []

                    for _ in range(quantity_power):
                        instance_power = form_power.save(commit=False)
                        instance_power.order_number = order  # Привязка к заказу
                        instances_power.append(instance_power)

                    PowerDeviceInOrder.objects.bulk_create(instances_power)
                    messages.success(request, "Оборудование добавлено", extra_tags='add_new_device_to_order_success')
                    return HttpResponseRedirect(reverse('order_details', args=[order_number]))
                else:
                    errors_power = form_power.errors.as_json()
                    return JsonResponse({'success': False, 'errors_power': errors_power}, status=400)

        else:
            errors = form_device_type.errors.as_json()
            return JsonResponse({'success': False, 'errors': errors}, status=400)
    else:
        form_device_type = DeviceTypeForm()
        form_terminal = TerminalInOrderForm()
        form_cabinet = CabinetInOrderForm()
        context = {
            'form_device_type': form_device_type,
            'form_terminal': form_terminal,
            'form_cabinet': form_cabinet,
            'order': order
        }
        return render(request, 'main/order_details/add_new_device_to_order.html', context)


# def country_autocomplete(request):
#     if request.GET.get('q'):
#         q = request.GET['q']
#         data = Country.objects.filter(country__icontains=q).values_list('country', flat=True)
#         json = list(data)
#         return JsonResponse(json, safe=False)
#     else:
#         HttpResponse("No cookies")


# def customer_autocomplete(request):
#     if request.GET.get('q'):
#         q = request.GET['q']
#         data = Customer.objects.filter(customer__icontains=q).values_list('customer', flat=True)
#         json = list(data)
#         return JsonResponse(json, safe=False)
#     else:
#         HttpResponse("No cookies")


# def load_customers(request):
#     country_id = request.GET.get('country')
#     customers = Customer.objects.filter(country=country_id).all()
#     return render(request, 'main/customer_dropdown_list_options.html', {'customers': customers})


def main_page(request):
    return render(request, 'main/main_page.html')


@login_required
def directories(request):
    return render(request, 'main/directories/directories.html')


@login_required
def directory_customers(request):
    countries = Country.objects.all().order_by('country')
    context = {
        'countries': countries
    }
    return render(request, 'main/directories/directory_customers.html', context)


@login_required
def customers_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = Customer.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(customer__icontains=term) |
                        Q(country__country__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = Customer.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs.select_related('country')

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = ['id', 'customer', 'country__country']

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('id')
    else:
        qs = qs.order_by('id')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = CustomerSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        data.append({
            'id': od['id'],
            'customer': od['customer'],
            'country': od.get('country', ''),
            'has_previous_names': od.get('has_previous_names', False),
            'previous_names_count': od.get('previous_names_count', 0),
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


@login_required
def customer_previous_names_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с предыдущими названиями для customer.pk == pk.
    Возвращаем JSON {'html': '<ul>...</ul>'} чтобы удобно использовать в JS.
    """
    cust = get_object_or_404(Customer, pk=pk)
    html = render(request, 'main/directories/fragments/customer_prev_fragment.html', {'customer': cust}).content.decode('utf-8')
    return JsonResponse({'html': html})


@login_required
def customer_orders_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с заголовком и skeleton'ом таблицы (полная табличка инициализируется JS/DataTables).
    """
    cust = get_object_or_404(Customer, pk=pk)
    return render(request, 'main/directories/fragments/customer_orders_fragment.html', {'customer': cust})


@login_required
def customer_orders_data(request, pk):
    """
    JSON для DataTables (server-side). Возвращает списки заказов для customer=pk.
    Поля: order_number, order_status_display, start_date, ship_date, managers, link (url to order details).
    """
    # базовый qs
    qs = Order.objects.filter(customer_id=pk).select_related('country').prefetch_related('managers')

    # Параметры DataTables
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))
    draw = int(request.GET.get('draw', 0))

    # Поиск по номеру/статусу
    search = request.GET.get('search[value]', '').strip()
    if search:
        qs = qs.filter(order_number__icontains=search)  # можно расширить

    records_total = qs.count()

    # Сортировка (упростим — можно расширить)
    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]', 'asc')
    order_map = {
        '0': 'order_number',
        '1': 'order_status',
        '2': 'start_date',
        '3': 'ship_date',
    }
    if order_col in order_map:
        field = order_map[order_col]
        if order_dir == 'desc':
            field = '-' + field
        qs = qs.order_by(field)

    # Пагинация
    if length != -1:
        page_qs = qs[start:start + length]
    else:
        page_qs = qs

    data = []
    for o in page_qs:
        managers = ', '.join([f"{m.first_name} {m.last_name}" for m in o.managers.all()])
        data.append({
            'order_number': o.order_number,
            'order_status': o.get_order_status_display() if hasattr(o, 'get_order_status_display') else o.order_status,
            'start_date': o.start_date.isoformat() if o.start_date else '',
            'ship_date': o.ship_date.isoformat() if o.ship_date else '',
            'managers': managers,
            'url': f"/order/{o.order_number}/",  # подправьте URL под ваш routing
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_total,
        'data': data,
    })


@require_POST
@login_required
def delete_customer(request, customer_id):
    customer = get_object_or_404(Customer, id=customer_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Affiliate.objects.filter(customer=customer).exists():
                return JsonResponse({'success': False, 'error': 'К данному заказчику уже привязаны филиалы.'})
            customer.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_customers(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление заказчиков
        Customer.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Affiliate_customer_id' in error_message:
            error_message = "Невозможно удалить выбранных заказчиков, так как к ним привязаны филиалы."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_customer(request, customer_id):
    customer = get_object_or_404(Customer, id=customer_id)
    return JsonResponse({
        'id': customer.id,
        'customer': customer.customer,
        'country': customer.country.id if customer.country else None
    })


@require_POST
@login_required
def edit_customer(request):
    customer_id = request.POST.get('id')
    customer = get_object_or_404(Customer, id=customer_id)
    try:
        customer.customer = request.POST.get('customer')
        country_id = request.POST.get('country')
        if country_id:
            customer.country = get_object_or_404(Country, id=country_id)
        else:
            customer.country = None
        customer.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_customer_directory(request):
    try:
        customer_name = request.POST.get('customer')
        country_id = request.POST.get('country')

        country = Country.objects.get(id=country_id)
        customer = Customer.objects.create(customer=customer_name, country=country)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_affiliates(request):
    customers = Customer.objects.all().order_by('customer')
    context = {
        'customers': customers
    }
    return render(request, 'main/directories/directory_affiliates.html', context)


@login_required
def affiliates_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = Affiliate.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(affiliate__icontains=term) |
                        Q(customer__customer__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = Affiliate.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs.select_related('customer')

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = ['id', 'affiliate', 'customer__customer']

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('id')
    else:
        qs = qs.order_by('id')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = AffiliateSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        data.append({
            'id': od['id'],
            'affiliate': od['affiliate'],
            'customer': od.get('customer', ''),
            'has_previous_names': od.get('has_previous_names', False),
            'previous_names_count': od.get('previous_names_count', 0),
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


@login_required
def affiliate_previous_names_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с предыдущими названиями для affiliate.pk == pk.
    Возвращаем JSON {'html': '<ul>...</ul>'} чтобы удобно использовать в JS.
    """
    cust = get_object_or_404(Affiliate, pk=pk)
    html = render(request, 'main/directories/fragments/affiliate_prev_fragment.html', {'affiliate': cust}).content.decode('utf-8')
    return JsonResponse({'html': html})


@require_POST
@login_required
def delete_affiliate(request, affiliate_id):
    affiliate = get_object_or_404(Affiliate, id=affiliate_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Division.objects.filter(affiliate=affiliate).exists() or Order.objects.filter(
                    affiliates=affiliate).exists():
                return JsonResponse({'success': False,
                                     'error': 'Этот филиал заказчика используется в заказах или к нему привязаны отделы и не может быть удален.'})
            affiliate.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_affiliates(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление филиалов заказчиков
        Affiliate.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Division_affiliate_id' in error_message:
            error_message = "Невозможно удалить выбранные филиалы, так как к ним привязаны подразделения."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_affiliate(request, affiliate_id):
    affiliate = get_object_or_404(Affiliate, id=affiliate_id)
    return JsonResponse({
        'id': affiliate.id,
        'affiliate': affiliate.affiliate,
        'customer': affiliate.customer.id if affiliate.customer else None,
    })


@require_POST
@login_required
def edit_affiliate(request):
    affiliate_id = request.POST.get('id')
    affiliate = get_object_or_404(Affiliate, id=affiliate_id)
    try:
        affiliate.affiliate = request.POST.get('affiliate')
        customer_id = request.POST.get('customer')
        if customer_id:
            affiliate.customer = get_object_or_404(Customer, id=customer_id)
        else:
            affiliate.customer = None
        affiliate.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_affiliate_directory(request):
    try:
        affiliate_name = request.POST.get('affiliate')
        customer_id = request.POST.get('customer')

        customer = Customer.objects.get(id=customer_id)
        affiliate = Affiliate.objects.create(affiliate=affiliate_name, customer=customer)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_divisions(request):
    affiliates = Affiliate.objects.all().order_by('affiliate')
    context = {
        'affiliates': affiliates
    }
    return render(request, 'main/directories/directory_divisions.html', context)


@login_required
def divisions_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = Division.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(division__icontains=term) |
                        Q(affiliate__affiliate__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = Division.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs.select_related('affiliate')

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = ['id', 'division', 'affiliate__affiliate']

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('id')
    else:
        qs = qs.order_by('id')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = DivisionSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        data.append({
            'id': od['id'],
            'division': od['division'],
            'affiliate': od.get('affiliate', ''),
            'has_previous_names': od.get('has_previous_names', False),
            'previous_names_count': od.get('previous_names_count', 0),
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


@login_required
def division_previous_names_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с предыдущими названиями для division.pk == pk.
    Возвращаем JSON {'html': '<ul>...</ul>'} чтобы удобно использовать в JS.
    """
    cust = get_object_or_404(Division, pk=pk)
    html = render(request, 'main/directories/fragments/division_prev_fragment.html', {'division': cust}).content.decode('utf-8')
    return JsonResponse({'html': html})


@require_POST
@login_required
def delete_division(request, division_id):
    division = get_object_or_404(Division, id=division_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Object.objects.filter(division=division).exists() or Order.objects.filter(divisions=division).exists():
                return JsonResponse({'success': False,
                                     'error': 'Это подразделение филиала заказчика используется в заказах или к нему привязаны объекты.'})
            division.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_divisions(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление филиалов заказчиков
        Division.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Object_division_id' in error_message:
            error_message = "Невозможно удалить выбранные подразделения, так как к ним привязаны объекты."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_division(request, division_id):
    division = get_object_or_404(Division, id=division_id)
    return JsonResponse({
        'id': division.id,
        'division': division.division,
        'affiliate': division.affiliate.id if division.affiliate else None,
    })


@require_POST
@login_required
def edit_division(request):
    division_id = request.POST.get('id')
    division = get_object_or_404(Division, id=division_id)
    try:
        division.division = request.POST.get('division')
        affiliate_id = request.POST.get('affiliate')
        if affiliate_id:
            division.affiliate = get_object_or_404(Affiliate, id=affiliate_id)
        else:
            division.affiliate = None
        division.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_division_directory(request):
    try:
        division_name = request.POST.get('division')
        affiliate_id = request.POST.get('affiliate')

        affiliate = Affiliate.objects.get(id=affiliate_id)
        division = Division.objects.create(division=division_name, affiliate=affiliate)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_objects(request):
    divisions = Division.objects.all().order_by('division')
    context = {
        'divisions': divisions
    }
    return render(request, 'main/directories/directory_objects.html', context)


@login_required
def objects_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = Object.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(object__icontains=term) |
                        Q(division__division__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = Object.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs.select_related('division')

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = ['id', 'object', 'division__division']

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('id')
    else:
        qs = qs.order_by('id')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = ObjectSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        data.append({
            'id': od['id'],
            'object': od['object'],
            'division': od.get('division', ''),
            'has_previous_names': od.get('has_previous_names', False),
            'previous_names_count': od.get('previous_names_count', 0),
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


@login_required
def object_previous_names_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с предыдущими названиями для object.pk == pk.
    Возвращаем JSON {'html': '<ul>...</ul>'} чтобы удобно использовать в JS.
    """
    cust = get_object_or_404(Object, pk=pk)
    html = render(request, 'main/directories/fragments/object_prev_fragment.html', {'object': cust}).content.decode('utf-8')
    return JsonResponse({'html': html})


@require_POST
@login_required
def delete_object(request, object_id):
    del_object = get_object_or_404(Object, id=object_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Order.objects.filter(objects_order=del_object).exists():
                return JsonResponse(
                    {'success': False, 'error': 'Этот объект используется в заказах и не может быть удален.'})
            del_object.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_objects(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление филиалов заказчиков
        Object.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Order_object_id' in error_message:
            error_message = "Невозможно удалить выбранные объекты, так как они связаны с заказами."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_object_dir(request, object_id):
    dir_object = get_object_or_404(Object, id=object_id)
    return JsonResponse({
        'id': dir_object.id,
        'object': dir_object.object,
        'division': dir_object.division.id if dir_object.division else None,
    })


@require_POST
@login_required
def edit_object(request):
    object_id = request.POST.get('id')
    dir_object = get_object_or_404(Object, id=object_id)
    try:
        dir_object.object = request.POST.get('object')
        division_id = request.POST.get('division')
        if division_id:
            dir_object.division = get_object_or_404(Division, id=division_id)
        else:
            dir_object.division = None
        dir_object.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_object_directory(request):
    try:
        object_name = request.POST.get('object')
        division_id = request.POST.get('division')

        division = Division.objects.get(id=division_id)
        dir_object = Object.objects.create(object=object_name, division=division)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_intermediaries(request):
    intermediaries = Intermediary.objects.all().order_by('intermediary')
    context = {
        'intermediaries': intermediaries
    }
    return render(request, 'main/directories/directory_intermediaries.html', context)


@login_required
def intermediaries_data(request):
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    intermediaries = Intermediary.objects.all()

    # Добавляем смещение для индекса столбца
    # Сортировка начинается со 2 столбца (индекс 1 в таблице DataTables)
    order_fields = ['id', 'intermediary']

    # Пропускаем первый столбец с чекбоксом
    if order_column_index and order_dir:
        # Смещаем индекс, чтобы пропустить первый не сортируемый столбец
        order_column_index = int(order_column_index) - 1

        if 0 <= order_column_index < len(order_fields):
            order_field = order_fields[order_column_index]
            if order_dir == 'desc':
                order_field = '-' + order_field
            intermediaries = Intermediary.objects.all().order_by(order_field)
        else:
            intermediaries = Intermediary.objects.all()
    else:
        intermediaries = Intermediary.objects.all().order_by('id')

    # Фильтрация поиска
    if search_value:
        intermediaries = intermediaries.filter(
            Q(intermediary__icontains=search_value)
        )

    # Пагинация
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length == -1:
        page_intermediaries = intermediaries
        records_total = intermediaries.count()
    else:
        page_number = (start // length) + 1
        page_size = length
        paginator = Paginator(intermediaries, page_size)
        try:
            page_intermediaries = paginator.page(page_number)
        except EmptyPage:
            page_intermediaries = []
        records_total = paginator.count

    serializer = IntermediarySerializer(page_intermediaries, many=True)

    return JsonResponse({
        'data': serializer.data,
        'recordsTotal': records_total,
        'recordsFiltered': records_total if not search_value else len(serializer.data)
    })


@require_POST
@login_required
def delete_intermediary(request, intermediary_id):
    intermediary = get_object_or_404(Intermediary, id=intermediary_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Order.objects.filter(intermediary=intermediary).exists():
                return JsonResponse({'success': False, 'error': 'Этот контрагент используется в заказах.'})
            intermediary.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_intermediaries(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление филиалов заказчиков
        Intermediary.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Order_intermediary_id' in error_message:
            error_message = "Невозможно удалить выбранных контрагентов, так как они используются в заказах."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_intermediary_dir(request, intermediary_id):
    intermediary = get_object_or_404(Intermediary, id=intermediary_id)
    return JsonResponse({
        'id': intermediary.id,
        'intermediary': intermediary.intermediary,
    })


@require_POST
@login_required
def edit_intermediary(request):
    intermediary_id = request.POST.get('id')
    intermediary = get_object_or_404(Intermediary, id=intermediary_id)
    try:
        intermediary.intermediary = request.POST.get('intermediary')
        intermediary.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_intermediary_directory(request):
    try:
        intermediary_name = request.POST.get('intermediary')

        intermediary = Intermediary.objects.create(intermediary=intermediary_name)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_pqs(request):
    pqs = PQ.objects.all().order_by('pq')
    contacts = Contact.objects.all()
    context = {
        'pqs': pqs,
        'contacts': contacts
    }
    return render(request, 'main/directories/directory_pqs.html', context)


@login_required
def pqs_data(request):
    draw = int(request.GET.get('draw', 0))

    # НЕ используем select_related/prefetch для общего qs, чтобы count был лёгким
    base_qs = PQ.objects.all()

    # быстрое общее количество (без join'ов)
    records_total = base_qs.count()

    search_value = request.GET.get('search[value]', '').strip().lower()

    # --- Поиск: вместо последовательных filter() используем Subquery по PK ---
    if search_value:
        terms = [term for term in search_value.split() if term not in RUSSIAN_STOP_WORDS]

        if not terms:
            # пустой результат
            filtered_qs = base_qs.none()
        else:
            # Начинаем с полного набора PK (base_qs), и для каждого терма оставляем только PK, которые совпадают
            filtered_qs = base_qs
            for term in terms:
                term_query = (
                        Q(pq__icontains=term)
                )
                # подзапрос, возвращающий PK для текущего терма
                subq = PQ.objects.filter(term_query).values_list('pk', flat=True).distinct()
                # пересекаем наборы по PK — это эквивалент логического AND по термам
                filtered_qs = filtered_qs.filter(pk__in=Subquery(subq))

    else:
        # если поиска нет — используем весь набор
        filtered_qs = base_qs

    # Теперь применяем select_related/prefetch к уже отфильтрованному queryset
    qs = filtered_qs

    # records_filtered: считаем по PK (distinct) — обычно дешевле, чем полный distinct() с JOIN'ами
    records_filtered = qs.values_list('pk', flat=True).distinct().count()

    # --- Ordering (как у вас) ---
    order_fields = ['id', 'pq']

    order_col = request.GET.get('order[0][column]')
    order_dir = request.GET.get('order[0][dir]')

    if order_col is not None and order_dir:
        try:
            field = order_fields[int(order_col)]
            if order_dir == 'desc':
                field = f'-{field}'
            qs = qs.order_by(field)
        except (ValueError, IndexError):
            qs = qs.order_by('id')
    else:
        qs = qs.order_by('id')

    # --- Pagination ---
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length != -1:
        qs_page = qs[start: start + length]
    else:
        qs_page = qs

    serializer = PQSerializer(qs_page, many=True)
    data = []
    for od in serializer.data:
        data.append({
            'id': od['id'],
            'pq': od['pq'],
            'contacts': od.get('contacts', ''),
        })

    return JsonResponse({
        'draw': draw,
        'recordsTotal': records_total,
        'recordsFiltered': records_filtered,
        'data': data,
    })


@login_required
def pq_previous_names_fragment(request, pk):
    """
    Возвращает HTML-фрагмент с предыдущими названиями для pq.pk == pk.
    Возвращаем JSON {'html': '<ul>...</ul>'} чтобы удобно использовать в JS.
    """
    cust = get_object_or_404(PQ, pk=pk)
    html = render(request, 'main/directories/fragments/pq_prev_fragment.html', {'pq': cust}).content.decode('utf-8')
    return JsonResponse({'html': html})


@require_POST
@login_required
def delete_pq(request, pq_id):
    pq = get_object_or_404(PQ, id=pq_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Order.objects.filter(pqs=pq).exists():
                return JsonResponse({'success': False,
                                     'error': 'Этот участник запроса используется в заказах и не может быть удален.'})
            pq.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_pqs(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление филиалов заказчиков
        PQ.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Order_pq_id' in error_message:
            error_message = "Невозможно удалить выбранных участников запроса, так как они используются в заказах."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_pq_dir(request, pq_id):
    pq = get_object_or_404(PQ, id=pq_id)
    # Получаем связанные контакты через обратное отношение (default: contact_set)
    contacts = list(pq.contact_set.all().values_list('id', flat=True))
    return JsonResponse({
        'id': pq.id,
        'pq': pq.pq,
        'contacts': contacts,
    })


@require_POST
@login_required
def edit_pq(request):
    pq_id = request.POST.get('id')
    pq = get_object_or_404(PQ, id=pq_id)
    try:
        pq.pq = request.POST.get('pq')

        # Получаем список ID выбранных контактов (если они есть)
        contacts_ids = request.POST.getlist('contacts[]')
        if contacts_ids:
            contacts = Contact.objects.filter(id__in=contacts_ids)
            pq.contact_set.add(*contacts)

        pq.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_pq_directory(request):
    try:
        pq_name = request.POST.get('pq')

        pq = PQ.objects.create(pq=pq_name)

        # Получаем список ID выбранных контактов (если они есть)
        contacts_ids = request.POST.getlist('contacts[]')
        if contacts_ids:
            contacts = Contact.objects.filter(id__in=contacts_ids)
            pq.contact_set.add(*contacts)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@login_required
def directory_equipments(request):
    equipments = Equipment.objects.all().order_by('equipment')
    context = {
        'equipments': equipments,
    }
    return render(request, 'main/directories/directory_equipments.html', context)


@login_required
def equipments_data(request):
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    equipments = Equipment.objects.all()

    # Добавляем смещение для индекса столбца
    # Сортировка начинается со 2 столбца (индекс 1 в таблице DataTables)
    order_fields = ['id', 'equipment']

    # Пропускаем первый столбец с чекбоксом
    if order_column_index and order_dir:
        # Смещаем индекс, чтобы пропустить первый не сортируемый столбец
        order_column_index = int(order_column_index) - 1

        if 0 <= order_column_index < len(order_fields):
            order_field = order_fields[order_column_index]
            if order_dir == 'desc':
                order_field = '-' + order_field
            equipments = Equipment.objects.all().order_by(order_field)
        else:
            equipments = Equipment.objects.all()
    else:
        equipments = Equipment.objects.all().order_by('id')

    # Фильтрация поиска
    if search_value:
        equipments = equipments.filter(
            Q(equipment__icontains=search_value)
        )

    # Пагинация
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length == -1:
        page_equipments = equipments
        records_total = equipments.count()
    else:
        page_number = (start // length) + 1
        page_size = length
        paginator = Paginator(equipments, page_size)
        try:
            page_equipments = paginator.page(page_number)
        except EmptyPage:
            page_equipments = []
        records_total = paginator.count

    serializer = EquipmentSerializer(page_equipments, many=True)

    return JsonResponse({
        'data': serializer.data,
        'recordsTotal': records_total,
        'recordsFiltered': records_total if not search_value else len(serializer.data)
    })


@require_POST
@login_required
def delete_equipment(request, equipment_id):
    equipment = get_object_or_404(Equipment, id=equipment_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if Order.objects.filter(equipments=equipment).exists():
                return JsonResponse({'success': False,
                                     'error': 'Это оборудование используется в заказах и не может быть удалено.'})
            equipment.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_equipments(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        Equipment.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'Order_equipment_id' in error_message:
            error_message = "Невозможно удалить выбранное оборудование, так как оно используется в заказах."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_equipment_dir(request, equipment_id):
    equipment = get_object_or_404(Equipment, id=equipment_id)
    return JsonResponse({
        'id': equipment.id,
        'equipment': equipment.equipment,
    })


@require_POST
@login_required
def edit_equipment(request):
    equipment_id = request.POST.get('id')
    equipment = get_object_or_404(Equipment, id=equipment_id)
    try:
        equipment.equipment = request.POST.get('equipment')
        equipment.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_equipment_directory(request):
    try:
        equipment_name = request.POST.get('equipment')
        equipment = Equipment.objects.create(equipment=equipment_name)
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def add_contact(request):
    if request.method == 'POST':
        name = request.POST.get('name', '').strip()
        post = request.POST.get('post', '').strip()
        phone = request.POST.get('phone', '').strip()
        email = request.POST.get('email', '').strip()
        address = request.POST.get('address', '').strip()
        # company = request.POST.get('company', '').strip()
        pq_id = request.POST.get('pq_id')

        if not name:
            return JsonResponse({'success': False, 'error': 'ФИО обязательно'})

        # Создаём новый контакт
        contact = Contact.objects.create(
            name=name,
            post=post,
            phone=phone,
            email=email,
            address=address,
            # company=company
        )

        # Привязываем контакт к PQ, если указан
        if pq_id:
            pq = get_object_or_404(PQ, id=pq_id)
            contact.pqs.add(pq)

        return JsonResponse({
            'success': True,
            'contact': {
                'id': contact.id,
                'name': contact.name,
                'post': contact.post or '—',
                'phone': contact.phone or '—',
                'email': contact.email or '—',
                'address': contact.address or '—',
                # 'company': contact.company or '—'
            }
        })

    return JsonResponse({'success': False, 'error': 'Некорректный запрос'}, status=400)


@login_required
def products(request):
    return render(request, 'main/products.html')


@login_required
def personal(request):
    return render(request, 'main/personal.html')


def faq(request):
    return render(request, 'main/faq.html')


def about(request):
    return render(request, 'main/about.html')


def sign_up(request):
    return render(request, 'main/sign_up.html')


@login_required
def recent_actions(request):
    actions = UserAction.objects.all().order_by('-timestamp')

    context = {
        'actions': actions  # Передача списка записей UserAction в контекст шаблона
    }
    return render(request, 'main/recent_actions.html', context)


@login_required
def order_history_view(request, order_number, *args, **kwargs):
    order = get_object_or_404(Order, order_number=order_number)
    history = order.history.all()  # Получение всех исторических записей для данного заказа

    # Подготовка истории с разницей
    history_with_diff = []
    for record in history:
        changes = []
        if record.prev_record:
            diff = record.diff_against(record.prev_record)
            changes = [
                {
                    'field': change.field,
                    'old': change.old,
                    'new': change.new,
                }
                for change in diff.changes
            ]
        history_with_diff.append({
            'record': record,
            'changes': changes,
        })
    return render(request, 'main/order_details/order_history.html',
                  {'order': order, 'history_with_diff': history_with_diff})


@login_required
def upload_file(request, order_number):
    if request.method == 'POST':
        form = FileUploadForm(request.POST, request.FILES)
        if form.is_valid():
            files = request.FILES.getlist('file_otm')

            # Получение объекта заказа
            order = Order.objects.get(order_number=order_number)

            # Создание и сохранение объектов файла
            for file in files:
                new_file = FileOtm(file_otm=file, order_number=order_number)  # Передаем номер заказа
                new_file.save()
                order.file_otm.add(new_file)

                # Создаем экземпляр UserAction
                user = request.user if request.user.is_authenticated else None
                user_id = user.id if user else None

                # Получаем экземпляр модели User
                user_instance = User.objects.get(id=user_id) if user_id else None

                action_type = 'addition' if order._state.adding else 'change'
                field_changed = list(form.changed_data)

                # Получаем verbose_name измененного поля
                verbose_names = []
                for field_name in field_changed:
                    field = Order._meta.get_field(field_name)
                    verbose_names.append(field.verbose_name)

                UserAction.objects.create(
                    action_type=action_type,
                    field_changed=', '.join(verbose_names),
                    order=order,
                    user=user_instance
                )

            return redirect('order_details', order_number=order_number)
    else:
        form = FileUploadForm(initial={'order_number': order_number})  # Передаем номер заказа в форму

    return render(request, 'main/order_details/order_details.html', {'form': form})


@login_required
def track_modal_open(request):
    if request.method == 'POST':
        user = request.user
        username = user.username if user.is_authenticated else 'Анонимный'

        return JsonResponse({'username': username})


@require_POST
@login_required
def update_contract_main(request, order_number):
    new_number = request.POST.get('new_number')
    new_date = request.POST.get('new_date')
    new_amount = request.POST.get('new_amount')
    new_ship_date = request.POST.get('new_ship_date')

    order = Order.objects.get(order_number=order_number)
    intermediary_form = IntermediaryForm(request.POST, instance=order)

    try:
        # Пытаемся получить контракт, если не существует - создаём новый
        defaults = {}
        if new_number:
            defaults['contract_number'] = new_number
        if new_date:
            defaults['contract_date'] = new_date
        if new_amount:
            try:
                # Преобразуем строку в Decimal, удаляя все пробелы и сохраняя все десятичные знаки
                amount_decimal = Decimal(new_amount.replace(' ', ''))
                defaults['contract_amount'] = amount_decimal.quantize(Decimal('.01'))
            except InvalidOperation:
                return JsonResponse({'success': False, 'error': 'Неверный формат суммы контракта'}, status=400)

        contract, created = Contract.objects.get_or_create(order=order, defaults=defaults)

        if not created:  # Если контракт уже существовал, обновляем его данные
            if new_number:
                contract.contract_number = new_number
            if new_date:
                contract.contract_date = new_date
            if new_amount:
                try:
                    # Преобразуем строку в Decimal, удаляя все пробелы и сохраняя все десятичные знаки
                    amount_decimal = Decimal(new_amount.replace(' ', ''))
                    contract.contract_amount = amount_decimal.quantize(Decimal('.01'))
                except InvalidOperation:
                    return JsonResponse({'success': False, 'error': 'Неверный формат суммы контракта'}, status=400)
            contract.save()

        if intermediary_form.is_valid():
            intermediary_form.save()

        if new_ship_date:
            order.ship_date = new_ship_date
            order.save()

        # Подготовка данных для обновления на клиентской стороне
        status_choices = dict(Contract.STATUS_CHOICES)
        contract_status = contract.contract_status

        response_data = {
            'success': True,
            'contract': {
                'STATUS_CHOICES': status_choices,
                'contract_status': contract_status,
                'contract_amount': str(contract.contract_amount)  # Добавляем сумму контракта в ответ
            }
        }

        return JsonResponse(response_data)
    except Order.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Order not found'}, status=404)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=400)


@require_POST
@login_required
def update_contract_condition(request, order_number):
    new_advance = request.POST.get('new_advance')
    new_intermediate_payment = request.POST.get('new_intermediate_payment')
    new_post_payment = request.POST.get('new_post_payment')
    new_payment_deadline = request.POST.get('new_payment_deadline')

    try:
        order = Order.objects.get(order_number=order_number)

        # Пытаемся получить контракт, если не существует - создаём новый
        contract, created = Contract.objects.get_or_create(order=order)

        # Преобразуем значения в целое число
        try:
            new_advance = int(new_advance) if new_advance is not None else None
            new_intermediate_payment = int(new_intermediate_payment) if new_intermediate_payment is not None else None
            new_post_payment = int(new_post_payment) if new_post_payment is not None else None
            new_payment_deadline = int(new_payment_deadline) if new_payment_deadline is not None else None
        except ValueError:
            return JsonResponse({'success': False, 'error': 'Введите корректное число, если поле не заполнено'},
                                status=400)

        if new_advance is not None:
            max_advance = 100 - new_intermediate_payment - new_post_payment
            if new_advance > max_advance or new_advance < 0:
                return JsonResponse({'success': False, 'error': 'Неверное значение аванса'}, status=400)

        if new_intermediate_payment is not None:
            max_intermediate_payment = 100 - new_advance - new_post_payment
            if new_intermediate_payment > max_intermediate_payment or new_intermediate_payment < 0:
                return JsonResponse({'success': False, 'error': 'Неверное значение промежуточной оплаты'}, status=400)

        if new_post_payment is not None:
            max_post_payment = 100 - new_advance - new_intermediate_payment
            if new_post_payment > max_post_payment or new_post_payment < 0:
                return JsonResponse({'success': False, 'error': 'Неверное значение постоплаты'}, status=400)

        # Выполняем валидацию
        validators = [MinValueValidator(0), MaxValueValidator(100)]
        try:
            for validator in validators:
                if new_advance is not None:
                    validator(new_advance)
                if new_intermediate_payment is not None:
                    validator(new_intermediate_payment)
                if new_post_payment is not None:
                    validator(new_post_payment)
        except ValidationError as e:
            return JsonResponse({'success': False, 'error': e.messages[0]}, status=400)

        if new_payment_deadline is not None:
            validators_deadline = [MinValueValidator(0)]
            try:
                for validator in validators_deadline:
                    validator(new_payment_deadline)
            except ValidationError as e:
                return JsonResponse({'success': False, 'error': e.messages[0]}, status=400)

            contract.payment_deadline_days = new_payment_deadline

        # Обновляем значения
        if new_advance is not None:
            contract.advance = new_advance
        if new_intermediate_payment is not None:
            contract.intermediate_payment = new_intermediate_payment
        if new_post_payment is not None:
            contract.post_payment = new_post_payment

        contract.save()

        return JsonResponse({'success': True})
    except Order.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Заказ не найден'}, status=404)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=400)


@require_POST
@login_required
def update_contract_status(request, order_number):
    data = json.loads(request.body)
    new_status = data.get('new_status')

    try:
        order = Order.objects.get(order_number=order_number)
        contract = Contract.objects.get(order=order)
        contract.contract_status = new_status
        contract.save()
        return JsonResponse({'success': True})
    except Contract.DoesNotExist:
        return JsonResponse({'success': False, 'error': 'Contract not found'}, status=404)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=400)


@login_required
def check_tco(request, order_number, pq_id):
    try:
        order = Order.objects.get(order_number=order_number)
        pq = PQ.objects.get(id=pq_id)
        tco_list = TechnicalCommercialOffer.objects.filter(order=order, pq=pq).prefetch_related('specification')

        if tco_list.exists():
            tco_data = []
            for tco in tco_list:
                status_info = tco.get_status_info()

                tco_item = {
                    'id': tco.id,
                    'status': tco.status,
                    'status_display': tco.get_status_display(),
                    'status_info': {
                        'color': status_info.get('color', 'secondary'),
                        'icon': status_info.get('icon', 'fa-circle'),
                        'description': str(status_info.get('description', ''))
                    },
                    'pq': str(tco.pq),
                    'offer_number': tco.offer_number,
                    'version': tco.version,
                    'note': tco.note if tco.note is not None else '',
                    'created_at': tco.created_at.strftime('%Y-%m-%d'),
                    'expiration_days': tco.expiration_days,
                    'manager': {
                        'id': tco.manager.id,
                        'first_name': tco.manager.first_name,
                        'last_name': tco.manager.last_name,
                    } if tco.manager else '',
                    # 'manager': str(tco.manager) if tco.manager is not None else '',
                    'specifications': [
                        {
                            'id': spec.id,
                            'name': spec.name
                        }
                        for spec in tco.specification.all()
                    ],
                    'tax_rate': tco.tax_rate,
                    'spec_advance': tco.spec_advance,
                    'spec_intermediate_payment': tco.spec_intermediate_payment,
                    'spec_post_payment': tco.spec_post_payment,
                    'spec_payment_deadline_days': tco.spec_payment_deadline_days,
                    'spec_production_time': tco.spec_production_time,
                    'spec_works': [
                        {
                            'id': work.id,
                            'TypeOfWork': work.TypeOfWork
                        }
                        for work in tco.spec_works.all()
                    ],
                    'delivery': tco.delivery,
                    'delivery_city': {
                        'id': tco.delivery_city.id,
                        'city': tco.delivery_city.city,
                    } if tco.delivery_city else None,
                    'additional_conditions': tco.additional_conditions if tco.additional_conditions is not None else '',

                }
                tco_data.append(tco_item)
            return JsonResponse({'exists': True, 'tco': tco_data})
        else:
            return JsonResponse({'exists': False})
    except Order.DoesNotExist:
        return JsonResponse({'error': 'Order does not exist'})
    except PQ.DoesNotExist:
        return JsonResponse({'error': 'PQ does not exist'})


@login_required
def create_tco(request, order_number):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            order = Order.objects.get(order_number=data['order_number'])
            pq = PQ.objects.get(id=data['pq_id'])

            tco = TechnicalCommercialOffer.objects.create(
                order=order,
                pq=pq,
            )

            return JsonResponse({
                'success': True,
                'exists': True,
                'tco': {
                    'pq': str(tco.pq),
                    'offer_number': tco.offer_number,
                    'version': tco.version,
                    'created_at': tco.created_at.strftime('%Y-%m-%d'),
                    'expiration_days': tco.expiration_days,
                    'manager': str(tco.manager)
                }
            })
        except Exception as e:
            return JsonResponse({'success': False, 'error': str(e)})

    return JsonResponse({'error': 'Method not allowed'}, status=405)


@require_POST
@login_required
def update_tco(request, tco_id):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            tco = get_object_or_404(TechnicalCommercialOffer, id=tco_id)

            # Обновляем обычные поля, если они присутствуют
            if 'offer_number' in data:
                tco.offer_number = data['offer_number']
            if 'created_at' in data:
                tco.created_at = data['created_at']  # При необходимости преобразуйте в дату
            if 'expiration_days' in data:
                tco.expiration_days = data['expiration_days']
            if 'note' in data:
                tco.note = data['note']
            if 'tax_rate' in data:
                tco.tax_rate = data['tax_rate']
            if 'spec_payment_deadline_days' in data:
                tco.spec_payment_deadline_days = data['spec_payment_deadline_days']
            if 'spec_production_time' in data:
                tco.spec_production_time = data['spec_production_time']
            if 'additional_conditions' in data:
                tco.additional_conditions = data['additional_conditions']

            # Обновляем специальные поля: spec_works, manager, delivery, delivery_city
            if 'spec_works' in data:
                spec_works_str = data['spec_works']
                if spec_works_str:
                    spec_ids = [int(s) for s in spec_works_str.split(',') if s]
                    tco.spec_works.set(spec_ids)
                else:
                    tco.spec_works.clear()

            if 'manager' in data:
                manager_id = data['manager']
                if manager_id:
                    tco.manager_id = int(manager_id)
                else:
                    tco.manager = None

            if 'delivery' in data:
                delivery_val = data['delivery']
                if delivery_val:
                    tco.delivery = delivery_val

            if 'delivery_city' in data:
                delivery_city_id = data['delivery_city']
                if delivery_city_id:
                    tco.delivery_city_id = int(delivery_city_id)
                else:
                    tco.delivery_city = None

            # Обновляем поля: spec_advance, spec_intermediate_payment и spec_post_payment
            # Получаем новые значения: если ключ не передан, берем текущее значение (или 0, если None)
            new_spec_advance = int(data.get('spec_advance', tco.spec_advance or 0))
            new_spec_intermediate_payment = int(
                data.get('spec_intermediate_payment', tco.spec_intermediate_payment or 0))
            new_spec_post_payment = int(data.get('spec_post_payment', tco.spec_post_payment or 0))

            # Проверяем, что их сумма не превышает 100
            if new_spec_advance + new_spec_intermediate_payment + new_spec_post_payment > 100:
                return JsonResponse({
                    'success': False,
                    'error': 'Сумма аванса, промежуточной оплаты и постоплаты не должна превышать 100%'
                })
            else:
                tco.spec_advance = new_spec_advance
                tco.spec_intermediate_payment = new_spec_intermediate_payment
                tco.spec_post_payment = new_spec_post_payment

            tco.save()
            return JsonResponse({'success': True})
        except Exception as e:
            return JsonResponse({'success': False, 'error': str(e)})
    return JsonResponse({'success': False, 'error': 'Invalid request'})


@login_required
def generate_tco_doc(request, tco_id):
    # Получаем объект ТКП
    tco = get_object_or_404(TechnicalCommercialOffer, id=tco_id)

    template_path = os.path.join(os.path.dirname(__file__), 'templates', 'main', 'tco_template.docx')

    # Загрузка шаблона
    doc = DocxTemplate(template_path)

    # Формируем контекст для подстановки
    context = {
        'tco': {
            'offer_number': tco.offer_number,
            'created_at': tco.created_at.strftime("%d.%m.%Y"),
            'tax_rate': tco.tax_rate,
        }
    }

    # Рендер шаблона
    doc.render(context)

    # Сохраняем документ в память
    from io import BytesIO
    f = BytesIO()
    doc.save(f)
    f.seek(0)

    # Отдаем документ в виде ответа
    response = HttpResponse(
        f.read(),
        content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
    response['Content-Disposition'] = f'attachment; filename="tco_{tco_id}.docx"'
    return response


@require_POST
@login_required
def update_pq_from_order(request, order_number):
    if request.method == "POST":
        data = json.loads(request.body)
        order = Order.objects.get(order_number=data['order_number'])
        pq = PQ.objects.get(id=data['pq_id'])
        pq_exist = OrderPQ.objects.filter(order=order, pq=pq)

        if not pq_exist.exists():
            # Найти максимальный order_index для данного заказа
            max_index = OrderPQ.objects.filter(order=order).aggregate(Max('order_index'))['order_index__max'] or 0
            new_index = max_index + 1

            # Добавить участника с новым index
            OrderPQ.objects.create(order=order, pq=pq, order_index=max_index + 1)

            # Проверить наличие связанных ТКП и обновить их offer_number
            related_tcos = TechnicalCommercialOffer.objects.filter(order=order, pq=pq)
            for tco in related_tcos:
                # Пример замены: 32566/23-1 → 32566/5-1
                updated_offer_number = f"{order.order_number}/{new_index}-{tco.version}"
                tco.offer_number = updated_offer_number
                tco.save()

            return JsonResponse({'success': True, 'pq_id': pq.id, 'order_number': order.order_number, 'pq_name': pq.pq,
                                 'new_index': new_index})
        else:
            return JsonResponse({'success': False, 'message': 'Участник уже добавлен'})

    return JsonResponse({'success': False, 'message': 'Некорректный запрос'})


@require_POST
@login_required
def delete_pq_from_order(request, order_number):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            order = Order.objects.get(order_number=data['order_number'])
            pq = PQ.objects.get(id=data['pq_id'])

            # Проверяем, есть ли связанные TCO
            # tco_exists = TechnicalCommercialOffer.objects.filter(order=order, pq=pq).exists()

            # Проверяем существование связи между заказом и участником
            pq_exist = OrderPQ.objects.filter(order=order, pq=pq)
            if pq_exist.exists():
                # Обновляем offer_number для связанных TCO
                related_tcos = TechnicalCommercialOffer.objects.filter(order=order, pq=pq)
                for tco in related_tcos:
                    # Пример замены: 32566/4-1 → 32566/{pq.id}-1
                    updated_offer_number = f"{order.order_number}/{pq.id}-{tco.version}-old"
                    tco.offer_number = updated_offer_number
                    tco.save()
                # Удаляем связь между заказом и участником
                pq_exist.delete()  # Удаляем связь

                return JsonResponse({'success': True})
            else:
                return JsonResponse({'success': False, 'message': 'Участник уже удалён'})

        except Order.DoesNotExist:
            return JsonResponse({'success': False, 'message': 'Заказ не найден'}, status=404)
        except PQ.DoesNotExist:
            return JsonResponse({'success': False, 'message': 'Участник запроса не найден'}, status=404)
        except Exception as e:
            return JsonResponse({'success': False, 'message': f'Ошибка: {str(e)}'}, status=500)


@login_required
def order_detail_data(request, order_number):
    # Параметры из GET запроса
    draw = int(request.GET.get('draw', 1))
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '0')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    # Определяем отображаемые столбцы и соответствующие им поля модели
    columns = {
        '0': 'id',
        '1': 'terminal_number',
        '2': 'terminal_code',
        '3': 'terminal_name',
    }

    # Базовый queryset, фильтруем по order_number, аннотируем необходимые поля сразу
    queryset = TerminalInOrder.objects.filter(
        order_number__order_number=order_number
    ).select_related('terminal', 'terminal_mod').only(
        'id', 'terminal_number', 'terminal__rza_code', 'terminal__rza_name_rod', 'terminal_mod__mod_code'
    ).annotate(
        terminal_code=Case(
            When(
                Q(terminal_mod__isnull=True) | Q(terminal_mod__mod_code='00'),
                then=Concat(Value('Бреслер-0107.'), F('terminal__rza_code'))
            ),
            default=Concat(
                Value('Бреслер-0107.'),
                F('terminal__rza_code'),
                Value('.'),
                F('terminal_mod__mod_code')
            ),
            output_field=CharField()
        ),
        terminal_name=Concat(Value('Терминал '), F('terminal__rza_name_rod'))
    )

    # Получаем общее количество записей до фильтрации
    total_records = queryset.count()

    # Применяем поисковый фильтр, если указан поисковый запрос
    if search_value:
        queryset = queryset.filter(
            Q(id__icontains=search_value) |
            Q(terminal_number__icontains=search_value) |
            Q(terminal__rza_code__icontains=search_value) |
            Q(terminal_mod__mod_code__icontains=search_value) |
            Q(terminal__rza_name_rod__icontains=search_value)
        )

    # Общее количество записей после фильтрации
    total_filtered = queryset.count()

    # Применяем сортировку
    if order_column_index in columns:
        order_column = columns[order_column_index]
        if order_dir == 'desc':
            order_column = '-' + order_column
        queryset = queryset.order_by(order_column)

    # Пагинация
    paginator = Paginator(queryset, length)
    page_number = start // length + 1
    page_obj = paginator.get_page(page_number)

    # Подготовка данных для отправки
    data = [
        {
            'id': obj.id,
            'terminal_number': obj.terminal_number,
            'terminal_code': obj.terminal_code,
            'terminal_name': obj.terminal_name
        }
        for obj in page_obj.object_list
    ]

    # Формирование ответа
    response = {
        'draw': draw,
        'recordsTotal': total_records,
        'recordsFiltered': total_filtered,
        'data': data,
    }

    return JsonResponse(response)


# @login_required
# def specification_data(request, order_number):
#     specification_id = request.GET.get('specification_id')
#     search_value = request.GET.get('search[value]', '').strip()
#
#     # Выбираем шкафы по спецификации с предвыборкой связанных терминалов
#     cabinets = CabinetInSpecification.objects.filter(
#         specification_id=specification_id
#     ).prefetch_related(
#         'specification_terminals',
#         'specification_terminals__terminal',
#         'specification_terminals__terminal_mod'
#     )
#
#     # Выбираем терминалы, которые не прикреплены к шкафу
#     terminals = TerminalInSpecification.objects.filter(
#         specification_id=specification_id,
#         cabinet__isnull=True,
#         terminal_in_cab=TerminalInSpecification.NOT_IN
#     ).distinct().prefetch_related('terminal', 'terminal_mod')
#
#     # Создаем словарь групп по объектам. Ключ – id объекта или 'none'
#     object_groups = {}
#
#     # Функция для получения ключа объекта
#     def get_obj_key(obj):
#         return obj.id if obj else 'none'
#
#     # Обработка шкафов
#     for cabinet in cabinets:
#         obj = cabinet.cabinet_in_object
#         obj_key = get_obj_key(obj)
#         if obj_key not in object_groups:
#             object_groups[obj_key] = {
#                 'object': obj,
#                 'devices': []  # сюда будем складывать сгруппированные устройства
#             }
#         # Для каждого шкафа формируем группирующий ключ по его характеристикам (как было раньше)
#         terminals_in_cabinet = cabinet.specification_terminals.all()
#         rza_codes = [t.terminal.rza_code for t in terminals_in_cabinet if t.terminal]
#         rza_mods = [t.terminal_mod.mod_code if t.terminal_mod else None for t in terminals_in_cabinet]
#         unique_codes = set()
#         key = []
#         for code, mod in zip(rza_codes, rza_mods):
#             if code not in unique_codes:
#                 key.append((code, mod))
#                 unique_codes.add(code)
#             else:
#                 key.append(('', mod))
#         key.append(str(cabinet.price_per_cabinet))
#         key = tuple(key)
#
#         # Проверяем, существует ли уже группа для данного шкафа в рамках объекта
#         group_found = None
#         for device_group in object_groups[obj_key]['devices']:
#             if device_group['type'] == 'cabinet' and device_group['key'] == key:
#                 group_found = device_group
#                 break
#
#         if group_found:
#             group_found['count'] += 1
#             group_found['cabinet_objects'].append(cabinet)
#         else:
#             object_groups[obj_key]['devices'].append({
#                 'type': 'cabinet',
#                 'key': key,
#                 'count': 1,
#                 'price': cabinet.price_per_cabinet,
#                 'cabinet_objects': [cabinet],
#                 'representative': cabinet  # используем для получения full_name
#             })
#
#     # Обработка терминалов
#     for terminal in terminals:
#         obj = terminal.terminal_in_object
#         obj_key = get_obj_key(obj)
#         if obj_key not in object_groups:
#             object_groups[obj_key] = {
#                 'object': obj,
#                 'devices': []
#             }
#         key = (
#             terminal.terminal.terminal.rza_code if terminal.terminal else None,
#             terminal.terminal_mod.mod_code if terminal.terminal_mod else None,
#             str(terminal.price_per_terminal)
#         )
#         group_found = None
#         for device_group in object_groups[obj_key]['devices']:
#             if device_group['type'] == 'terminal' and device_group['key'] == key:
#                 group_found = device_group
#                 break
#
#         if group_found:
#             group_found['count'] += 1
#             group_found['terminals'].append(terminal)
#         else:
#             object_groups[obj_key]['devices'].append({
#                 'type': 'terminal',
#                 'key': key,
#                 'count': 1,
#                 'price': terminal.price_per_terminal,
#                 'terminals': [terminal],
#                 'representative': terminal
#             })
#
#     # Формирование итогового списка данных для таблицы
#     data = []
#     # Для упорядочивания можно отсортировать объекты по имени или id
#     for obj_key in sorted(object_groups.keys(), key=lambda k: k if k != 'none' else 0):
#         group = object_groups[obj_key]
#         # Добавляем строку-заголовок с названием объекта
#         # Если объекта нет, выводим «Без объекта»
#         object_name = (group['object'].object if group['object'] and hasattr(group['object'], 'object')
#                        else "Без объекта")
#         data.append({
#             'id': '',  # пустой id, чтобы понять, что это строка с названием объекта
#             'spec_index': '',
#             'full_name': object_name,
#             'count': '',
#             'price': '',
#             'total': '',
#             'is_object_header': True  # можно использовать на клиенте для оформления строки как заголовка
#         })
#         # Теперь добавляем сгруппированные устройства этого объекта
#         for device_group in group['devices']:
#             if device_group['type'] == 'cabinet':
#                 representative = device_group['representative']
#                 spec_index_value = representative.spec_index if representative.spec_index is not None else ""
#                 data.append({
#                     'id': ', '.join(str(c.id) for c in device_group['cabinet_objects']),
#                     'spec_index': spec_index_value,
#                     'full_name': representative.get_full_name(),
#                     'count': device_group['count'],
#                     'price': device_group['price'],
#                     'total': device_group['count'] * device_group['price'],
#                     'is_object_header': False
#                 })
#             else:  # тип 'terminal'
#                 representative = device_group['representative']
#                 spec_index_value = representative.spec_index if representative.spec_index is not None else ""
#                 data.append({
#                     'id': ', '.join(str(t.id) for t in device_group['terminals']),
#                     'spec_index': spec_index_value,
#                     'full_name': representative.get_full_name(),
#                     'count': device_group['count'],
#                     'price': device_group['price'],
#                     'total': device_group['count'] * device_group['price'],
#                     'is_object_header': False
#                 })
#
#     # Применяем поиск по наименованию (если требуется, при этом можно учитывать и заголовки объектов)
#     if search_value:
#         data = [row for row in data if search_value.lower() in row['full_name'].lower()]
#
#     # Пагинация
#     start = int(request.GET.get('start', 0))
#     length = int(request.GET.get('length', 10))
#     paginated_data = data[start:start + length]
#
#     return JsonResponse({
#         'data': paginated_data,
#         'recordsTotal': len(data),
#         'recordsFiltered': len(data)
#     })


@login_required
def specification_data(request, order_number):
    spec_id = request.GET.get('specification_id')
    if not spec_id:
        return JsonResponse({"error": "specification_id is required"}, status=400)

    search_value = request.GET.get('search[value]', '').strip().lower()
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    # 1) Выбираем терминалы и шкафы без иерархии
    devices = (
        DeviceInSpecification.objects
        .filter(specification_id=spec_id, parent__isnull=True)
        .select_related('device_type', 'obj')
        .prefetch_related(
            'device_parameter_entries',
            'device_work_entries',
            'device_delivery_entries',
            'children__device_parameter_entries',
            'children__device_work_entries',
            'children__device_delivery_entries',
        )
    )

    # 2) Функция расчёта цены одного устройства
    def calc_price(dev: DeviceInSpecification):
        # базовая цена + свои опции
        if dev.device_type.device_type == 'Терминал':
            base = float(dev.price_per_terminal or 0)
        else:  # шкаф
            base = float(dev.price_per_cabinet or 0)
        extras = 0
        for dp in dev.device_parameter_entries.all():
            extras += float(dp.price or 0)
        for dw in dev.device_work_entries.all():
            extras += float(dw.price or 0)
        for dd in dev.device_delivery_entries.all():
            extras += float(dd.price or 0)
        # для шкафов добавляем детей
        if dev.device_type.device_type == 'Шкаф':
            for child in dev.children.filter(device_type__device_type='Терминал'):
                extras += float(child.price_per_terminal or 0)
                # for dp in child.device_parameter_entries.all():
                #     extras += float(dp.price or 0)
                # for dw in child.device_work_entries.all():
                #     extras += float(dw.price or 0)
                # for dd in child.device_delivery_entries.all():
                #     extras += float(dd.price or 0)
        subtotal = base + extras
        # проектный / дисконт
        proj = float(dev.project_coefficient_override or 0)
        disc = float(dev.discount_coefficient_override or 0)
        adjusted = subtotal * (1 + proj / 100) * (1 - disc / 100)
        return adjusted

    # 3) Группируем по объекту и по «ключу» (код+мод+цена)
    groups = {}

    def obj_key(dev):
        return dev.obj.id if dev.obj else 'none'

    def key_for(dev):
        if dev.device_type.device_type == 'Терминал':
            code = dev.terminal.rza_code if dev.terminal else ''
            mod = dev.terminal_mod.mod_code if dev.terminal_mod else ''
            price = f"{float(dev.price_per_terminal or 0):.2f}"
            return (code, mod, price)
        else:
            parts = []
            seen = set()
            for child in dev.children.filter(device_type__device_type='Терминал'):
                c = child.terminal.rza_code or ''
                m = child.terminal_mod.mod_code or ''
                if c not in seen:
                    parts.append((c, m));
                    seen.add(c)
                else:
                    parts.append(('', m))
            parts.append((f"{float(dev.price_per_cabinet or 0):.2f}", ''))
            return tuple(parts)

    for dev in devices:
        gk = obj_key(dev)
        groups.setdefault(gk, {'obj': dev.obj, 'devices': {}})
        k = key_for(dev)
        grp = groups[gk]['devices']
        if k in grp:
            grp[k]['count'] += 1
            grp[k]['ids'].append(dev.id)
        else:
            grp[k] = {
                'repr': dev,
                'count': 1,
                'ids': [dev.id],
                'price': calc_price(dev)
            }

    # 4) Собираем финальный список
    data = []
    for gk in sorted(groups.keys(), key=lambda x: (x == 'none', x)):
        obj = groups[gk]['obj']
        obj_name = obj.object if obj and hasattr(obj, 'object') else 'Без объекта'
        data.append({
            'id': '', 'spec_index': '', 'full_name': obj_name,
            'count': '', 'price': '', 'total': '', 'is_object_header': True
        })
        group_counter = 0
        for grp in groups[gk]['devices'].values():
            group_counter += 1
            dev = grp['repr']
            price = grp['price']
            total = price * grp['count']
            data.append({
                'id': ','.join(map(str, grp['ids'])),
                'spec_index': group_counter,
                'full_name': dev.get_full_name(),
                'count': grp['count'],
                'price': round(price, 2),
                'total': round(total, 2),
                'is_object_header': False
            })

    # 5) Поиск
    if search_value:
        data = [r for r in data
                if not r['is_object_header']
                and search_value in (r['full_name'] or '').lower()
                ]

    # 6) Пагинация
    records_total = len(data)
    paginated = data[start:start + length]

    return JsonResponse({
        'data': paginated,
        'recordsTotal': records_total,
        'recordsFiltered': records_total
    })


@require_GET
@login_required
def get_existing_specifications(request):
    specifications = Specification.objects.all()
    return JsonResponse({
        'specifications': [
            {'id': spec.id, 'name': spec.name}
            for spec in specifications
        ]
    })


@require_GET
@login_required
def get_device_types(request):
    device_types = DeviceType.objects.all()
    return JsonResponse({
        'device_types': [
            {'id': dt.id, 'device_type': dt.device_type}
            for dt in device_types
        ]
    })


@require_GET
@login_required
def get_tco_order_objects(request, order_number):
    """
    Отдаёт JSON-массив объектов, привязанных к заказу order_number.
    Каждая запись — { id, object }.
    """
    try:
        order = Order.objects.get(order_number=order_number)
    except Order.DoesNotExist:
        # Если заказа нет — возвращаем пустой список
        return JsonResponse([], safe=False)

    # Предполагаем, что у модели Order есть related_name='objects' на Object
    qs = order.objects_order.all().values('id', 'object')
    return JsonResponse(list(qs), safe=False)


@require_GET
@login_required
def get_tco_manager(request):
    tco_manager = list(User.objects.filter(groups__name='менеджер по региону').values('id', 'last_name', 'first_name'))
    return JsonResponse(tco_manager, safe=False)


@require_GET
@login_required
def get_tco_works(request):
    q = request.GET.get('q', '')
    tco_works = list(TypeOfWork.objects.filter(TypeOfWork__icontains=q).values('id', 'TypeOfWork'))
    return JsonResponse(tco_works, safe=False)


@require_GET
@login_required
def get_cities(request):
    cities = list(City.objects.all().values('id', 'city'))
    return JsonResponse(cities, safe=False)


@require_GET
@login_required
def api_orders(request):
    search = request.GET.get('search', '')
    page = int(request.GET.get('page', 1))
    per_page = 20

    orders = Order.objects.all()

    if search:
        orders = orders.filter(
            Q(order_number__icontains=search)
        )

    paginator = Paginator(orders, per_page)

    try:
        page_obj = paginator.page(page)
    except EmptyPage:
        page_obj = paginator.page(paginator.num_pages)

    data = {
        "results": [{
            "id": order.id,
            "text": f"Заказ №{order.order_number}" or f"Заказ id {order.id}"
        } for order in page_obj],
        "pagination": {
            "more": page_obj.has_next()
        }
    }
    return JsonResponse(data, safe=False)


# Эндпоинт для получения списка ТКП
@require_GET
@login_required
def api_tcos(request):
    search = request.GET.get('search', '')
    page = int(request.GET.get('page', 1))
    per_page = 20

    tcos = TechnicalCommercialOffer.objects.all()

    if search:
        tcos = tcos.filter(
            Q(offer_number__icontains=search)
        )

    paginator = Paginator(tcos, per_page)
    try:
        page_obj = paginator.page(page)
    except EmptyPage:
        page_obj = paginator.page(paginator.num_pages)

    data = {
        "results": [{
            "id": tco.id,
            "text": f"ТКП №{tco.offer_number}" or f"ТКП id {tco.id}"
        } for tco in page_obj],
        "pagination": {
            "more": page_obj.has_next()
        }
    }
    return JsonResponse(data, safe=False)


# Эндпоинт для получения списка участников запроса (PQ)
@require_GET
@login_required
def api_participants(request):
    search = request.GET.get('search', '')
    page = int(request.GET.get('page', 1))
    per_page = 20

    participants = PQ.objects.all()

    if search:
        participants = participants.filter(
            Q(pq__icontains=search)
        )

    paginator = Paginator(participants, per_page)
    try:
        page_obj = paginator.page(page)
    except EmptyPage:
        page_obj = paginator.page(paginator.num_pages)

    data = {
        "results": [{
            "id": pq.id,
            "text": pq.pq or f"ТКП id {pq.id}"
        } for pq in page_obj],
        "pagination": {
            "more": page_obj.has_next()
        }
    }
    return JsonResponse(data, safe=False)


# Эндпоинт для получения списка спецификаций
@require_GET
@login_required
def api_specifications(request):
    specs = Specification.objects.all()
    data = []
    for spec in specs:
        # Получаем все связанные ТКП через обратную связь many-to-many
        tco_qs = spec.technicalcommercialoffer_set.all()
        if tco_qs.exists():
            # Выбираем первый ТКП (можно изменить на объединение всех)
            tco = tco_qs.first()
            tco_data = {
                "id": tco.id,
                "name": tco.offer_number if tco.offer_number else f"ТКП №{tco.id}"
            }
            # Участник запроса из ТКП
            participant_data = {
                "id": tco.pq.id,
                "name": tco.pq.pq  # поле 'pq' содержит название участника
            } if tco.pq else None
            # Заказ из ТКП
            order_data = {
                "id": tco.order.id,
                "order_number": tco.order.order_number
            } if tco.order else None
        else:
            tco_data = None
            participant_data = None
            order_data = None

        data.append({
            "id": spec.id,
            "name": spec.name,
            "tco": tco_data,
            "participant": participant_data,
            "order": order_data,
        })
    return JsonResponse(data, safe=False)


# @require_GET
# @login_required
# def api_specification_devices(request, spec_id):
#     try:
#         spec = Specification.objects.get(pk=spec_id)
#     except Specification.DoesNotExist:
#         return JsonResponse({"error": "Specification not found"}, status=404)
#
#     devices = []
#
#     # Группировка независимых терминалов (не в шкафах)
#     terminal_dict = {}
#     for terminal in spec.terminals.filter(cabinet__isnull=True):
#         device_name = terminal.get_full_name()
#         key = ("terminal", device_name)
#
#         # Получаем id объекта и категории (или None)
#         obj_id = terminal.terminal_in_object.id if terminal.terminal_in_object else None
#         cat_id = terminal.terminal.device_category.id if terminal.terminal.device_category else None
#
#         if key in terminal_dict:
#             terminal_dict[key]["count"] += 1
#         else:
#             terminal_dict[key] = {
#                 "id": terminal.id,
#                 "name": device_name,
#                 "type": "terminal",
#                 "count": 1,
#                 "price": float(terminal.price_per_terminal),
#                 "object": terminal.terminal_in_object.object if terminal.terminal_in_object else "–",
#                 "object_id": obj_id,
#                 "device_category": terminal.terminal.device_category.device_category if terminal.terminal.device_category else "–",
#                 "device_category_id": cat_id,
#                 "creation_type": "from_specification"
#             }
#
#     # Группировка шкафов с их терминалами
#     cabinet_dict = {}
#     for cabinet in spec.cabinets.all():
#         device_name = cabinet.get_full_name()
#         key = ("cabinet", device_name)
#
#         obj_id = cabinet.cabinet_in_object.id if cabinet.cabinet_in_object else None
#
#         if key in cabinet_dict:
#             # Увеличиваем счетчик шкафов
#             cabinet_dict[key]["count"] += 1
#         else:
#             # Собираем терминалы только для первого шкафа в группе
#             cabinet_terminals = []
#             for terminal in cabinet.specification_terminals.select_related(
#                 'terminal__device_category'
#             ).all():
#                 tpl_term = terminal.terminal
#                 # Категория терминала
#                 if tpl_term.device_category:
#                     term_cat_id = tpl_term.device_category.id
#                     term_cat_name = tpl_term.device_category.device_category
#                 else:
#                     term_cat_id = None
#                     term_cat_name = "–"
#                 terminal_data = {
#                     "id": terminal.id,
#                     "name": terminal.get_full_name(),
#                     "type": "terminal",
#                     "count": 1,
#                     "price": float(terminal.price_per_terminal),
#                     "object_id": obj_id,
#                     "device_category": term_cat_name,
#                     "device_category_id": term_cat_id,
#                 }
#                 cabinet_terminals.append(terminal_data)
#
#             if cabinet_terminals:
#                 first = cabinet_terminals[0]
#                 cat_id = first["device_category_id"]
#                 cat_name = first["device_category"]
#             else:
#                 cat_id = None
#                 cat_name = "–"
#
#             cabinet_dict[key] = {
#                 "id": cabinet.id,
#                 "name": device_name,
#                 "type": "cabinet",
#                 "count": 1,
#                 "price": float(cabinet.price_per_cabinet),
#                 "object": cabinet.cabinet_in_object.object if cabinet.cabinet_in_object else "–",
#                 "object_id": obj_id,
#                 "device_category": cat_name,
#                 "device_category_id": cat_id,
#                 "creation_type": "from_specification",
#                 "terminals": cabinet_terminals
#             }
#
#     # Формируем итоговый список
#     devices = list(terminal_dict.values()) + list(cabinet_dict.values())
#
#     return JsonResponse(devices, safe=False)


@require_GET
@login_required
def api_specification_options(request, spec_id):
    """
    Возвращает JSON со списками опций, которые заданы именно в самой спецификации, но не привязаны
    к конкретным устройствам. Формат ответа:
    {
      parameters: [ { id, name, price, include_in_price }, … ],
      works:      [ { id, name, price, include_in_price }, … ],
      deliveries: [ { id, name, price, include_in_price }, … ]
    }
    """
    try:
        spec = Specification.objects.get(pk=spec_id)
    except Specification.DoesNotExist:
        return JsonResponse({"error": "Specification not found"}, status=404)

    # 1) Сбор «спецификационных» параметров
    spec_params = []
    for entry in spec.specification_parameter_entries.all().select_related('parameter'):
        spec_params.append({
            "id": entry.parameter.id,
            "name": entry.parameter.__str__(),  # обычно .parameter.name или .parameter.text
            "price": float(entry.price) if hasattr(entry.price, 'copy') else float(entry.price),
            "include_in_price": entry.include_in_price
        })

    # 2) Сбор «спецификационных» работ
    spec_works = []
    for entry in spec.specification_work_entries.all().select_related('work'):
        spec_works.append({
            "id": entry.work.id,
            "name": entry.work.__str__(),  # обычно .work.name
            "price": float(entry.price) if hasattr(entry.price, 'copy') else float(entry.price),
            "include_in_price": entry.include_in_price
        })

    # 3) Сбор «спецификационных» способов доставки
    spec_deliv = []
    for entry in spec.specification_delivery_entries.all().select_related('delivery_type'):
        spec_deliv.append({
            "id": entry.delivery_type.id,
            "name": entry.delivery_type.name,
            "price": float(entry.price) if hasattr(entry.price, 'copy') else float(entry.price),
            "include_in_price": entry.include_in_price
        })

    return JsonResponse({
        "parameters": spec_params,
        "works": spec_works,
        "deliveries": spec_deliv
    }, safe=False)


@require_GET
@login_required
def api_specification_devices(request, spec_id):
    try:
        spec = Specification.objects.get(pk=spec_id)
    except Specification.DoesNotExist:
        return JsonResponse({"error": "Specification not found"}, status=404)

    terminal_dict = {}
    cabinet_dict = {}

    # === 1) Независимые терминалы (device_type_id=1 и нет parent) ===
    independent_terms = (
        DeviceInSpecification.objects
        .filter(specification=spec, device_type_id=1, parent__isnull=True)
        .select_related(
            'terminal__device_category',
            'terminal_mod',
            'obj'
        )
        .prefetch_related(
            'device_parameter_entries__parameter',
            'device_work_entries__work',
            'device_delivery_entries__delivery_type',
        )
    )

    for term in independent_terms:
        device_name = term.get_full_name()
        price_per_term = float(term.price_per_terminal or 0)

        obj_id = term.obj.id if term.obj else None
        obj_name = term.obj.object if term.obj else "–"

        if term.terminal and term.terminal.device_category:
            cat_id = term.terminal.device_category.id
            cat_name = term.terminal.device_category.device_category
        else:
            cat_id = None
            cat_name = "–"

        # Собираем опции (parameters)
        param_list = []
        for dp in term.device_parameter_entries.all():
            param_list.append({
                "id": dp.parameter.id,
                "name": dp.parameter.__str__(),
                "price": float(dp.price or 0),
                "include_in_price": dp.include_in_price,
            })

        # Преобразуем в «хэширующийся» кортеж: ( (param_id, price, include), … )
        param_key = tuple(
            sorted(
                (p["id"], p["price"], p["include_in_price"])
                for p in param_list
            )
        )

        # Собираем работы (works)
        work_list = []
        for dw in term.device_work_entries.all():
            work_list.append({
                "id": dw.work.id,
                "name": dw.work.__str__(),
                "price": float(dw.price or 0),
                "include_in_price": dw.include_in_price,
            })
        work_key = tuple(
            sorted(
                (w["id"], w["price"], w["include_in_price"])
                for w in work_list
            )
        )

        # Собираем доставки (deliveries)
        delivery_list = []
        for dd in term.device_delivery_entries.all():
            delivery_list.append({
                "id": dd.delivery_type.id,
                "name": dd.delivery_type.name,
                "price": float(dd.price or 0),
                "include_in_price": dd.include_in_price,
            })
        delivery_key = tuple(
            sorted(
                (d["id"], d["price"], d["include_in_price"])
                for d in delivery_list
            )
        )

        key = ("terminal", device_name, price_per_term, param_key, work_key, delivery_key)

        if key in terminal_dict:
            terminal_dict[key]["count"] += 1
        else:
            terminal_dict[key] = {
                "id": term.id,
                "name": device_name,
                "type": "terminal",
                "type_id": 1,
                "count": 1,
                "price": float(term.price_per_terminal or 0),
                "object": obj_name,
                "object_id": obj_id,
                "device_category": cat_name,
                "device_category_id": cat_id,
                "creation_type": "from_specification",
                "parameters": param_list,
                "works": work_list,
                "deliveries": delivery_list,
            }

    # === 2) Шкафы (device_type_id=2 и нет parent) ===
    cabinets = (
        DeviceInSpecification.objects
        .filter(specification=spec, device_type_id=2, parent__isnull=True)
        .select_related('obj')
        .prefetch_related(
            # подгружаем детей, чтобы взять у них параметры
            'children__device_parameter_entries__parameter',
            'children__terminal__device_category',
            'children__terminal_mod',
            'children__obj',
            # но работы и доставки шкафа храним в его собственных связях:
            'device_work_entries__work',
            'device_delivery_entries__delivery_type',
        )
    )

    for cab in cabinets:
        device_name = cab.get_full_name()
        price_per_cabinet = float(cab.price_per_cabinet or 0)

        obj_id = cab.obj.id if cab.obj else None
        obj_name = cab.obj.object if cab.obj else "–"

        # === 2.1) Собираем «параметры шкафа» через дочерние терминалы ===
        child_terms = cab.children.filter(device_type_id=1)
        cab_param_map = {}
        for child in child_terms:
            for dp in child.device_parameter_entries.all():
                pid = dp.parameter.id
                if pid not in cab_param_map:
                    cab_param_map[pid] = {
                        "id": pid,
                        "name": dp.parameter.__str__(),
                        "price": float(dp.price or 0),
                        "include_in_price": dp.include_in_price,
                    }
        cab_param_list = list(cab_param_map.values())

        cab_params_key = tuple(
            sorted(
                (p["id"], p["price"], p["include_in_price"])
                for p in cab_param_list
            )
        )

        # === 2.2) Собираем работы шкафа (device_work_entries) ===
        cab_work_list = []
        for dw in cab.device_work_entries.all():
            cab_work_list.append({
                "id": dw.work.id,
                "name": dw.work.__str__(),
                "price": float(dw.price or 0),
                "include_in_price": dw.include_in_price,
            })

        cab_works_key = tuple(
            sorted(
                (w["id"], w["price"], w["include_in_price"])
                for w in cab_work_list
            )
        )

        # === 2.3) Собираем доставки шкафа (device_delivery_entries) ===
        cab_delivery_list = []
        for dd in cab.device_delivery_entries.all():
            cab_delivery_list.append({
                "id": dd.delivery_type.id,
                "name": dd.delivery_type.name,
                "price": float(dd.price or 0),
                "include_in_price": dd.include_in_price,
            })

        cab_delivery_key = tuple(
            sorted(
                (d["id"], d["price"], d["include_in_price"])
                for d in cab_delivery_list
            )
        )

        child_keys = []
        for child in child_terms:
            # Собираем параметры child (id, price, include)
            c_params = tuple(
                sorted(
                    (dp.parameter.id, float(dp.price or 0), dp.include_in_price)
                    for dp in child.device_parameter_entries.all()
                )
            )
            # Собираем works и deliveries аналогично:
            c_works = tuple(
                sorted(
                    (dw.work.id, float(dw.price or 0), dw.include_in_price)
                    for dw in child.device_work_entries.all()
                )
            )
            c_deliv = tuple(
                sorted(
                    (dd.delivery_type.id, float(dd.price or 0), dd.include_in_price)
                    for dd in child.device_delivery_entries.all()
                )
            )
            # Имя и цена child
            c_name = child.get_full_name()
            c_price = float(child.price_per_terminal or 0)
            child_keys.append((c_name, c_price, c_params, c_works, c_deliv))
        # Сортируем, чтобы получился детерминированный кортеж-ключ:
        child_keys = tuple(sorted(child_keys, key=lambda x: (x[0], x[1])))

        key = ("cabinet", device_name, price_per_cabinet, cab_params_key, cab_works_key, cab_delivery_key, child_keys)

        if key in cabinet_dict:
            cabinet_dict[key]["count"] += 1
        else:
            # === 2.4) Формируем список дочерних терминалов с их собственными опциями ===
            cabinet_terminals = []
            for child in child_terms:
                if child.terminal and child.terminal.device_category:
                    term_cat_id = child.terminal.device_category.id
                    term_cat_name = child.terminal.device_category.device_category
                else:
                    term_cat_id = None
                    term_cat_name = "–"

                term_obj_id = child.obj.id if child.obj else None

                # Опции терминала
                child_param_list = []
                for dp in child.device_parameter_entries.all():
                    child_param_list.append({
                        "id": dp.parameter.id,
                        "name": dp.parameter.__str__(),
                        "price": float(dp.price or 0),
                        "include_in_price": dp.include_in_price,
                    })

                # Работы терминала
                child_work_list = []
                for dw in child.device_work_entries.all():
                    child_work_list.append({
                        "id": dw.work.id,
                        "name": dw.work.__str__(),
                        "price": float(dw.price or 0),
                        "include_in_price": dw.include_in_price,
                    })

                # Доставки терминала
                child_delivery_list = []
                for dd in child.device_delivery_entries.all():
                    child_delivery_list.append({
                        "id": dd.delivery_type.id,
                        "name": dd.delivery_type.name,
                        "price": float(dd.price or 0),
                        "include_in_price": dd.include_in_price,
                    })

                terminal_data = {
                    "id": child.id,
                    "name": child.get_full_name(),
                    "type": "terminal",
                    "type_id": 1,
                    "count": 1,
                    "price": float(child.price_per_terminal or 0),
                    "object_id": term_obj_id,
                    "device_category": term_cat_name,
                    "device_category_id": term_cat_id,
                    "parameters": child_param_list,
                    "works": child_work_list,
                    "deliveries": child_delivery_list,
                }
                cabinet_terminals.append(terminal_data)

            # Определяем device_category шкафа по первому терминалу (если есть)
            if cabinet_terminals:
                first = cabinet_terminals[0]
                cat_id = first["device_category_id"]
                cat_name = first["device_category"]
            else:
                cat_id = None
                cat_name = "–"

            cabinet_dict[key] = {
                "id": cab.id,
                "name": device_name,
                "type": "cabinet",
                "type_id": 2,
                "count": 1,
                "price": float(cab.price_per_cabinet or 0),
                "object": obj_name,
                "object_id": obj_id,
                "device_category": cat_name,
                "device_category_id": cat_id,
                "creation_type": "from_specification",

                # Параметры шкафа (агрегированные из его терминалов)
                "parameters": cab_param_list,

                # Работы шкафа (берутся из его device_work_entries)
                "works": cab_work_list,

                # Доставки шкафа (берутся из его device_delivery_entries)
                "deliveries": cab_delivery_list,

                # Список терминалов (каждый со своими параметрами/работами/доставками)
                "terminals": cabinet_terminals,
            }

    devices = list(terminal_dict.values()) + list(cabinet_dict.values())
    return JsonResponse(devices, safe=False)


# Эндпоинт для получения списка типовых схем
@require_GET
@login_required
def api_typical_schemes(request):
    schemes = TypicalSchemes.objects.all()
    data = []
    for scheme in schemes:
        terminal_count = sum(item.quantity for item in scheme.template_terminals.all())
        cabinet_count = sum(item.quantity for item in scheme.template_cabinets.all())
        device_count = terminal_count + cabinet_count
        data.append({
            "id": scheme.id,
            "name": scheme.scheme_name,
            "device_count": device_count,
        })
    return JsonResponse(data, safe=False)


# Эндпоинт для получения устройств (терминалов) конкретной типовой схемы
@require_GET
@login_required
def api_typical_scheme_devices(request, scheme_id):
    try:
        scheme = TypicalSchemes.objects.get(pk=scheme_id)
    except TypicalSchemes.DoesNotExist:
        return JsonResponse({"error": "Схема не найдена"}, status=404)

    # 1) Независимые терминалы
    terminal_dict = {}
    for link in scheme.template_terminals.select_related('template_terminal__device_category',
                                                         'template_terminal__template_terminal_device__device_category', ).all():
        tpl = link.template_terminal
        device_name = str(tpl)
        key = ("terminal", device_name)

        # в схемах нет объекта, поэтому None
        obj_id = None
        # категория из TemplateTerminal
        device_cat = tpl.template_terminal_device.device_category if tpl.template_terminal_device else None
        cat_id = device_cat.id if device_cat else None
        cat_name = device_cat.device_category if device_cat else "–"

        if key in terminal_dict:
            terminal_dict[key]["count"] += link.quantity
        else:
            terminal_dict[key] = {
                "id": link.id,
                "name": device_name,
                "type": "terminal",
                "count": link.quantity,
                "price": float(tpl.template_terminal_price_list or 0),
                "object": "Без объекта",
                "object_id": obj_id,
                "device_category": cat_name,
                "device_category_id": cat_id,
                "creation_type": "from_scheme"
            }

    # 2) Шкафы с терминалами
    cabinet_dict = {}
    for link in scheme.template_cabinets.select_related().all():
        tpl_cab = link.template_cabinet
        device_name = str(tpl_cab)
        key = ("cabinet", device_name)

        obj_id = None

        if key in cabinet_dict:
            cabinet_dict[key]["count"] += link.quantity
        else:
            # собираем терминалы из TemplateCabinet
            cabinet_terminals = []
            for tpl_term in tpl_cab.template_terminals.select_related(
                    'template_terminal_device__device_category').all():
                if tpl_term.template_terminal_device and tpl_term.template_terminal_device.device_category:
                    term_device_cat = tpl_term.template_terminal_device.device_category
                    term_cat_id = term_device_cat.id
                    term_cat_name = term_device_cat.device_category
                else:
                    term_cat_id = None
                    term_cat_name = "–"
                cabinet_terminals.append({
                    "id": tpl_term.id,
                    "name": str(tpl_term),
                    "type": "terminal",
                    "count": tpl_term.template_terminal_quantity if hasattr(tpl_term,
                                                                            'template_terminal_quantity') else 1,
                    "price": float(tpl_term.template_terminal_price_list or 0),
                    "object": "Без объекта",
                    "object_id": obj_id,
                    "device_category": term_cat_name,
                    "device_category_id": term_cat_id,
                })

            if cabinet_terminals:
                first_term = cabinet_terminals[0]
                cat_id = first_term["device_category_id"]
                cat_name = first_term["device_category"]
            else:
                cat_id = None
                cat_name = "–"

            cabinet_dict[key] = {
                "id": link.id,
                "name": device_name,
                "type": "cabinet",
                "count": link.quantity,
                "price": float(tpl_cab.template_cabinet_price_list or 0),
                "object": "Без объекта",
                "object_id": obj_id,
                "device_category": cat_name,
                "device_category_id": cat_id,
                "creation_type": "from_scheme",
                "terminals": cabinet_terminals
            }

    # 3) Возврат
    devices = list(terminal_dict.values()) + list(cabinet_dict.values())
    return JsonResponse(devices, safe=False)


@require_GET
@login_required
def get_parameter_to_spec(request):
    q = request.GET.get('q', '')
    parameters = Parameter.objects.all()
    if q:
        parameters = parameters.filter(name__icontains=q)

    data = list(parameters.values('id', 'name'))
    results = [{'id': item['id'], 'text': item['name']} for item in data]
    return JsonResponse({'results': results})


@require_http_methods(['GET', 'POST'])
@login_required
def api_spec_groups(request, spec_id):
    spec = get_object_or_404(Specification, pk=spec_id)
    if request.method == 'GET':
        qs = spec.device_groups.all()
        data = [
            {
                'object_id': g.object_id,
                'category_id': g.device_category_id,
                'project_coefficient': float(g.project_coefficient)
            }
            for g in qs
        ]
        return JsonResponse(data, safe=False)
    # POST: payload = [{'object_id':1,'category_id':2,'project_coefficient':110}, ...]
    import json
    groups = json.loads(request.body)
    for grp in groups:
        obj = get_object_or_404(Object, pk=grp['object_id'])
        cat = get_object_or_404(DeviceCategory, pk=grp['category_id'])
        gdg, created = SpecificationDeviceGroup.objects.update_or_create(
            specification=spec,
            object=obj,
            device_category=cat,
            defaults={'project_coefficient': Decimal(grp['project_coefficient']), }
        )
    return JsonResponse({'status': 'ok'})


@require_POST
@login_required
@transaction.atomic
def api_specification_create(request):
    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({"error": "Bad JSON"}, status=400)

    # 1) Создадим новую Specification
    spec_name = data.get('name', '').strip()
    vat_rate = data.get('vat_rate', 0)
    if not spec_name:
        return JsonResponse({"error": "Не задано название спецификации"}, status=400)

    spec = Specification.objects.create(name=spec_name, vat_rate=vat_rate)

    # 2) Сохраним spec-опции
    # 2.1) Параметры
    for p in data.get('options', {}).get('parameters', []):
        param_id = p.get('id')
        price = p.get('price', 0)
        if not param_id:
            continue
        SpecificationParameter.objects.create(
            specification=spec,
            parameter_id=param_id,
            price=price,
            include_in_price=False
        )

    # 2.2) Работы
    for w in data.get('options', {}).get('works', []):
        work_id = w.get('id')
        price = w.get('price', 0)
        if not work_id:
            continue
        SpecificationWork.objects.create(
            specification=spec,
            work_id=work_id,
            price=price,
            include_in_price=False
        )

    # 2.3) Доставки
    for d in data.get('options', {}).get('deliveries', []):
        deliv_id = d.get('id')
        price = d.get('price', 0)
        if not deliv_id:
            continue
        SpecificationDelivery.objects.create(
            specification=spec,
            delivery_type_id=deliv_id,
            price=price,
            include_in_price=False
        )

    # 3) Сохраняем «устройства»
    for dev in data.get('devices', []):
        dtype = dev.get('device_type')  # "terminal" или "cabinet"
        creation_type = dev.get('creation_type')  # "from_specification" или "from_manual"
        source_id = dev.get('source_id')  # если from_specification
        obj_id = dev.get('object_id')
        cat_id = dev.get('category_id')
        project_ratio = dev.get('project_ratio')
        discount_ratio = dev.get('discount_ratio')
        quantity = dev.get('quantity', 1)
        price = dev.get('price', 0)
        child_terms = dev.get('child_terminals', [])

        # 3.1) Обработка «терминала»
        if dtype == 'terminal':
            for _ in range(quantity):
                new_dev = None
                # 3.1.1) Клонировать терминал из существующей записи, если from_specification+source_id
                if creation_type == 'from_specification' and source_id:
                    try:
                        orig = DeviceInSpecification.objects.get(pk=source_id)
                    except DeviceInSpecification.DoesNotExist:
                        return JsonResponse({"error": f"DeviceInSpecification {source_id} не найден"}, status=404)

                    # Создание клона терминала
                    new_dev = DeviceInSpecification.objects.create(
                        parent=orig.parent,  # терминал внутри шкафа или None
                        specification=spec,
                        device_type=orig.device_type,  # должен быть тот же «Терминал»
                        obj_id=obj_id,
                        index=orig.index,
                        terminal_id=orig.terminal_id,
                        terminal_mod_id=orig.terminal_mod_id,
                        terminal_in_cab=orig.terminal_in_cab,
                        price_per_terminal=price,  # цена берётся из payload
                        supply_voltage=orig.supply_voltage,
                        cabinet_construction=orig.cabinet_construction,
                        cabinet_base=orig.cabinet_base,
                        cabinet_cable_entry=orig.cabinet_cable_entry,
                        cabinet_door_option=orig.cabinet_door_option,
                        price_per_cabinet=None,
                        project_coefficient_override=project_ratio,
                        discount_coefficient_override=discount_ratio,
                    )

                    # Навесим связи «параметры/работы/доставка» исключительно из payload.dev["options"]
                    for opt in dev.get('options', []):
                        opt_type = opt.get('option_type')
                        opt_id = opt.get('option_id')
                        opt_price = opt.get('price', 0)
                        if opt_type == 'functional':
                            DeviceParameter.objects.create(
                                device=new_dev,
                                parameter_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'work':
                            DeviceWork.objects.create(
                                device=new_dev,
                                work_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'delivery':
                            DeviceDelivery.objects.create(
                                device=new_dev,
                                delivery_type_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )

                # 3.1.2) Создать новый «ручной» терминал, если from_manual или from_specification без source_id
                elif creation_type == 'from_manual' or (creation_type == 'from_specification' and not source_id):
                    # Определяем device_type-объект «Терминал»
                    dtype_obj = DeviceType.objects.get(device_type='Терминал')

                    new_dev = DeviceInSpecification.objects.create(
                        parent=None,
                        specification=spec,
                        device_type=dtype_obj,
                        obj_id=obj_id,
                        index=None,
                        terminal_id=dev.get('device_rza_id'),
                        terminal_mod_id=dev.get('mod_rza_id'),
                        terminal_in_cab='N',
                        price_per_terminal=price,
                        supply_voltage=None,
                        cabinet_construction=None,
                        cabinet_base=None,
                        cabinet_cable_entry=None,
                        cabinet_door_option=None,
                        price_per_cabinet=None,
                        project_coefficient_override=project_ratio,
                        discount_coefficient_override=discount_ratio
                    )

                    # Навесим все sub-опции из payload
                    for opt in dev.get('options', []):
                        opt_type = opt.get('option_type')
                        opt_id = opt.get('option_id')
                        opt_price = opt.get('price', 0)
                        if opt_type == 'functional':
                            DeviceParameter.objects.create(
                                device=new_dev,
                                parameter_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'work':
                            DeviceWork.objects.create(
                                device=new_dev,
                                work_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'delivery':
                            DeviceDelivery.objects.create(
                                device=new_dev,
                                delivery_type_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )

                else:
                    # Некорректные данные для терминала
                    return JsonResponse({"error": "Некорректные данные: терминал"}, status=400)

        # 3.2) Обработка «шкафа»
        elif dtype == 'cabinet':
            for _ in range(quantity):
                new_dev = None
                # 3.2.1) Клонировать шкаф из существующей записи, если from_specification+source_id
                if creation_type == 'from_specification' and source_id:
                    try:
                        orig = DeviceInSpecification.objects.get(pk=source_id)
                    except DeviceInSpecification.DoesNotExist:
                        return JsonResponse({"error": f"DeviceInSpecification {source_id} не найден"}, status=404)

                    # Создание клона шкафа
                    new_dev = DeviceInSpecification.objects.create(
                        parent=None,
                        specification=spec,
                        device_type=orig.device_type,  # должен быть тот же «Шкаф»
                        obj_id=obj_id,
                        index=orig.index,
                        terminal_id=None,
                        terminal_mod_id=None,
                        terminal_in_cab=None,
                        price_per_terminal=None,
                        supply_voltage=orig.supply_voltage,
                        cabinet_construction=orig.cabinet_construction,
                        cabinet_base=orig.cabinet_base,
                        cabinet_cable_entry=orig.cabinet_cable_entry,
                        cabinet_door_option=orig.cabinet_door_option,
                        price_per_cabinet=price,  # цена конструктив-части из payload
                        project_coefficient_override=project_ratio,
                        discount_coefficient_override=discount_ratio
                    )

                    # Навесим связи «параметры/работы/доставка» на клон-шаф (из payload.dev["options"])
                    for opt in dev.get('options', []):
                        opt_type = opt.get('option_type')
                        opt_id = opt.get('option_id')
                        opt_price = opt.get('price', 0)
                        if opt_type == 'functional':
                            DeviceParameter.objects.create(
                                device=new_dev,
                                parameter_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'work':
                            DeviceWork.objects.create(
                                device=new_dev,
                                work_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'delivery':
                            DeviceDelivery.objects.create(
                                device=new_dev,
                                delivery_type_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )

                    cabinet_params = list(new_dev.device_parameter_entries.all())

                    # 3.2.2) Подкопировать дочерние терминалы из оригинала, если есть, с ценами из payload.child_terminals
                    for ct in child_terms:
                        child_id = ct.get('id')
                        child_price = ct.get('price', 0)
                        if not child_id:
                            continue
                        try:
                            orig_child = DeviceInSpecification.objects.get(pk=child_id)
                        except DeviceInSpecification.DoesNotExist:
                            return JsonResponse({"error": f"Child DeviceInSpecification {child_id} не найден"},
                                                status=404)

                        # Клонируем терминал под новым шкафом
                        new_child = DeviceInSpecification.objects.create(
                            parent=new_dev,
                            specification=spec,
                            device_type=orig_child.device_type,  # всегда «Терминал»
                            obj_id=orig_child.obj_id,
                            index=orig_child.index,
                            terminal_id=orig_child.terminal_id,
                            terminal_mod_id=orig_child.terminal_mod_id,
                            terminal_in_cab='Y',
                            price_per_terminal=child_price,  # цена из payload
                            supply_voltage=orig_child.supply_voltage,
                            cabinet_construction=orig_child.cabinet_construction,
                            cabinet_base=orig_child.cabinet_base,
                            cabinet_cable_entry=orig_child.cabinet_cable_entry,
                            cabinet_door_option=orig_child.cabinet_door_option,
                            price_per_cabinet=None,
                            project_coefficient_override=project_ratio,
                            discount_coefficient_override=discount_ratio
                        )

                        for dp in cabinet_params:
                            DeviceParameter.objects.create(
                                device=new_child,
                                parameter=dp.parameter,
                                price=dp.price,
                                include_in_price=dp.include_in_price
                            )
                        for dw in orig_child.device_work_entries.all():
                            DeviceWork.objects.create(
                                device=new_child,
                                work=dw.work,
                                price=dw.price,
                                include_in_price=dw.include_in_price
                            )
                        for dd in orig_child.device_delivery_entries.all():
                            DeviceDelivery.objects.create(
                                device=new_child,
                                delivery_type=dd.delivery_type,
                                price=dd.price,
                                include_in_price=dd.include_in_price
                            )

                # 3.2.3) Создать новый «ручной шкаф», если from_manual или from_specification без source_id
                elif creation_type == 'from_manual' or (creation_type == 'from_specification' and not source_id):
                    dtype_obj = DeviceType.objects.get(device_type='Шкаф')

                    new_dev = DeviceInSpecification.objects.create(
                        parent=None,
                        specification=spec,
                        device_type=dtype_obj,
                        obj_id=obj_id,
                        index=None,
                        terminal_id=None,
                        terminal_mod_id=None,
                        terminal_in_cab=None,
                        price_per_terminal=None,
                        supply_voltage=None,
                        cabinet_construction=None,
                        cabinet_base=None,
                        cabinet_cable_entry=None,
                        cabinet_door_option=None,
                        price_per_cabinet=price,
                        project_coefficient_override=project_ratio,
                        discount_coefficient_override=discount_ratio
                    )

                    # Навесим на новый шкаф все sub-опции из payload
                    for opt in dev.get('options', []):
                        opt_type = opt.get('option_type')
                        opt_id = opt.get('option_id')
                        opt_price = opt.get('price', 0)
                        if opt_type == 'functional':
                            DeviceParameter.objects.create(
                                device=new_dev,
                                parameter_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'work':
                            DeviceWork.objects.create(
                                device=new_dev,
                                work_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )
                        elif opt_type == 'delivery':
                            DeviceDelivery.objects.create(
                                device=new_dev,
                                delivery_type_id=opt_id,
                                price=opt_price,
                                include_in_price=True
                            )

                    # 3.2.4) Создаём дочерние терминалы «ручного шкафа» по payload.child_terminals
                    for ct in child_terms:
                        DeviceInSpecification.objects.create(
                            parent=new_dev,
                            specification=spec,
                            device_type=DeviceType.objects.get(device_type='Терминал'),
                            obj_id=None,
                            index=None,
                            terminal_id=ct.get('device_rza_id'),
                            terminal_mod_id=ct.get('mod_rza_id'),
                            terminal_in_cab='Y',
                            price_per_terminal=ct.get('price', 0),
                            supply_voltage=None,
                            cabinet_construction=None,
                            cabinet_base=None,
                            cabinet_cable_entry=None,
                            cabinet_door_option=None,
                            price_per_cabinet=None,
                            project_coefficient_override=project_ratio,
                            discount_coefficient_override=discount_ratio
                        )

                else:
                    # Некорректные данные для шкафа
                    return JsonResponse({"error": "Некорректные данные: шкаф"}, status=400)

        else:
            # Некорректный dtype
            return JsonResponse({"error": f"Неподдерживаемый device_type: {dtype}"}, status=400)

        # Если new_dev всё ещё None → ошибочный payload
        if new_dev is None:
            return JsonResponse({"error": "Не удалось создать устройство"}, status=400)

    return JsonResponse({"status": "ok", "spec_id": spec.id})


@require_POST
@login_required
@transaction.atomic
def api_tco_add_spec(request, tco_id):
    """
    Принимает JSON { spec_id: <номер созданной спецификации> }
    и добавляет эту спецификацию в поле ManyToMany у модели TechnicalCommercialOffer.
    """
    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Bad JSON'}, status=400)

    spec_id = payload.get('spec_id')
    if not spec_id:
        return JsonResponse({'error': 'spec_id не передан'}, status=400)

    try:
        tco = TechnicalCommercialOffer.objects.get(pk=tco_id)
    except TechnicalCommercialOffer.DoesNotExist:
        return JsonResponse({'error': f'TCO {tco_id} не найден'}, status=404)

    try:
        spec = Specification.objects.get(pk=spec_id)
    except Specification.DoesNotExist:
        return JsonResponse({'error': f'Specification {spec_id} не найден'}, status=404)

    # Добавляем в M2M
    tco.specification.add(spec)
    return JsonResponse({'success': True})


class ParseTcoFromExcelView(View):
    def post(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({'error': 'Доступ запрещен'}, status=403)

        excel_file = request.FILES.get('file')
        participant_id = request.POST.get('participant_id')

        if not excel_file or not participant_id:
            return JsonResponse({'error': 'Файл или ID участника не предоставлены'}, status=400)

        try:
            # Здесь будет ваша функция, которая:
            # 1. Конвертирует excel_file в текст
            # 2. Формирует промпт
            # 3. Отправляет запрос к AI (Gemini, GPT и т.д.)
            # 4. Получает и парсит JSON ответ от AI
            # Для примера вернем "заглушку"

            # parsed_data = parse_excel_with_ai(excel_file) # <-- Ваша реальная функция
            parsed_data = {
                "customer_name": "ООО 'РН Уватнефтегаз' (из файла)",
                "project_name": "Пример проекта из Excel",
                "proposal_number": "ТКП-AI-123",
                "total_price": 543210.99
            }

            return JsonResponse(parsed_data)

        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)


# Также понадобится View для сохранения данных
class SaveTcoFromPreview(View):
    def post(self, request, *args, **kwargs):
        data = json.loads(request.body)

        # Здесь можно добавить валидацию данных через Django Forms

        try:
            proposal = TechnicalCommercialOffer.objects.create(
                participant_id=data.get('participant_id'),  # Убедитесь, что модель это поддерживает
                customer_name=data.get('customer_name'),
                project_name=data.get('project_name'),
                proposal_number=data.get('proposal_number'),
                total_price=data.get('total_price'),
                # ... другие поля
            )
            return JsonResponse({'status': 'success', 'proposal_id': proposal.id})
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)
