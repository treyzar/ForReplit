from ast import Param

from OpenSSL.rand import status
from django.db import transaction, IntegrityError
from django.db.models import Subquery, Max, Q
from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.http import require_POST, require_GET
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator, EmptyPage
from win32comext.adsi.demos.search import search

from .serializers import *
from main.models import NkuInOrder, PowerDeviceInOrder
from .forms import *
from main.models import TerminalInOrder
import traceback
import json
import uuid


def get_values_for_parameter(parameter, mod_rza=None):
    """Получаем допустимые значения параметра."""
    global_values = parameter.values.all()
    return [{'value': gv.value, 'is_custom_value': gv.is_custom_value} for gv in global_values]


def build_tree_with_values(parameters_qs, mod_rza):
    """
    Строим дерево параметров с учётом вложенности.
    Для каждого параметра возвращаем его id, имя, уровень, допустимые значения.
    """
    annotated_parameters = []
    for p in parameters_qs.order_by('path'):
        annotated_parameters.append((p, {'level': p.get_depth(), 'path': p.path}))

    def recursive_build(nodes, parent_path=None, parent_level=None):
        tree = []
        if parent_level is None:
            min_level = min(info['level'] for _, info in nodes) if nodes else 0
            current_level = min_level
        else:
            current_level = parent_level + 1

        for parameter, info in nodes:
            if parent_path is None:
                if info['level'] == current_level:
                    values = get_values_for_parameter(parameter, mod_rza) if parameter.parameter_type != 'composite' else []
                    children = [n for n in nodes if n[1]['level'] > current_level and n[1]['path'].startswith(info['path'])]
                    node = {
                        'id': parameter.id,
                        'name': parameter.name,
                        'level': info['level'],
                        'parameter_type': parameter.parameter_type,
                        'can_add_multiple': parameter.can_add_multiple,
                        'values': values,
                        'children': recursive_build(children, info['path'], info['level']) if children else []
                    }
                    tree.append(node)
            else:
                if (info['level'] == current_level and
                        info['path'].startswith(parent_path) and
                        info['path'] != parent_path):
                    values = get_values_for_parameter(parameter, mod_rza) if parameter.parameter_type != 'composite' else []
                    children = [n for n in nodes if n[1]['level'] > current_level and n[1]['path'].startswith(info['path'])]
                    node = {
                        'id': parameter.id,
                        'name': parameter.name,
                        'level': info['level'],
                        'parameter_type': parameter.parameter_type,
                        'can_add_multiple': parameter.can_add_multiple,
                        'values': values,
                        'children': recursive_build(children, info['path'], info['level']) if children else []
                    }
                    tree.append(node)
        return tree

    return recursive_build(annotated_parameters)


def enrich_parameters_with_composite_fields(parameters):
    """Добавляет информацию о полях составного параметра к дереву параметров."""
    for param in parameters:
        if param['parameter_type'] == 'composite':
            # Получаем все поля для этого составного параметра
            fields = CompositeParameterField.objects.filter(
                composite_parameter_id=param['id']
            ).order_by('order')

            # Формируем информацию о полях
            param['composite_fields'] = []
            for field in fields:
                field_info = {
                    'id': field.id,
                    'name': field.name,
                    'field_type': field.field_type,
                    'order': field.order,
                    'values': []
                }

                # Если у поля есть связанный параметр для выбора значений
                if field.field_type == 'select' and field.select_parameter:
                    values = ParameterValue.objects.filter(parameter=field.select_parameter)
                    field_info['values'] = [{'value': v.value, 'is_custom_value': v.is_custom_value} for v in values]

                    # Добавим тип выбора (radio или checkbox)
                    # Предположим, что если параметр имеет поле с флагом can_add_multiple=True,
                    # то это чекбоксы, иначе радиокнопки
                    field_info['selection_type'] = 'checkbox' if field.select_parameter.can_add_multiple else 'radio'

                param['composite_fields'].append(field_info)

        # Рекурсивно проходим по дочерним параметрам
        if param.get('children'):
            enrich_parameters_with_composite_fields(param['children'])


