from django.db import transaction, IntegrityError
from django.db.models import Q
from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator, EmptyPage

from devices.serializers import *
from main.models import NkuInOrder
from devices.forms import *
import json


@login_required
def devices_nku_devices(request, *args, **kwargs):
    devices = DeviceNKU.objects.all().order_by('id')
    context = {
        'devices': devices,
    }
    return render(request, 'catalog/devices_nku.html', context)


@login_required
def nku_devices_data(request):
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    nku_devices = DeviceNKU.objects.all()

    # Добавляем смещение для индекса столбца
    # Сортировка начинается со 2 столбца (индекс 1 в таблице DataTables)
    order_fields = ['id', 'nku_name', 'nku_short_name', 'nku_mod']

    # Пропускаем первый столбец с чекбоксом
    if order_column_index and order_dir:
        # Смещаем индекс, чтобы пропустить первый не сортируемый столбец
        order_column_index = int(order_column_index) - 1

        if 0 <= order_column_index < len(order_fields):
            order_field = order_fields[order_column_index]
            if order_dir == 'desc':
                order_field = '-' + order_field
            nku_devices = DeviceNKU.objects.all().order_by(order_field)
        else:
            nku_devices = DeviceNKU.objects.all()
    else:
        nku_devices = DeviceNKU.objects.all().order_by('id')

    # Фильтрация поиска
    if search_value:
        nku_devices = nku_devices.filter(
            Q(nku_name__icontains=search_value) |
            Q(nku_name_rod__icontains=search_value) |
            Q(nku_short_name__icontains=search_value) |
            Q(nku_mod__icontains=search_value)
        )

    # Пагинация
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length == -1:
        page_nku_devices = nku_devices
        records_total = nku_devices.count()
    else:
        page_number = (start // length) + 1
        page_size = length
        paginator = Paginator(nku_devices, page_size)
        try:
            page_nku_devices = paginator.page(page_number)
        except EmptyPage:
            page_nku_devices = []
        records_total = paginator.count

    serializer = DeviceNkuSerializer(page_nku_devices, many=True)
    data = []
    for order_data in serializer.data:
        formatted_data = {
            'id': order_data['id'],
            'nku_name': order_data['nku_name'],
            'nku_name_rod': order_data['nku_name_rod'],
            'nku_short_name': order_data['nku_short_name'],
            'nku_mod': order_data['nku_mod'],
        }
        data.append(formatted_data)

    return JsonResponse({
        'data': data,
        'recordsTotal': records_total,
        'recordsFiltered': records_total if not search_value else len(serializer.data)
    })


@require_POST
@login_required
def add_nku_device(request):
    try:
        nku_name = request.POST.get('nku_name')
        nku_name_rod = request.POST.get('nku_name_rod')
        nku_short_name = request.POST.get('nku_short_name')
        nku_mod = request.POST.get('nku_mod')

        device_type_ids = DeviceType.objects.filter(device_type__in=["НКУ"])
        device_class_id = DeviceClass.objects.get(device_class="НКУ")

        # Создаем объект DeviceRZA
        nku_device = DeviceNKU.objects.create(
            nku_name=nku_name,
            nku_name_rod=nku_name_rod,
            nku_short_name=nku_short_name,
            nku_mod=nku_mod,
            device_class=device_class_id,
        )

        nku_device.device_type.set(device_type_ids)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_nku_device(request, nku_device_id):
    nku_device = get_object_or_404(DeviceNKU, id=nku_device_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if NkuInOrder.objects.filter(nku=nku_device).exists():
                return JsonResponse({'success': False, 'error': 'Данное устройство привязано к устройствам в заказе.'})
            nku_device.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_nku_devices(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление устройств
        DeviceNKU.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'NkuInOrder_nku_device_id' in error_message:
            error_message = "Невозможно удалить выбранные устройства, так как они привязаны к заказам."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_nku_device(request, nku_device_id):
    nku_device = get_object_or_404(DeviceNKU, id=nku_device_id)
    return JsonResponse({
        'id': nku_device.id,
        'nku_name': nku_device.nku_name,
        'nku_name_rod': nku_device.nku_name_rod,
        'nku_short_name': nku_device.nku_short_name,
        'nku_mod': nku_device.nku_mod,
    })


@require_POST
@login_required
def edit_nku_device(request):
    nku_device_id = request.POST.get('id')
    nku_device = get_object_or_404(DeviceNKU, id=nku_device_id)
    try:
        nku_device.nku_name = request.POST.get('nku_name')
        nku_device.nku_name_rod = request.POST.get('nku_name_rod')
        nku_device.nku_short_name = request.POST.get('nku_short_name')
        nku_device.nku_mod = request.POST.get('nku_mod')

        nku_device.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})
