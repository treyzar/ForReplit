from django.db import transaction, IntegrityError
from django.db.models import Q
from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.http import require_POST, require_GET
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator, EmptyPage

from devices.serializers import *
from devices.forms import *
from devices.utils import validate_terminal_layout, get_terminal_size_from_components
from devices.constants import TERMINAL_SIZES, TERMINAL_LAYOUT_PARAMS
from devices.services import generate_automatic_layout
from main.models import TerminalInOrder
import traceback
import json


@login_required
def devices_relay_terminals(request, *args, **kwargs):
    devices = DeviceRZA.objects.all().order_by('id')
    device_categories = DeviceCategory.objects.all()
    voltage_classes = VoltageClass.objects.all()
    form = DeviceForm()
    context = {
        'form': form,
        'devices': devices,
        'device_categories': device_categories,
        'voltage_classes': voltage_classes,
    }
    return render(request, 'catalog/devices_relay_terminals.html', context)


@login_required
def relay_terminals_data(request):
    search_value = request.GET.get('search[value]', '')
    order_column_index = request.GET.get('order[0][column]', '')
    order_dir = request.GET.get('order[0][dir]', 'asc')

    terminals = DeviceRZA.objects.all().select_related("device_category").prefetch_related("voltage_class")

    # Добавляем смещение для индекса столбца
    # Сортировка начинается со 2 столбца (индекс 1 в таблице DataTables)
    order_fields = ['id', 'rza_name', 'rza_short_name', 'rza_code', 'device_category__device_category',
                    'voltage_class__voltage_class']

    # Пропускаем первый столбец с чекбоксом
    if order_column_index and order_dir:
        # Смещаем индекс, чтобы пропустить первый не сортируемый столбец
        order_column_index = int(order_column_index) - 1

        if 0 <= order_column_index < len(order_fields):
            order_field = order_fields[order_column_index]
            if order_dir == 'desc':
                order_field = '-' + order_field
            terminals = DeviceRZA.objects.all().select_related("device_category").prefetch_related(
                "voltage_class").order_by(order_field)
        else:
            terminals = DeviceRZA.objects.all().select_related("device_category").prefetch_related("voltage_class")
    else:
        terminals = DeviceRZA.objects.all().select_related("device_category").prefetch_related(
            "voltage_class").order_by('id')

    # Фильтрация поиска
    if search_value:
        terminals = terminals.filter(
            Q(rza_name__icontains=search_value) |
            Q(rza_name_rod__icontains=search_value) |
            Q(rza_short_name__icontains=search_value) |
            Q(rza_code__icontains=search_value) |
            Q(device_category__device_category__icontains=search_value) |
            Q(voltage_class__voltage_class__icontains=search_value)

        )

    # Пагинация
    start = int(request.GET.get('start', 0))
    length = int(request.GET.get('length', 10))

    if length == -1:
        page_terminals = terminals
        records_total = terminals.count()
    else:
        page_number = (start // length) + 1
        page_size = length
        paginator = Paginator(terminals, page_size)
        try:
            page_terminals = paginator.page(page_number)
        except EmptyPage:
            page_terminals = []
        records_total = paginator.count

    serializer = DeviceRzaSerializer(page_terminals, many=True)
    data = []
    for order_data in serializer.data:
        formatted_data = {
            'id': order_data['id'],
            'rza_name': order_data['rza_name'],
            'rza_name_rod': order_data['rza_name_rod'],
            'rza_short_name': order_data['rza_short_name'],
            'rza_code': order_data['rza_code'],
            'device_category': order_data.get('device_category', []),
            'voltage_class': ', '.join(order_data.get('voltage_class', [])),
        }
        data.append(formatted_data)

    return JsonResponse({
        'data': data,
        'recordsTotal': records_total,
        'recordsFiltered': records_total if not search_value else len(serializer.data)
    })


@require_POST
@login_required
def add_relay_terminal(request):
    try:
        rza_name = request.POST.get('rza_name')
        rza_name_rod = request.POST.get('rza_name_rod')
        rza_short_name = request.POST.get('rza_short_name')
        rza_code = request.POST.get('rza_code')
        device_category_id = request.POST.get('device_category')
        voltage_class_ids = request.POST.getlist('voltage_classes')
        device_category = DeviceCategory.objects.get(id=device_category_id)
        device_type_ids = DeviceType.objects.filter(device_type__in=["Терминал", "Шкаф", "Панель"])
        device_class_id = DeviceClass.objects.get(device_class="Устройство на базе терминала РЗА")

        # Создаем объект DeviceRZA
        terminal = DeviceRZA.objects.create(
            rza_name=rza_name,
            rza_name_rod=rza_name_rod,
            rza_short_name=rza_short_name,
            rza_code=rza_code,
            device_category=device_category,
            device_class=device_class_id,
        )

        terminal.device_type.set(device_type_ids)

        # Связываем с VoltageClass
        voltage_classes = VoltageClass.objects.filter(id__in=voltage_class_ids)
        terminal.voltage_class.set(voltage_classes)

        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_relay_terminal(request, terminal_id):
    terminal = get_object_or_404(DeviceRZA, id=terminal_id)
    try:
        with transaction.atomic():
            # Проверка на использование в других объектах
            if TerminalInOrder.objects.filter(terminal=terminal).exists():
                return JsonResponse({'success': False, 'error': 'Данное устройство привязано к устройствам в заказе.'})
            terminal.delete()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_POST
@login_required
def delete_multiple_relay_terminals(request):
    try:
        data = json.loads(request.body)
        ids = data.get('ids', [])

        # Удаление заказчиков
        DeviceRZA.objects.filter(id__in=ids).delete()

        return JsonResponse({'success': True})
    except IntegrityError as e:
        error_message = str(e)
        if 'TerminalInOrder_terminal_id' in error_message:
            error_message = "Невозможно удалить выбранные устройства, так как они привязаны к заказам."
        return JsonResponse({'success': False, 'error': error_message}, status=400)
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def detail_relay_terminal(request, device_id):
    """Детальная страница устройства РЗА"""
    try:
        # Получаем основное устройство со связанными данными
        device = get_object_or_404(
            DeviceRZA.objects.select_related(
                'device_category',
                'device_class'
            ).prefetch_related(
                'voltage_class',
                'device_type'
            ),
            id=device_id
        )

        # Получаем только количество модификаций для отображения счетчика
        modifications_count = ModRZA.objects.filter(device_rza=device).count()

        # Получаем параметры для серии (только основные, связанные напрямую)
        device_parameters = DeviceRZAParameter.objects.filter(
            device_rza=device
        ).select_related('parameter').order_by('parameter__name')

        # Список параметров
        parameters_list = []
        for param_relation in device_parameters:
            param = param_relation.parameter
            parameters_list.append({
                'id': param.id,
                'name': param.name,
                'type': param.parameter_type,
                'comment': param.comment,
                'can_add_multiple': param.can_add_multiple
            })

        # Получаем компоненты для серии
        device_components = DeviceRZAComponent.objects.filter(
            device_rza=device
        ).select_related(
            'component',
            'component__component_type'
        ).order_by('component__component_name')

        # Группируем компоненты по типу
        components_by_type = {}
        for comp_relation in device_components:
            comp = comp_relation.component
            comp_type_name = comp.component_type.name
            if comp_type_name not in components_by_type:
                components_by_type[comp_type_name] = []
            components_by_type[comp_type_name].append({
                'component': comp,
                'is_active': comp.is_active,
                'additional_data': comp.additional_data
            })

        # Количество компонентов
        total_components = sum(len(components) for components in components_by_type.values())

        # Формируем серийный номер в формате "Бреслер-0107.{rza_code}"
        series_name = f"Бреслер-0107.{device.rza_code}"

        context = {
            'device': device,
            'series_name': series_name,
            'modifications_count': modifications_count,
            'parameters_list': parameters_list,
            'components_by_type': components_by_type,
            'total_components': total_components,
            'voltage_classes': device.voltage_class.all(),
        }

        return render(request, 'catalog/device_detail.html', context)

    except Exception as e:
        print(f"Ошибка в detail_relay_terminal: {str(e)}")
        return JsonResponse({'error': 'Internal server error'}, status=500)


@require_GET
@login_required
def get_device_modifications_paginated(request, device_id):
    """Получение модификаций устройства с пагинацией и поиском"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем параметры запроса
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 10))  # По умолчанию 10 на страницу
        search = request.GET.get('search', '').strip()

        # Базовый queryset модификаций
        modifications = ModRZA.objects.filter(device_rza=device)

        # Применяем поиск если есть
        if search:
            modifications = modifications.filter(
                Q(mod_name__icontains=search) |
                Q(mod_code__icontains=search) |
                Q(alter_mod_code__icontains=search) |
                Q(SEC_mod_code__icontains=search)
            )

        # Сортировка по коду модификации
        modifications = modifications.order_by('mod_code')

        # Пагинация
        paginator = Paginator(modifications, per_page)

        try:
            page_modifications = paginator.page(page)
        except EmptyPage:
            page_modifications = paginator.page(paginator.num_pages)

        # Сериализуем данные модификаций
        modifications_data = []
        for mod in page_modifications:
            modifications_data.append({
                'id': mod.id,
                'mod_code': mod.mod_code,
                'mod_name': mod.mod_name,
                'alter_mod_code': mod.alter_mod_code or '',
                'SEC_mod_code': mod.SEC_mod_code or '',
                'full_code': f"Бреслер-0107.{device.rza_code}.{mod.mod_code}",
                'device_rza_id': device.id
            })

        return JsonResponse({
            'success': True,
            'data': {
                'modifications': modifications_data,
                'pagination': {
                    'current_page': page_modifications.number,
                    'total_pages': paginator.num_pages,
                    'total_count': paginator.count,
                    'per_page': per_page,
                    'has_next': page_modifications.has_next(),
                    'has_previous': page_modifications.has_previous(),
                    'next_page_number': page_modifications.next_page_number() if page_modifications.has_next() else None,
                    'previous_page_number': page_modifications.previous_page_number() if page_modifications.has_previous() else None,
                },
                'search': search,
                'device': {
                    'id': device.id,
                    'rza_code': device.rza_code,
                    'series_name': f"Бреслер-0107.{device.rza_code}"
                }
            }
        })

    except ValueError:
        return JsonResponse({
            'success': False,
            'error': 'Неверные параметры пагинации'
        }, status=400)

    except Exception as e:
        print(f"Ошибка в get_device_modifications_paginated: {str(e)}")
        return JsonResponse({
            'success': False,
            'error': 'Внутренняя ошибка сервера'
        }, status=500)

@login_required
def get_modification_data(request, device_id, mod_id=None):
    """Получение параметров и компонентов для модификации или серии"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        if mod_id:
            # Получаем данные модификации
            modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

            # Параметры модификации
            mod_parameters = ModRZAParameter.objects.filter(
                mod_rza=modification
            ).select_related('parameter').order_by('parameter__name')

            parameters_list = []
            for param_relation in mod_parameters:
                param = param_relation.parameter
                parameters_list.append({
                    'id': param.id,
                    'name': param.name,
                    'type': param.parameter_type,
                    'comment': param.comment,
                    'can_add_multiple': param.can_add_multiple
                })

            # Компоненты модификации
            mod_components = ModRZAComponent.objects.filter(
                mod_rza=modification
            ).select_related(
                'component',
                'component__component_type'
            ).order_by('component__component_name')

            # Группируем компоненты по типу
            components_by_type = {}
            for comp_relation in mod_components:
                comp = comp_relation.component
                comp_type_name = comp.component_type.name
                if comp_type_name not in components_by_type:
                    components_by_type[comp_type_name] = []
                components_by_type[comp_type_name].append({
                    'id': comp.id,
                    'component': {
                        'id': comp.id,
                        'component_name': comp.component_name,
                    },
                    'is_active': comp.is_active,
                    'additional_data': comp.additional_data
                })

            return JsonResponse({
                'success': True,
                'data': {
                    'type': 'modification',
                    'name': modification.mod_name,
                    'code': modification.mod_code,
                    'full_code': f"Бреслер-0107.{device.rza_code}.{modification.mod_code}",
                    'parameters': parameters_list,
                    'components_by_type': components_by_type
                }
            })
        else:
            # Получаем данные серии (как в оригинальной функции)
            device_parameters = DeviceRZAParameter.objects.filter(
                device_rza=device
            ).select_related('parameter').order_by('parameter__name')

            parameters_list = []
            for param_relation in device_parameters:
                param = param_relation.parameter
                parameters_list.append({
                    'id': param.id,
                    'name': param.name,
                    'type': param.parameter_type,
                    'comment': param.comment,
                    'can_add_multiple': param.can_add_multiple
                })

            device_components = DeviceRZAComponent.objects.filter(
                device_rza=device
            ).select_related(
                'component',
                'component__component_type'
            ).order_by('component__component_name')

            components_by_type = {}
            for comp_relation in device_components:
                comp = comp_relation.component
                comp_type_name = comp.component_type.name
                if comp_type_name not in components_by_type:
                    components_by_type[comp_type_name] = []
                components_by_type[comp_type_name].append({
                    'id': comp.id,
                    'component': {
                        'id': comp.id,
                        'component_name': comp.component_name,
                    },
                    'is_active': comp.is_active,
                    'additional_data': comp.additional_data
                })

            return JsonResponse({
                'success': True,
                'data': {
                    'type': 'series',
                    'name': device.rza_name,
                    'code': device.rza_code,
                    'full_code': f"Бреслер-0107.{device.rza_code}",
                    'parameters': parameters_list,
                    'components_by_type': components_by_type
                }
            })

    except Exception as e:
        print(f"Ошибка в get_modification_data: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def add_modification_to_device(request, device_id):
    """Добавление новой модификации к устройству"""
    try:
        # Проверяем, что устройство существует
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем данные из POST запроса
        mod_name = request.POST.get('mod_name', '').strip()
        mod_code = request.POST.get('mod_code', '').strip()
        alter_mod_code = request.POST.get('alter_mod_code', '').strip()
        SEC_mod_code = request.POST.get('SEC_mod_code', '').strip()

        # Подготавливаем данные для сериализатора
        data = {
            'mod_name': mod_name,
            'mod_code': mod_code,
            'device_rza': device.id,
        }

        # Добавляем необязательные поля, если они заполнены
        if alter_mod_code:
            data['alter_mod_code'] = alter_mod_code
        if SEC_mod_code:
            data['SEC_mod_code'] = SEC_mod_code

        # Создаем и валидируем через сериализатор
        serializer = ModRZASerializer(data=data)

        if serializer.is_valid():
            # Сохраняем модификацию
            modification = serializer.save()

            # Возвращаем данные созданной модификации
            response_data = {
                'success': True,
                'message': 'Модификация успешно создана',
                'modification': {
                    'id': modification.id,
                    'mod_name': modification.mod_name,
                    'mod_code': modification.mod_code,
                    'alter_mod_code': modification.alter_mod_code,
                    'SEC_mod_code': modification.SEC_mod_code,
                    'full_code': f"Бреслер-0107.{device.rza_code}.{modification.mod_code}",
                    'device_rza_id': device.id
                }
            }

            return JsonResponse(response_data)
        else:
            # Возвращаем ошибки валидации
            return JsonResponse({
                'success': False,
                'message': 'Ошибка валидации данных',
                'errors': serializer.errors
            }, status=400)

    except Exception as e:
        import traceback
        print(f"Ошибка при создании модификации: {str(e)}")
        print(traceback.format_exc())

        return JsonResponse({
            'success': False,
            'message': f'Произошла ошибка при создании модификации: {str(e)}'
        }, status=500)


@login_required
def get_device_modifications(request, device_id):
    """Получение списка модификаций для устройства (для обновления списка после добавления)"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем все модификации для данного устройства
        modifications = ModRZA.objects.filter(
            device_rza=device
        ).order_by('mod_code')

        # Сериализуем данные
        serializer = ModRZASerializer(modifications, many=True)

        return JsonResponse({
            'success': True,
            'modifications': serializer.data,
            'count': modifications.count()
        })

    except Exception as e:
        print(f"Ошибка при получении модификаций: {str(e)}")
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)


@require_POST
@login_required
def edit_modification(request, device_id, mod_id):
    """Редактирование модификаций устройства в каталоге"""
    try:
        # Проверяем, что серия и модификация существует
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем данные из POST запроса
        mod_name = request.POST.get('mod_name', '').strip()
        mod_code = request.POST.get('mod_code', '').strip()
        alter_mod_code = request.POST.get('alter_mod_code', '').strip()
        SEC_mod_code = request.POST.get('SEC_mod_code', '').strip()

        # Подготавливаем данные для обновления
        data = {
            'mod_name': mod_name,
            'mod_code': mod_code,
            'device_rza': device.id,
            'alter_mod_code': alter_mod_code,
            'SEC_mod_code': SEC_mod_code
        }

        # Обновляем через сериализатор
        serializer = ModRZASerializer(modification, data=data)

        if serializer.is_valid():
            # Сохраняем изменения
            updated_modification = serializer.save()

            # Возвращаем данные обновленной модификации
            response_data = {
                'success': True,
                'message': 'Модификация успешно обновлена',
                'modification': {
                    'id': updated_modification.id,
                    'mod_name': updated_modification.mod_name,
                    'mod_code': updated_modification.mod_code,
                    'alter_mod_code': updated_modification.alter_mod_code,
                    'SEC_mod_code': updated_modification.SEC_mod_code,
                    'full_code': f"Бреслер-0107.{device.rza_code}.{updated_modification.mod_code}",
                    'device_rza_id': device.id
                }
            }

            return JsonResponse(response_data)
        else:
            # Возвращаем ошибки валидации
            return JsonResponse({
                'success': False,
                'message': 'Ошибка валидации данных',
                'errors': serializer.errors
            }, status=400)

    except Exception as e:
        print(f"Ошибка при редактировании модификации: {str(e)}")
        print(traceback.format_exc())

        return JsonResponse({
            'success': False,
            'message': f'Произошла ошибка при редактировании модификации: {str(e)}'
        }, status=500)


@require_POST
@login_required
def delete_modification(request, device_id, mod_id):
    """Удаление модификации устройства"""
    try:
        # Проверяем, что серия и модификация существует
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Проверяем, используется ли модификация в заказах
        if TerminalInOrder.objects.filter(terminal_mod=modification).exists():
            return JsonResponse({
                'success': False,
                'message': 'Нельзя удалить модификацию, которая используется в заказах'
            }, status=400)

        # Получаем информацию о модификации для логирования
        mod_code = modification.mod_code
        mod_name = modification.mod_name

        # Удаляем модификацию
        modification.delete()

        return JsonResponse({
            'success': True,
            'message': f'Модификация "{mod_code}" успешно удалена'
        })
    except Exception as e:
        print(f"Ошибка при удалении модификации: {str(e)}")
        print(traceback.format_exc())

        return JsonResponse({
            'success': False,
            'message': f'Произошла ошибка при удалении модификации: {str(e)}'
        }, status=500)


# =========================================================================
# УПРАВЛЕНИЕ ПАРАМЕТРАМИ СЕРИЙ УСТРОЙСТВ
# =========================================================================

@login_required
def get_available_parameters_for_series(request, device_id):
    """Получить доступные для добавления параметры к серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем все параметры, уже привязанные к этой серии
        assigned_param_ids = DeviceRZAParameter.objects.filter(
            device_rza=device
        ).values_list('parameter_id', flat=True)

        # Получаем все доступные параметры (исключая уже привязанные)
        available_parameters = Parameter.objects.filter(
            depth=1
        ).exclude(
            id__in=assigned_param_ids
        ).order_by('name')

        # Добавляем поиск если передан параметр
        search = request.GET.get('search', '').strip()
        if search:
            available_parameters = available_parameters.filter(
                Q(name__icontains=search) | Q(comment__icontains=search)
            )

        # Пагинация для больших списков
        paginator = Paginator(available_parameters, 20)
        page = request.GET.get('page', 1)
        try:
            parameters_page = paginator.page(page)
        except EmptyPage:
            parameters_page = paginator.page(paginator.num_pages)

        # Сериализуем данные
        parameters_data = []
        for param in parameters_page:
            parameters_data.append({
                'id': param.id,
                'name': param.name,
                'parameter_type': param.get_parameter_type_display(),
                'comment': param.comment or '',
                'can_add_multiple': param.can_add_multiple
            })

        return JsonResponse({
            'success': True,
            'parameters': parameters_data,
            'has_next': parameters_page.has_next(),
            'has_previous': parameters_page.has_previous(),
            'current_page': parameters_page.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count
        })

    except Exception as e:
        print(f"Ошибка получения доступных параметров для серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def add_parameter_to_series(request, device_id):
    """Добавить параметры к серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем список ID параметров из POST данных
        parameter_ids = request.POST.getlist('parameter_ids[]')
        if not parameter_ids:
            return JsonResponse({
                'success': False,
                'error': 'Не выбраны параметры для добавления'
            }, status=400)

        # Проверяем, что все параметры существуют и являются коренными
        parameters = Parameter.objects.filter(
            id__in=parameter_ids,
            depth=1
        )

        if parameters.count() != len(parameter_ids):
            return JsonResponse({
                'success': False,
                'error': 'Некоторые выбранные параметры недоступны'
            }, status=400)

        # Проверяем, какие параметры уже привязаны
        existing_assignments = DeviceRZAParameter.objects.filter(
            device_rza=device,
            parameter_id__in=parameter_ids
        ).values_list('parameter_id', flat=True)

        # Создаем новые связи только для непривязанных параметров
        new_assignments = []
        added_parameters = []

        for param in parameters:
            if param.id not in existing_assignments:
                assignment = DeviceRZAParameter(
                    device_rza=device,
                    parameter=param
                )
                new_assignments.append(assignment)

                added_parameters.append({
                    'id': param.id,
                    'name': param.name,
                    'parameter_type': param.get_parameter_type_display(),
                    'comment': param.comment or ''
                })

        # Массовое создание
        if new_assignments:
            DeviceRZAParameter.objects.bulk_create(new_assignments)

        return JsonResponse({
            'success': True,
            'message': f'Добавлено параметров: {len(new_assignments)}',
            'added_parameters': added_parameters,
            'total_added': len(new_assignments)
        })

    except Exception as e:
        print(f"Ошибка добавления параметров к серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def remove_parameter_from_series(request, device_id, param_id):
    """Удалить параметр из серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        parameter = get_object_or_404(Parameter, id=param_id)

        # Ищем связь между серией и параметром
        assignment = DeviceRZAParameter.objects.filter(
            device_rza=device,
            parameter=parameter
        ).first()

        if not assignment:
            return JsonResponse({
                'success': False,
                'error': 'Параметр не привязан к данной серии'
            }, status=404)

        # Проверяем, используется ли этот параметр в заказах в терминалах данной серии
        # if TerminalParameter.objects.filter(
        #     parameter_value__parameter=parameter,
        #     terminal__terminal=device
        # ).exists():
        #     return JsonResponse({
        #         'success': False,
        #         'error': 'Параметр используется в заказах и не может быть удален'
        #     }, status=400)

        # Удаляем связь
        parameter_name = parameter.name
        assignment.delete()

        return JsonResponse({
            'success': True,
            'message': f'Параметр "{parameter_name}" удален из серии'
        })

    except Exception as e:
        print(f"Ошибка удаления параметра из серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


# =========================================================================
# УПРАВЛЕНИЕ КОМПОНЕНТАМИ СЕРИЙ УСТРОЙСТВ
# =========================================================================

@login_required
def get_available_components_for_series(request, device_id):
    """Получить доступные для добавления компоненты к серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем все компоненты, уже привязанные к этой серии
        assigned_comp_ids = DeviceRZAComponent.objects.filter(
            device_rza=device
        ).values_list('component_id', flat=True)

        # Получаем все доступные компоненты (исключая уже привязанные)
        available_components = DeviceComponent.objects.filter(
            is_active=True
        ).exclude(
            id__in=assigned_comp_ids
        ).select_related('component_type').order_by('component_name')

        # Добавляем поиск, если передан параметр
        search = request.GET.get('search', '').strip()
        if search:
            available_components = available_components.filter(
                Q(component_name__icontains=search) |
                Q(component_type__name__icontains=search)
            )

        # Фильтр по типу компонента
        component_type_id = request.GET.get('component_type', '').strip()
        if component_type_id:
            try:
                component_type_id = int(component_type_id)
                available_components = available_components.filter(
                    component_type_id=component_type_id
                )
            except (ValueError, TypeError):
                # Если передан некорректный ID типа, игнорируем фильтр
                pass

        # Пагинация
        paginator = Paginator(available_components, 20)
        page = request.GET.get('page', 1)
        try:
            components_page = paginator.page(page)
        except EmptyPage:
            components_page = paginator.page(paginator.num_pages)

        # Группируем компоненты по типам для удобного отображения
        components_by_type = {}
        for comp in components_page:
            comp_type = comp.component_type.name
            if comp_type not in components_by_type:
                components_by_type[comp_type] = []

            components_by_type[comp_type].append({
                'id': comp.id,
                'component_name': comp.component_name,
                'component_type': comp_type,
                'component_type_id': comp.component_type.id,
                'is_active': comp.is_active,
                'produx_id': comp.produx_id
            })

        # Получаем список всех типов компонентов для фильтра
        component_types = ComponentType.objects.all().order_by('name')
        types_data = [{'id': ct.id, 'name': ct.name} for ct in component_types]

        return JsonResponse({
            'success': True,
            'components_by_type': components_by_type,
            'component_types': types_data,
            'has_next': components_page.has_next(),
            'has_previous': components_page.has_previous(),
            'current_page': components_page.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count
        })

    except Exception as e:
        print(f"Ошибка получения доступных компонентов для серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def add_component_to_series(request, device_id):
    """Добавить компоненты к серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем список ID компонентов из POST данных
        component_ids = request.POST.getlist('component_ids[]')
        if not component_ids:
            return JsonResponse({
                'success': False,
                'error': 'Не выбраны компоненты для добавления'
            }, status=400)

        # Проверяем, что все компоненты существуют и активны
        components = DeviceComponent.objects.filter(
            id__in=component_ids,
            is_active=True
        ).select_related('component_type')

        if components.count() != len(component_ids):
            return JsonResponse({
                'success': False,
                'error': 'Некоторые выбранные компоненты недоступны'
            }, status=400)

        # Проверяем, какие компоненты уже привязаны
        existing_assignments = DeviceRZAComponent.objects.filter(
            device_rza=device,
            component_id__in=component_ids
        ).values_list('component_id', flat=True)

        # Создаем новые связи только для непривязанных компонентов
        new_assignments = []
        added_components = []

        for comp in components:
            if comp.id not in existing_assignments:
                assignment = DeviceRZAComponent(
                    device_rza=device,
                    component=comp
                )
                new_assignments.append(assignment)

                added_components.append({
                    'id': comp.id,
                    'component_name': comp.component_name,
                    'component_type': comp.component_type.name,
                    'component_type_id': comp.component_type.id,
                    'is_active': comp.is_active
                })

        # Массовое создание
        if new_assignments:
            DeviceRZAComponent.objects.bulk_create(new_assignments)

        return JsonResponse({
            'success': True,
            'message': f'Добавлено компонентов: {len(new_assignments)}',
            'added_components': added_components,
            'total_added': len(new_assignments)
        })

    except Exception as e:
        print(f"Ошибка добавления компонентов к серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def remove_component_from_series(request, device_id, comp_id):
    """Удалить компонент из серии устройства"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        component = get_object_or_404(DeviceComponent, id=comp_id)

        # Ищем связь между серией и компонентом
        assignment = DeviceRZAComponent.objects.filter(
            device_rza=device,
            component=component
        ).first()

        if not assignment:
            return JsonResponse({
                'success': False,
                'error': 'Компонент не привязан к данной серии'
            }, status=404)

        # Удаляем связь
        component_name = component.component_name
        assignment.delete()

        return JsonResponse({
            'success': True,
            'message': f'Компонент "{component_name}" удален из серии'
        })

    except Exception as e:
        print(f"Ошибка удаления компонента из серии: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


# =========================================================================
# УПРАВЛЕНИЕ ПАРАМЕТРАМИ МОДИФИКАЦИИ УСТРОЙСТВА
# =========================================================================

@login_required
def get_available_parameters(request, device_id, mod_id):
    """Получить доступные для добавления параметров к модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем все параметры, уже привязанные к этой модификации
        assigned_param_ids = ModRZAParameter.objects.filter(
            mod_rza=modification
        ).values_list('parameter_id', flat=True)

        # Получаем все доступные параметры (исключая уже привязанные)
        available_parameters = Parameter.objects.filter(
            depth=1,
            device_rza_assignments__device_rza=device
        ).exclude(
            id__in=assigned_param_ids
        ).distinct().order_by('name')

        # Добавляем поиск если передан параметр
        search = request.GET.get('search', '').strip()
        if search:
            available_parameters = available_parameters.filter(
                Q(name__icontains=search) | Q(comment__icontains=search)
            )

        # Пагинация для больших списков
        paginator = Paginator(available_parameters, 20)
        page = request.GET.get('page', 1)
        try:
            parameters_page = paginator.page(page)
        except EmptyPage:
            parameters_page = paginator.page(paginator.num_pages)

        # Сериализуем данные
        parameters_data = []
        for param in parameters_page:
            parameters_data.append({
                'id': param.id,
                'name': param.name,
                'parameter_type': param.get_parameter_type_display(),
                'comment': param.comment or '',
                'can_add_multiple': param.can_add_multiple
            })

        return JsonResponse({
            'success': True,
            'parameters': parameters_data,
            'has_next': parameters_page.has_next(),
            'has_previous': parameters_page.has_previous(),
            'current_page': parameters_page.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count
        })

    except Exception as e:
        print(f"Ошибка получения доступных параметров: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def add_parameter_to_modification(request, device_id, mod_id):
    """Добавить параметры к модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем список ID параметров из POST данных
        parameter_ids = request.POST.getlist('parameter_ids[]')
        if not parameter_ids:
            return JsonResponse({
                'success': False,
                'error': 'Не выбраны параметры для добавления'
            }, status=400)

        # Проверяем, что все параметры существуют и являются листовыми
        parameters = Parameter.objects.filter(
            id__in=parameter_ids,
            depth=1
        )

        if parameters.count() != len(parameter_ids):
            return JsonResponse({
                'success': False,
                'error': 'Некоторые выбранные параметры недоступны'
            }, status=400)

        # Проверяем, какие параметры уже привязаны
        existing_assignments = ModRZAParameter.objects.filter(
            mod_rza=modification,
            parameter_id__in=parameter_ids
        ).values_list('parameter_id', flat=True)

        # Создаем новые связи только для непривязанных параметров
        new_assignments = []
        added_parameters = []

        for param in parameters:
            if param.id not in existing_assignments:
                assignment = ModRZAParameter(
                    mod_rza=modification,
                    parameter=param
                )
                new_assignments.append(assignment)

                added_parameters.append({
                    'id': param.id,
                    'name': param.name,
                    'parameter_type': param.get_parameter_type_display(),
                    'comment': param.comment or ''
                })

        # Массовое создание
        if new_assignments:
            ModRZAParameter.objects.bulk_create(new_assignments)

        return JsonResponse({
            'success': True,
            'message': f'Добавлено параметров: {len(new_assignments)}',
            'added_parameters': added_parameters,
            'total_added': len(new_assignments)
        })

    except Exception as e:
        print(f"Ошибка добавления параметров: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def remove_parameter_from_modification(request, device_id, mod_id, param_id):
    """Удалить параметр из модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)
        parameter = get_object_or_404(Parameter, id=param_id)

        # Ищем связь между модификацией и параметром
        assignment = ModRZAParameter.objects.filter(
            mod_rza=modification,
            parameter=parameter
        ).first()

        if not assignment:
            return JsonResponse({
                'success': False,
                'error': 'Параметр не привязан к данной модификации'
            }, status=404)

        # Проверяем, используется ли этот параметр в заказах в терминалах данной модификации
        if TerminalParameter.objects.filter(
            parameter_value__parameter=parameter,
            terminal__terminal_mod=modification
        ).exists():
            return JsonResponse({
                'success': False,
                'error': 'Параметр используется в заказах и не может быть удален'
            }, status=400)

        # Удаляем связь
        parameter_name = parameter.name
        assignment.delete()

        return JsonResponse({
            'success': True,
            'message': f'Параметр "{parameter_name}" удален из модификации'
        })

    except Exception as e:
        print(f"Ошибка удаления параметра: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


# =========================================================================
# УПРАВЛЕНИЕ КОМПОНЕНТАМИ МОДИФИКАЦИИ УСТРОЙСТВА
# =========================================================================

@login_required
def get_available_components(request, device_id, mod_id):
    """Получить доступные для добавления компоненты к модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем все компоненты, уже привязанные к этой модификации
        assigned_comp_ids = ModRZAComponent.objects.filter(
            mod_rza=modification
        ).values_list('component_id', flat=True)

        # Получаем все доступные компоненты (исключая уже привязанные)
        available_components = DeviceComponent.objects.filter(
            is_active=True,
            device_rza_components__device_rza=device
        ).exclude(
            id__in=assigned_comp_ids
        ).select_related('component_type').distinct().order_by('component_name')

        # Добавляем поиск, если передан параметр
        search = request.GET.get('search', '').strip()
        if search:
            available_components = available_components.filter(
                Q(component_name__icontains=search) |
                Q(component_type__name__icontains=search)
            )

        # Фильтр по типу компонента
        component_type_id = request.GET.get('component_type', '').strip()
        if component_type_id:
            try:
                component_type_id = int(component_type_id)
                available_components = available_components.filter(
                    component_type_id=component_type_id
                )
            except (ValueError, TypeError):
                # Если передан некорректный ID типа, игнорируем фильтр
                pass

        # Пагинация
        paginator = Paginator(available_components, 20)
        page = request.GET.get('page', 1)
        try:
            components_page = paginator.page(page)
        except EmptyPage:
            components_page = paginator.page(paginator.num_pages)

        # Группируем компоненты по типам для удобного отображения
        components_by_type = {}
        for comp in components_page:
            comp_type = comp.component_type.name
            if comp_type not in components_by_type:
                components_by_type[comp_type] = []

            components_by_type[comp_type].append({
                'id': comp.id,
                'component_name': comp.component_name,
                'component_type': comp_type,
                'component_type_id': comp.component_type.id,
                'is_active': comp.is_active,
                'produx_id': comp.produx_id
            })

        # Получаем список всех типов компонентов для фильтра
        component_types = ComponentType.objects.all().order_by('name')
        types_data = [{'id': ct.id, 'name': ct.name} for ct in component_types]

        return JsonResponse({
            'success': True,
            'components_by_type': components_by_type,
            'component_types': types_data,
            'has_next': components_page.has_next(),
            'has_previous': components_page.has_previous(),
            'current_page': components_page.number,
            'total_pages': paginator.num_pages,
            'total_count': paginator.count
        })

    except Exception as e:
        print(f"Ошибка получения доступных компонентов: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def add_component_to_modification(request, device_id, mod_id):
    """Добавить компоненты к модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем список ID компонентов из POST данных
        component_ids = request.POST.getlist('component_ids[]')
        if not component_ids:
            return JsonResponse({
                'success': False,
                'error': 'Не выбраны компоненты для добавления'
            }, status=400)

        # Проверяем, что все компоненты существуют и активны
        components = DeviceComponent.objects.filter(
            id__in=component_ids,
            is_active=True
        ).select_related('component_type')

        if components.count() != len(component_ids):
            return JsonResponse({
                'success': False,
                'error': 'Некоторые выбранные компоненты недоступны'
            }, status=400)

        # Проверяем, какие компоненты уже привязаны
        existing_assignments = ModRZAComponent.objects.filter(
            mod_rza=modification,
            component_id__in=component_ids
        ).values_list('component_id', flat=True)

        # Создаем новые связи только для непривязанных компонентов
        new_assignments = []
        added_components = []

        for comp in components:
            if comp.id not in existing_assignments:
                assignment = ModRZAComponent(
                    mod_rza=modification,
                    component=comp
                )
                new_assignments.append(assignment)

                added_components.append({
                    'id': comp.id,
                    'component_name': comp.component_name,
                    'component_type': comp.component_type.name,
                    'component_type_id': comp.component_type.id,
                    'is_active': comp.is_active
                })

        # Массовое создание
        if new_assignments:
            ModRZAComponent.objects.bulk_create(new_assignments)

        return JsonResponse({
            'success': True,
            'message': f'Добавлено компонентов: {len(new_assignments)}',
            'added_components': added_components,
            'total_added': len(new_assignments)
        })

    except Exception as e:
        print(f"Ошибка добавления компонентов: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def remove_component_from_modification(request, device_id, mod_id, comp_id):
    """Удалить компонент из модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)
        component = get_object_or_404(DeviceComponent, id=comp_id)

        # Ищем связь между модификацией и компонентом
        assignment = ModRZAComponent.objects.filter(
            mod_rza=modification,
            component=component
        ).first()

        if not assignment:
            return JsonResponse({
                'success': False,
                'error': 'Компонент не привязан к данной модификации'
            }, status=404)

        # Удаляем связь
        component_name = component.component_name
        assignment.delete()

        return JsonResponse({
            'success': True,
            'message': f'Компонент "{component_name}" удален из модификации'
        })

    except Exception as e:
        print(f"Ошибка удаления компонента: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)



# =========================================================================
# СИСТЕМА ФИЛЬТРАЦИИ МОДИФИКАЦИЙ (пока не реализовано на фронтенде)
# =========================================================================

@login_required
def get_filter_data(request, device_id):
    """Получить данные для фильтрации модификаций (параметры и компоненты)"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем все параметры, используемые в модификациях данного устройства
        used_parameter_ids = ModRZAParameter.objects.filter(
            mod_rza__device_rza=device
        ).values_list('parameter_id', flat=True).distinct()

        parameters = Parameter.objects.filter(
            id__in=used_parameter_ids
        ).order_by('name')

        # Поиск по параметрам, если указан
        params_search = request.GET.get('params_search', '').strip()
        if params_search:
            parameters = parameters.filter(
                Q(name__icontains=params_search) |
                Q(comment__icontains=params_search)
            )

        # Получаем все компоненты, используемые в модификациях данного устройства
        used_component_ids = ModRZAComponent.objects.filter(
            mod_rza__device_rza=device
        ).values_list('component_id', flat=True).distinct()

        components = DeviceComponent.objects.filter(
            id__in=used_component_ids,
            is_active=True
        ).select_related('component_type').order_by('component_name')

        # Поиск по компонентам, если указан
        components_search = request.GET.get('components_search', '').strip()
        if components_search:
            components = components.filter(
                Q(ccomponent_name__icontains=components_search) |
                Q(component_type__name__icontains=components_search)
            )

        # Группируем компоненты по типам
        components_by_type = {}
        for component in components:
            type_name = component.component_type.name
            if type_name not in components_by_type:
                components_by_type[type_name] = []

            components_by_type[type_name].append({
                'id': component.id,
                'component_name': component.component_name,
                'component_type_name': type_name,
                'is_active': component.is_active
            })

        # Получаем типы компонентов для дополнительной фильтрации
        component_types = ComponentType.objects.filter(
            components__in=components
        ).distinct().order_by('name')

        # Сериализуем данные
        parameters_serializer = ParameterFilterSerializer(parameters, many=True)
        component_types_serializer = ComponentTypeFilterSerializer(
            component_types,
            many=True,
            context={'device_id': device_id}
        )

        return JsonResponse({
            'success': True,
            'data': {
                'parameters': parameters_serializer.data,
                'components_by_type': components_by_type,
                'component_types': component_types_serializer.data,
                'parameters_count': parameters.count(),
                'components_count': components.count()
            }
        })

    except Exception as e:
        print(f"Ошибка получения данных для фильтрации: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@require_POST
@login_required
def apply_filters(request, device_id):
    """Применить фильтры и получить отфильтрованные модификации"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Парсим JSON данные
        data = json.loads(request.body.decode('utf-8'))
        serializer = ApplyFiltersSerializer(data=data)

        if not serializer.is_valid():
            return JsonResponse({
                'success': False,
                'errors': serializer.errors
            }, status=400)

        validated_data = serializer.validated_data
        parameter_ids = validated_data.get('parameter_ids', [])
        component_ids = validated_data.get('component_ids', [])
        search = validated_data.get('search', '').strip()

        # Начинаем с базового queryset модификаций данного устройства
        modifications = ModRZA.objects.filter(device_rza=device)

        # Применяем текстовый поиск
        if search:
            modifications = modifications.filter(
                Q(mod_name__icontains=search) |
                Q(mod_code__icontains=search) |
                Q(alter_mod_code__icontains=search) |
                Q(SEC_mod_code__icontains=search)
            )

        # Фильтрация по параметрам
        if parameter_ids:
            for param_id in parameter_ids:
                modifications = modifications.filter(
                    mod_parameters__parameter_id=param_id
                )

        # Фильтрация по компонентам
        if component_ids:
            for comp_id in component_ids:
                modifications = modifications.filter(
                    mod_components__component_id=comp_id
                )

        # Получаем уникальные модификации
        modifications = modifications.distinct().order_by('mod_code')

        # Сериализуем данные
        serializer = ModificationFilterSerializer(modifications, many=True)

        return JsonResponse({
            'success': True,
            'data': {
                'modifications': serializer.data,
                'total_count': modifications.count(),
                'applied_filters': {
                    'parameter_ids': parameter_ids,
                    'components_ids': component_ids,
                    'search': search
                }
            }
        })

    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Некорректный формат JSON'
        }, status=400)

    except Exception as e:
        print(f"Ошибка применения фильтров: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)


@login_required
def get_modifications_by_filters(request, device_id):
    """GET запрос для получения модификаций с параметрами фильтрации через URL"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)

        # Получаем параметры из URL
        parameter_ids = request.GET.getlist('parameter_ids')
        component_ids = request.GET.getlist('component_ids')
        search = request.GET.get('search', '').strip()

        # Преобразуем строки в числа
        try:
            parameter_ids = [int(pid) for pid in parameter_ids if pid]
            component_ids = [int(cid) for cid in component_ids if cid]
        except ValueError:
            return JsonResponse({
                'success': False,
                'error': 'Некорректные ID параметров или компонентов'
            }, status=400)

        # Применяем логику фильтрации
        modifications = ModRZA.objects.filter(device_rza=device)

        if search:
            modifications = modifications.filter(
                Q(mod_name__icontains=search) |
                Q(mod_code__icontains=search) |
                Q(alter_mod_code__icontains=search) |
                Q(SEC_mod_code__icontains=search)
            )

        if parameter_ids:
            for param_id in parameter_ids:
                modifications = modifications.filter(
                    mod_parameters__parameter_id=param_id
                )

        if component_ids:
            for comp_id in component_ids:
                modifications = modifications.filter(
                    mod_components__component_id=comp_id
                )

        modifications = modifications.distinct().order_by('mod_code')

        # Сериализуем результат
        serializer = ModificationFilterSerializer(modifications, many=True)

        return JsonResponse({
            'success': True,
            'data': {
                'modifications': serializer.data,
                'total_count': modifications.count(),
                'applied_filters': {
                    'parameter_ids': parameter_ids,
                    'component_ids': component_ids,
                    'search': search
                }
            }
        })

    except Exception as e:
        print(f"Ошибка получения мдификаций по фильтрам: {str(e)}")
        return JsonResponse({'success': False, 'error': str(e)}, status=500)



@login_required
def get_relay_terminal(request, terminal_id):
    terminal = get_object_or_404(DeviceRZA, id=terminal_id)
    return JsonResponse({
        'id': terminal.id,
        'rza_name': terminal.rza_name,
        'rza_name_rod': terminal.rza_name_rod,
        'rza_short_name': terminal.rza_short_name,
        'rza_code': terminal.rza_code,
        'device_category': terminal.device_category.id if terminal.device_category else None,
        'voltage_class': list(terminal.voltage_class.values_list('id', flat=True)),
    })


@require_POST
@login_required
def edit_relay_terminal(request):
    terminal_id = request.POST.get('id')
    terminal = get_object_or_404(DeviceRZA, id=terminal_id)
    try:
        terminal.rza_name = request.POST.get('rza_name')
        terminal.rza_name_rod = request.POST.get('rza_name_rod')
        terminal.rza_short_name = request.POST.get('rza_short_name')
        terminal.rza_code = request.POST.get('rza_code')
        device_category_id = request.POST.get('device_category')
        terminal.device_category = DeviceCategory.objects.get(id=device_category_id)

        voltage_class_ids = request.POST.getlist('voltage_classes')

        # Связываем с VoltageClass
        voltage_classes = VoltageClass.objects.filter(id__in=voltage_class_ids)
        terminal.voltage_class.set(voltage_classes)

        terminal.save()
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e)})


@require_GET
@login_required
def get_terminal_appearance_data(request, device_id, mod_id):
    """API endpoint для получения данных внешнего вида терминала"""
    try:
        # Получаем модификацию
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza_id=device_id)

        # Получаем компоненты модификации
        mod_components = modification.mod_components.select_related(
            'component',
            'component__component_type'
        ).filter(component__is_active=True)

        # Определяем габарит терминала
        terminal_size, error = get_terminal_size_from_components(mod_components)

        if error:
            return JsonResponse({
                'success': False,
                'error': error
            })

        # Получаем данные о габарите
        terminal_data = TERMINAL_SIZES.get(terminal_size)
        if not terminal_data:
            return JsonResponse({
                'success': False,
                'error': 'Неподдерживаемый габарит терминала'
            })

        # Получаем параметры размещения для данного габарита
        layout_params = TERMINAL_LAYOUT_PARAMS.get(terminal_size, {})

        # Получаем контур терминала
        outline = ComponentVisual.get_terminal_outline(terminal_size)
        outline_data = None
        if outline:
            outline_data = {
                'image_url': outline.image_file.url,
                'width': outline.image_width,
                'height': outline.image_height
            }

        # Получаем или создаем layout
        layout, created = TerminalLayout.objects.get_or_create(
            mod_rza=modification,
            defaults={
                'user': request.user,
                'is_auto_generated': True,
                'layout_data': {}
            }
        )

        # Если layout пустой или нужно сгенерировать автоматически
        if not layout.layout_data.get('slots') or created:
            # Генерируем автоматическую расстановку
            components_data = []
            for mc in mod_components:
                comp = mc.component
                components_data.append({
                    'id': comp.id,
                    'name': comp.component_name,
                    'slots_width': comp.slots_width,
                    'priority_order': comp.priority_order,
                    'fixed_slot': comp.fixed_slot,
                    'is_required': comp.is_required
                })

            layout.layout_data = generate_automatic_layout(components_data, terminal_size)
            layout.save()

        # Формируем данные о компонентах с визуализацией
        components_list = []
        for mc in mod_components:
            comp = mc.component

            # Получаем визуальные данные
            visual = comp.visuals.filter(
                visual_type='rear',
                is_primary=True
            ).first()

            visual_data = None
            if visual:
                visual_data = {
                    'image_url': visual.image_file.url,
                    'width': visual.image_width,
                    'height': visual.image_height
                }

            components_list.append({
                'id': comp.id,
                'name': comp.component_name,
                'type': comp.component_type.name,
                'slots_width': comp.slots_width,
                'is_required': comp.is_required,
                'visual': visual_data
            })

        # Формируем ответ
        response_data = {
            'success': True,
            'data': {
                'terminal_info': {
                    'size': terminal_size,
                    'name': terminal_data['name'],
                    'slots': terminal_data['slots'],
                    'width_mm': terminal_data.get('width_mm', 0),
                    'height_mm': terminal_data.get('height_mm', 0),
                    # Добавляем параметры размещения
                    'layout_params': {
                        'offset_x': layout_params.get('offset_x', 620),
                        'offset_y': layout_params.get('offset_y', 54),
                        'spacing': layout_params.get('spacing', 8),
                    }
                },
                'outline': outline_data,
                'components': components_list,
                'layout': layout.layout_data,
                'is_auto_generated': layout.is_auto_generated
            }
        }

        return JsonResponse(response_data)

    except ModRZA.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Модификация не найдена'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': f'Ошибка сервера: {str(e)}'
        })


@require_POST
@login_required
def save_terminal_layout(request, device_id, mod_id):
    """Сохранение пользовательской расстановки компонентов"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем данные из POST
        import json
        layout_data = json.loads(request.body)

        # Валидируем данные расстановки
        if not isinstance(layout_data, dict) or 'slots' not in layout_data:
            return JsonResponse({
                'success': False,
                'error': 'Неверный формат данных расстановки'
            }, status=400)

        # Обновляем или создаём расстановку
        layout, created = TerminalLayout.objects.update_or_create(
            mod_rza=modification,
            defaults={
                'layout_data': layout_data,
                'is_auto_generated': False,  # Пользователь изменил расстановку вручную
                'user': request.user
            }
        )

        return JsonResponse({
            'success': True,
            'message': 'Расстановка компонентов сохранена'
        })

    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Ошибка парсинга JSON данных'
        }, status=400)
    except Exception as e:
        print(f"Ошибка сохранения расстановки: {str(e)}")
        return JsonResponse({
            'success': False,
            'error': 'Внутренняя ошибка сервера'
        }, status=500)


@require_GET
@login_required
def reset_terminal_layout(request, device_id, mod_id):
    """Сброс расстановки к автоматической"""
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем компоненты для автоматической расстановки
        validation = validate_terminal_layout(modification)
        if not validation['success']:
            return JsonResponse({
                'success': False,
                'error': validation['error']
            })

        # Генерируем автоматическую расстановку
        from ..services import generate_automatic_layout
        mod_components = modification.mod_components.all().select_related('component')
        components_data = [
            {
                'id': comp.component.id,
                'name': comp.component.component_name,
                'slots_width': comp.component.slots_width,
                'priority_order': comp.component.priority_order,
                'fixed_slot': comp.component.fixed_slot,
                'is_required': comp.component.is_required
            }
            for comp in mod_components
            if comp.component.component_name not in ['DB28 (Блок шины)', 'DB42 (Блок шины)',
                                                     'DB63 (Блок шины)', 'DB84 (Блок шины)']
        ]

        new_layout = generate_automatic_layout(components_data, validation['terminal_size'])

        # Обновляем расстановку
        layout, created = TerminalLayout.objects.update_or_create(
            mod_rza=modification,
            defaults={
                'layout_data': new_layout,
                'is_auto_generated': True,
                'user': request.user
            }
        )

        return JsonResponse({
            'success': True,
            'layout': new_layout,
            'message': 'Расстановка сброшена к автоматической'
        })

    except Exception as e:
        print(f"Ошибка сброса расстановки: {str(e)}")
        return JsonResponse({
            'success': False,
            'error': 'Внутренняя ошибка сервера'
        }, status=500)
