from django.db import transaction, IntegrityError
from django.db.models import Q
from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator, EmptyPage

from devices.serializers import *
from main.models import PowerDeviceInOrder
from devices.forms import *
import json


@login_required
def devices_power_devices(request, *args, **kwargs):
    devices = DevicePOWER.objects.all().order_by('id')
    context = {
        'devices': devices,
    }
    return render(request, 'catalog/devices_power_equipment.html', context)


@login_required
def power_devices_data(request):
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    power_devices = DevicePOWER.objects.all()

    # Добавляем смещение для индекса столбца
    # Сортировка начинается со 2 столбца (индекс 1 в таблице DataTables)
    order_fields = ['id', 'power_name', 'power_short_name', 'power_mod']

    # Пропускаем первый столбец с чекбоксом
    if order_column_index and order_dir:
        # Смещаем индекс, чтобы пропустить первый не сортируемый столбец
        order_column_index = int(order_column_index) - 1

        if 0 <= order_column_index < len(order_fields):
            order_field = order_fields[order_column_index]
            if order_dir == 'desc':
                order_field = '-' + order_field
            power_devices = DevicePOWER.objects.all().order_by(order_field)
        else:
            power_devices = DevicePOWER.objects.all()
    else:
        power_devices = DevicePOWER.objects.all().order_by('id')

    # Фильтрация поиска
    if search_value:
        power_devices = power_devices.filter(
            Q(power_name__icontains=search_value) |
            Q(power_name_rod__icontains=search_value) |
            Q(power_short_name__icontains=search_value) |
            Q(power_mod__icontains=search_value)
        )

    # Пагинация
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length == -1:
        page_power_devices = power_devices
        records_total = power_devices.count()
    else:
        page_number = (start // length) + 1
        page_size = length
        paginator = Paginator(power_devices, page_size)
        try:
            page_power_devices = paginator.page(page_number)
        except EmptyPage:
            page_power_devices = []
        records_total = paginator.count

    serializer = DevicePowerSerializer(page_power_devices, many=True)
    data = []
    for order_data in serializer.data:
        formatted_data = {
            'id': order_data['id'],
            'power_name': order_data['power_name'],
            'power_name_rod': order_data['power_name_rod'],
            'power_short_name': order_data['power_short_name'],
            'power_mod': order_data['power_mod'],
        }
        data.append(formatted_data)

    return JsonResponse({
        'data': data,
        'recordsTotal': records_total,
        'recordsFiltered': records_total if not search_value else len(serializer.data)
    })


@require_POST
@login_required
def add_power_device(request):
    try:
        power_name = request.POST.get('power_name')
        power_name_rod = request.POST.get('power_name_rod')
        power_short_name = request.POST.get('power_short_name')
        power_mod = request.POST.get('power_mod')

        device_type_ids = DeviceType.objects.filter(device_type__in=["Силовое оборудование"])
        device_class_id = DeviceClass.objects.get(device_class="Силовое оборудование")

        # Создаем объект DeviceRZA
        power_device = DevicePOWER.objects.create(
            power_name=power_name,
            power_name_rod=power_name_rod,
            power_short_name=power_short_name,
            power_mod=power_mod,
            device_class=device_class_id,
        )

        power_device.device_type.set(device_type_ids)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_power_device(request, power_device_id):
    power_device = get_object_or_404(DevicePOWER, id=power_device_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if PowerDeviceInOrder.objects.filter(power_device=power_device).exists():
                return JsonResponse({'success': False, 'error': 'Данное устройство привязано к устройствам в заказе.'})
            power_device.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_power_devices(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление устройств
        DevicePOWER.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'PowerDeviceInOrder_power_device_id' in error_message:
            error_message = "Невозможно удалить выбранные устройства, так как они привязаны к заказам."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_power_device(request, power_device_id):
    power_device = get_object_or_404(DevicePOWER, id=power_device_id)
    return JsonResponse({
        'id': power_device.id,
        'power_name': power_device.power_name,
        'power_name_rod': power_device.power_name_rod,
        'power_short_name': power_device.power_short_name,
        'power_mod': power_device.power_mod,
    })


@require_POST
@login_required
def edit_power_device(request):
    power_device_id = request.POST.get('id')
    power_device = get_object_or_404(DevicePOWER, id=power_device_id)
    try:
        power_device.power_name = request.POST.get('power_name')
        power_device.power_name_rod = request.POST.get('power_name_rod')
        power_device.power_short_name = request.POST.get('power_short_name')
        power_device.power_mod = request.POST.get('power_mod')

        power_device.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})