@login_required
def get_terminal_data(request, terminal_id):
    """
    Загружаем данные терминала, включая дерево параметров.
    Для TerminalParameter возвращаем данные так, чтобы фронтенд понимал,
    что для custom-параметров может быть выбран пользовательский ввод.
    """
    try:
        terminal = get_object_or_404(TerminalInOrder, id=terminal_id)
        mod_00_created = False

        if not terminal.terminal_mod:
            mod_00, created = ModRZA.objects.get_or_create(
                device_rza=terminal.terminal,
                mod_code="00",
                defaults={"mod_name": f"Базовая модификация {terminal.terminal}"}
            )
            terminal.terminal_mod = mod_00
            terminal.save()
            if created:
                mod_00_created = True

        mod_rza = terminal.terminal_mod

        # Получаем параметры, связанные с модификацией
        mod_param_ids = ModRZAParameter.objects.filter(mod_rza=mod_rza).values_list('parameter_id', flat=True)
        base_params = Parameter.objects.filter(id__in=mod_param_ids)
        all_ids = set(base_params.values_list('id', flat=True))
        for p in base_params:
            descendants = p.get_descendants()
            if descendants.exists():
                all_ids.update(descendants.values_list('id', flat=True))
        all_params = Parameter.objects.filter(id__in=all_ids)

        parameters = build_tree_with_values(all_params, mod_rza=mod_rza)

        # Собираем уже выбранные значения
        terminal_parameters = TerminalParameter.objects.filter(terminal=terminal).select_related('parameter_value__parameter')
        terminal_param_values = {}
        composite_param_values = {}

        # Получаем данные для обычных параметров
        for tp in terminal_parameters:
            param = tp.parameter_value.parameter

            # Для составных параметров собираем дополнительную информацию
            if param.parameter_type == 'composite':
                group_id = str(tp.group_id) if tp.group_id else None
                if group_id:
                    if param.id not in composite_param_values:
                        composite_param_values[param.id] = {}

                    # Получаем все значения полей для этой группы
                    composite_values = CompositeFieldValue.objects.filter(
                        terminal_parameter=tp
                    ).select_related('field')

                    field_values = {}
                    for cv in composite_values:
                        field_values[cv.field.id] = cv.value

                    # Сохраняем группу значений с ее group_id
                    composite_param_values[param.id][group_id] = {
                        'field_values': field_values,
                        'terminal_parameter_id': tp.id
                    }
            else:
                # Определяем, является ли значение пользовательским (custom)
                is_custom = tp.parameter_value.is_custom_value

                # Для custom-параметра определяем, является ли выбранное значение
                # одним из предустановленных или действительно пользовательским
                if param.parameter_type == 'custom':
                    value = tp.custom_value if is_custom else tp.parameter_value.value
                    terminal_param_values[str(param.id)] = {
                        'value': value,
                        'is_custom': is_custom,
                        'value_id': tp.parameter_value.id
                    }
                else:
                    terminal_param_values[str(param.id)] = {
                        'value': tp.parameter_value.value,
                        'is_custom': False,
                        'value_id': tp.parameter_value.id
                    }

        # Обогащаем дерево параметров информацией о composite полях
        enrich_parameters_with_composite_fields(parameters)

        # Функция для добавления информации об активной вкладке
        def add_active_tab_info(parameters, terminal_param_values):
            for param in parameters:
                if param.get('children') and len(param['children']) > 0:
                    active_tab = 'base'  # По умолчанию "Базовое"

                    # Проверяем, есть ли у родительского параметра сохраненное значение
                    if str(param['id']) in terminal_param_values:
                        param_value = terminal_param_values[str(param['id'])]
                        if not param_value.get('is_custom'):
                            for child in param['children']:
                                if child['name'] == param_value['value']:
                                    active_tab = f"child-{child['id']}"
                                    break

                    # Если активная вкладка всё ещё 'base', проверяем всё дерево параметров
                    if active_tab == 'base':
                        # Функция для рекурсивной проверки дерева параметров
                        def check_tree_for_values(node):
                            # Проверяем, есть ли значение для текущего узла
                            node_id_str = str(node['id'])
                            if node_id_str in terminal_param_values:
                                return True

                            # Рекурсивно проверяем всех детей
                            if node.get('children'):
                                for child in node['children']:
                                    if check_tree_for_values(child):
                                        return True

                            return False

                        # Проходим по всем дочерним параметрам верхнего уровня
                        for child in param['children']:
                            # Проверяем, есть ли значения в этой ветке дерева
                            if check_tree_for_values(child):
                                active_tab = f"child-{child['id']}"
                                print(f"Найдено значение в дереве для параметра {child['name']} (ID: {child['id']})")
                                break

                    param['active_tab'] = active_tab
                    print(f"Параметр: {param['name']} (ID: {param['id']}) - Итоговая active_tab: {active_tab}")

                # Рекурсивно обрабатываем дочерние параметры
                if param.get('children'):
                    add_active_tab_info(param['children'], terminal_param_values)

        # Вызываем функцию перед формированием ответа
        add_active_tab_info(parameters, terminal_param_values)

        data = {
            'id': terminal.id,
            'rza_code': (terminal.terminal.rza_code if terminal.terminal else None),
            'terminal_device_id': terminal.terminal.id if terminal.terminal else None,
            'terminal_number': terminal.terminal_number,
            'parameters': parameters,
            'terminal_param_values': terminal_param_values,
            'composite_param_values': composite_param_values,
            'mod_00_created': mod_00_created
        }
        return JsonResponse({'data': data})

    except Exception as e:
        print(f"Ошибка в функции get_terminal_data: {str(e)}")
        return JsonResponse({'error': 'Internal server error'}, status=500)


@require_POST
@login_required
def save_terminal_data(request, terminal_id):
    """Сохранить данные терминала (форма редактирования)"""
    try:
        data = json.loads(request.body.decode('utf-8'))
        terminal = get_object_or_404(TerminalInOrder, pk=terminal_id)

        # Обработка номера терминала
        new_terminal_number = data.get('terminal_number')
        if new_terminal_number:
            if str(terminal.terminal_number) != str(new_terminal_number):
                terminal.terminal_number = new_terminal_number
                terminal.full_clean()
                terminal.save()

        parameter_data = data.get('parameters', {})
        composite_data = data.get('composite_parameters', {})
        print(f"Получены параметры: {parameter_data}")
        print(f"Получены составные параметры: {composite_data}")

        # Обработка обычных параметров (select, custom)
        for param_id_str, param_value in parameter_data.items():
            try:
                param_id = int(param_id_str)
                parameter = Parameter.objects.get(pk=param_id)

                # Находим корневой параметр
                ancestors = list(parameter.get_ancestors())
                root_param = parameter if not ancestors else ancestors[0]
                root_param_id = root_param.id

                print(f"Обрабатываем параметр {param_id} с корневым параметром {root_param_id}")

                # Получаем все дочерние параметры для корневого
                descendant_ids = [d.id for d in root_param.get_descendants()]
                descendant_ids.append(root_param_id)  # Добавляем сам корневой параметр

                print(f"Все потомки корневого параметра {root_param_id}: {descendant_ids}")

                # Удаляем все существующие значения для этого дерева параметров
                existing_params = TerminalParameter.objects.filter(
                    terminal=terminal,
                    parameter_value__parameter_id__in=descendant_ids
                )

                if existing_params.exists():
                    existing_ids = [p.parameter_value.parameter_id for p in existing_params]
                    print(f"Удаляем существующие значения для потомков {root_param_id}: {existing_ids}")
                    existing_params.delete()

                # Сохраняем новое значение параметра
                if parameter.parameter_type == 'custom':
                    selected_value = param_value.get('selected_value')
                    custom_value = param_value.get('custom_value')
                    value_id = param_value.get('value_id')  # Получаем ID значения, если передано

                    # Пропускаем параметры с пустыми custom_value
                    if not selected_value and (not custom_value or custom_value.strip() == ''):
                        print(f"Пропускаем параметр {param_id} с пустым пользовательским значением")
                        continue

                    # Определяем, выбрано ли стандартное значение или кастомное
                    if selected_value:
                        # Выбрано стандартное значение
                        # Если передан ID значения, используем его
                        if value_id:
                            try:
                                parameter_value = ParameterValue.objects.get(id=value_id)
                            except ParameterValue.DoesNotExist:
                                parameter_value = ParameterValue.objects.get(parameter=parameter, value=selected_value)
                        else:
                            parameter_value = ParameterValue.objects.get(parameter=parameter, value=selected_value)

                        TerminalParameter.objects.create(
                            terminal=terminal,
                            parameter_value=parameter_value,
                            custom_value=None
                        )
                    else:
                        # Выбрано кастомное значение
                        # Сначала ищем параметр с флагом is_custom_value=True
                        if value_id:
                            try:
                                parameter_value = ParameterValue.objects.get(id=value_id)
                            except ParameterValue.DoesNotExist:
                                parameter_value = ParameterValue.objects.filter(
                                    parameter=parameter,
                                    is_custom_value=True
                                ).first()
                                if not parameter_value:
                                    parameter_value = ParameterValue.objects.create(
                                        parameter=parameter,
                                        value='',
                                        is_custom_value=True
                                    )
                        else:
                            parameter_value = ParameterValue.objects.filter(
                                parameter=parameter,
                                is_custom_value=True
                            ).first()
                            if not parameter_value:
                                parameter_value = ParameterValue.objects.create(
                                    parameter=parameter,
                                    value='',
                                    is_custom_value=True
                                )

                        TerminalParameter.objects.create(
                            terminal=terminal,
                            parameter_value=parameter_value,
                            custom_value=custom_value
                        )
                else:
                    # Для параметров типа select
                    selected_value = param_value.get('selected_value')
                    value_id = param_value.get('value_id')  # Получаем ID значения, если передано

                    if selected_value:  # Проверяем, что выбрано значение
                        # Если передан ID значения, используем его
                        if value_id:
                            try:
                                parameter_value = ParameterValue.objects.get(id=value_id)
                            except ParameterValue.DoesNotExist:
                                parameter_value, created = ParameterValue.objects.get_or_create(
                                    parameter=parameter,
                                    value=selected_value
                                )
                        else:
                            parameter_value, created = ParameterValue.objects.get_or_create(
                                parameter=parameter,
                                value=selected_value
                            )

                        TerminalParameter.objects.create(
                            terminal=terminal,
                            parameter_value=parameter_value,
                            custom_value=None
                        )

            except Exception as e:
                print(f"Ошибка при обработке параметра {param_id_str}: {str(e)}")

        # Обработка составных параметров
        for param_id_str, groups in composite_data.items():
            try:
                param_id = int(param_id_str)
                parameter = Parameter.objects.get(pk=param_id)

                # Проверяем, что это действительно составной параметр
                if parameter.parameter_type != 'composite':
                    print(f"Параметр {param_id} не является составным, пропускаем")
                    continue

                # Получаем список всех полей для составного параметра
                composite_fields = CompositeParameterField.objects.filter(composite_parameter=parameter)

                # Для каждой группы значений
                for group_id_str, group_data in groups.items():
                    # Проверяем, помечена ли группа как удаленная
                    if group_data.get('is_deleted'):
                        # Если группа помечена как удаленная, удаляем соответствующие записи
                        terminal_parameter_id = group_data.get('terminal_parameter_id')
                        if terminal_parameter_id:
                            try:
                                # Находим запись TerminalParameter
                                term_param = TerminalParameter.objects.get(id=terminal_parameter_id, terminal=terminal)
                                # Удаляем все связанные значения составных полей
                                CompositeFieldValue.objects.filter(terminal_parameter=term_param).delete()
                                # Удаляем саму запись TerminalParameter
                                term_param.delete()
                                print(f"Удалена группа {group_id_str} для составного параметра {param_id}")
                            except TerminalParameter.DoesNotExist:
                                print(f"Не найдена запись TerminalParameter с ID {terminal_parameter_id}")
                        continue

                    field_values = group_data.get('field_values', {})
                    terminal_parameter_id = group_data.get('terminal_parameter_id')
                    is_new = group_data.get('is_new', False) or group_id_str == 'new' or group_id_str.startswith('new_')

                    # Если это новая группа
                    if is_new:
                        # Создаем запись ParameterValue для составного параметра
                        param_value, created = ParameterValue.objects.get_or_create(
                            parameter=parameter,
                            value='composite_value'  # Значение для составных параметров не важно
                        )

                        # Создаем запись TerminalParameter с новым UUID
                        new_group_id = uuid.uuid4()
                        terminal_param = TerminalParameter.objects.create(
                            terminal=terminal,
                            parameter_value=param_value,
                            group_id=new_group_id
                        )

                        # Сохраняем значения полей
                        for field_id_str, value in field_values.items():
                            try:
                                field_id = int(field_id_str)
                                field = composite_fields.get(id=field_id)

                                # Если значение не пустое, создаем запись
                                if value:
                                    CompositeFieldValue.objects.create(
                                        terminal_parameter=terminal_param,
                                        field=field,
                                        value=value
                                    )
                            except (CompositeParameterField.DoesNotExist, ValueError) as e:
                                print(f"Ошибка при обработке поля {field_id_str}: {str(e)}")

                    else:
                        # Обрабатываем существующую группу
                        try:
                            if terminal_parameter_id:
                                # Находим запись TerminalParameter по ID
                                terminal_param = TerminalParameter.objects.get(
                                    id=terminal_parameter_id,
                                    terminal=terminal
                                )
                            else:
                                # Находим запись TerminalParameter по group_id
                                terminal_param = TerminalParameter.objects.get(
                                    terminal=terminal,
                                    parameter_value__parameter=parameter,
                                    group_id=group_id_str
                                )

                            # Удаляем все существующие значения полей для этой группы
                            CompositeFieldValue.objects.filter(terminal_parameter=terminal_param).delete()

                            # Сохраняем новые значения полей
                            for field_id_str, value in field_values.items():
                                try:
                                    field_id = int(field_id_str)
                                    field = composite_fields.get(id=field_id)

                                    # Если значение не пустое, создаем запись
                                    if value:
                                        CompositeFieldValue.objects.create(
                                            terminal_parameter=terminal_param,
                                            field=field,
                                            value=value
                                        )
                                except (CompositeParameterField.DoesNotExist, ValueError) as e:
                                    print(f"Ошибка при обработке поля {field_id_str}: {str(e)}")

                        except TerminalParameter.DoesNotExist:
                            print(f"Не найдена запись TerminalParameter для группы {group_id_str}")

            except Exception as e:
                print(f"Ошибка при обработке составного параметра {param_id_str}: {str(e)}")

        return JsonResponse({'status': 'success', 'message': 'Данные успешно сохранены'})

    except ValidationError as e:
        print(f"Ошибка валидации: {str(e)}")
        return JsonResponse({'status': 'error', 'message': e.message_dict}, status=400)
    except Exception as e:
        print(f"Общая ошибка: {str(e)}")
        return JsonResponse({'status': 'error', 'message': str(e)}, status=400)


@login_required
def check_terminal_number_uniqueness(request):
    """Проверка номера терминала на уникальность"""
    terminal_number = request.GET.get('terminal_number')
    current_terminal_id = request.GET.get('current_terminal_id')
    terminal_device_id = request.GET.get('terminal_device_id')

    try:
        # Проверка уникальности
        exists = TerminalInOrder.objects.filter(
            terminal_id=terminal_device_id,
            terminal_number=terminal_number
        ).exclude(pk=current_terminal_id).exists()

        return JsonResponse({'exists': exists})

    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)


@require_POST
@login_required
def save_terminal_numbers(request):
    """
    Обработчик сохранения номеров терминалов при массовом назначении
    """
    try:
        # Парсим переданные данные из JSON
        terminals_data = json.loads(request.POST.get('terminals', '[]'))

        if not terminals_data:
            return JsonResponse({'status': 'error', 'message': 'Нет данных для сохранения'}, status=400)

        # Предварительная проверка на валидность ID и номеров
        for terminal_data in terminals_data:
            if 'id' not in terminal_data or terminal_data['id'] is None:
                return JsonResponse({
                    'status': 'error',
                    'message': 'Отсутствует идентификатор терминала'
                }, status=400)

            if 'terminal_number' not in terminal_data or terminal_data['terminal_number'] is None:
                return JsonResponse({
                    'status': 'error',
                    'message': 'Отсутствует номер терминала'
                }, status=400)

        # Проверка уникальности в базе перед сохранением
        conflicts = []

        for terminal_data in terminals_data:
            terminal_id = terminal_data['id']
            terminal_number = terminal_data['terminal_number']

            try:
                terminal = get_object_or_404(TerminalInOrder, id=terminal_id)

                # Проверяем, существует ли уже такой номер для этого устройства
                if terminal.terminal:
                    existing = TerminalInOrder.objects.filter(
                        terminal=terminal.terminal,
                        terminal_number=terminal_number
                    ).exclude(id=terminal_id).first()

                    if existing:
                        conflicts.append({
                            'id': terminal_id,
                            'error': f"Номер {terminal_number} уже существует."
                        })
            except TerminalInOrder.DoesNotExist:
                conflicts.append({
                    'id': terminal_id,
                    'error': f"Терминал с ID {terminal_id} не найден"
                })

        # Если обнаружены конфликты, возвращаем их без сохранения
        if conflicts:
            return JsonResponse({
                'status': 'conflict',
                'message': 'Обнаружены конфликты с существующими номерами',
                'errors': conflicts
            })

        # Сохраняем номера для каждого терминала, если нет конфликтов
        successful_updates = 0
        errors = []

        for terminal_data in terminals_data:
            try:
                terminal_id = terminal_data['id']
                terminal_number = terminal_data['terminal_number']

                # Обновляем напрямую через update() для пропуска валидации
                updated = TerminalInOrder.objects.filter(id=terminal_id).update(
                    terminal_number=terminal_number
                )

                if updated:
                    successful_updates += 1
                else:
                    errors.append({
                        'id': terminal_id,
                        'error': "Терминал не найден"
                    })
            except Exception as e:
                errors.append({
                    'id': terminal_data.get('id', 'unknown'),
                    'error': str(e)
                })

        # Возвращаем результат
        response_data = {
            'status': 'success',
            'message': f'Обновлено {successful_updates} терминалов'
        }

        if errors:
            response_data['status'] = 'partial'
            response_data['errors'] = errors

        return JsonResponse(response_data)

    except json.JSONDecodeError:
        return JsonResponse({'status': 'error', 'message': 'Некорректный формат JSON'}, status=400)
    except Exception as e:
        import traceback
        print(f"Ошибка при сохранении номеров терминалов: {str(e)}")
        print(traceback.format_exc())
        return JsonResponse({'status': 'error', 'message': str(e)}, status=500)


@require_GET
@login_required
def get_terminals_without_numbers(request, order_number):
    """Выдает список терминалов без номеров в заказе"""
    try:
        # Получение терминалов без номеров для указанного заказа
        terminals = TerminalInOrder.objects.filter(
            order_number__order_number=order_number,
            terminal_number__isnull=True
        ).select_related('terminal', 'terminal_mod')

        # Формирование списка терминалов
        terminals_data = []
        for terminal in terminals:
            # Добавление данных терминала в список
            terminals_data.append({
                'id': terminal.id,
                'terminal_code': terminal.terminal.rza_code if terminal.terminal else '',
                'terminal_name': terminal.terminal.rza_name if terminal.terminal else '',
                'device_id': terminal.terminal.id if terminal.terminal else None,
                'device_mod_id': terminal.terminal_mod.id if terminal.terminal_mod else None,
                'mod_code': terminal.terminal_mod.mod_code if terminal.terminal_mod else '',
            })

        return JsonResponse({'data': terminals_data})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)


@require_GET
@login_required
def get_max_terminal_numbers(request, order_number):
    """Ищет максимальный номер для конкретной серии/серий в БД"""
    try:
        # Получаем все rza_code из указанного заказа
        rza_codes_subquery = TerminalInOrder.objects.filter(
            order_number__order_number=order_number,
            terminal__isnull=False
        ).values_list('terminal__rza_code', flat=True).distinct()

        # Для всех TerminalInOrder находим максимальный terminal_number по каждому rza_code
        max_numbers_queryset = TerminalInOrder.objects.filter(
            terminal__rza_code__in=Subquery(rza_codes_subquery),
            terminal_number__isnull=False
        ).values('terminal__rza_code').annotate(max_number=Max('terminal_number'))

        # Преобразуем в словарь {rza_code: max_number}
        max_numbers = {
            item['terminal__rza_code']: item['max_number']
            for item in max_numbers_queryset
        }

        return JsonResponse({'data': max_numbers})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)


@require_POST
@login_required
def check_batch_terminal_numbers(request):
    """
    Проверяет уникальность номеров терминалов в одном запросе.
    """
    try:
        # Парсим JSON-данные запроса
        terminals_data = json.loads(request.body.decode('utf-8'))

        # Словарь для хранения конфликтующих номеров
        conflicting_numbers = []

        # Проверяем каждый терминал
        for item in terminals_data:
            terminal_id = item.get('id')
            terminal_number = item.get('terminal_number')

            # Пропускаем записи без номера
            if terminal_number is None:
                continue

            # Получаем терминал по ID
            try:
                terminal = TerminalInOrder.objects.get(id=terminal_id)

                # Ищем терминалы с таким же номером для того же устройства
                if terminal.terminal:
                    existing = TerminalInOrder.objects.filter(
                        terminal=terminal.terminal,
                        terminal_number=terminal_number
                    ).exclude(id=terminal_id).first()

                    if existing:
                        conflicting_numbers.append({
                            'device_id': terminal.terminal.id,
                            'terminal_number': terminal_number,
                            'rza_code': terminal.terminal.rza_code if terminal.terminal else None,
                            'existing_id': existing.id,
                            'message': f"Номер {terminal_number} уже существует"
                        })
            except TerminalInOrder.DoesNotExist:
                # Если терминал не найден, добавляем сообщение об ошибке
                conflicting_numbers.append({
                    'id': terminal_id,
                    'message': f"Терминал с ID {terminal_id} не найден"
                })

        # Возвращаем результат
        if conflicting_numbers:
            return JsonResponse({
                'status': 'conflict',
                'conflicts': conflicting_numbers
            })
        else:
            return JsonResponse({
                'status': 'ok'
            })

    except Exception as e:
        import traceback
        print(f"Ошибка при проверке номеров терминалов: {str(e)}")
        print(traceback.format_exc())
        return JsonResponse({
            'status': 'error',
            'message': str(e)
        }, status=500)




# Catalog
@login_required
def catalog(request):
    return render(request, 'catalog/catalog.html')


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
