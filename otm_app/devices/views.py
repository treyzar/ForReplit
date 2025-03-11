from django.shortcuts import render

from django.shortcuts import render, get_object_or_404
from django.http import HttpResponseRedirect, HttpResponse, JsonResponse
from django.views.decorators.http import require_POST
from django.core.exceptions import ValidationError

from .models import (
    ModRZA,
    Parameter,
    ParameterValue,
    TerminalParameter,
    ModRZAParameter,
    DeviceRZAParameter
)
from main.models import TerminalInOrder
import json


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
        for tp in terminal_parameters:
            param = tp.parameter_value.parameter

            # Определяем, является ли значение пользовательским (custom)
            is_custom = tp.parameter_value.is_custom_value

            # Для custom-параметра мы должны правильно определить, является ли выбранное значение
            # одним из предустановленных или действительно пользовательским
            if param.parameter_type == 'custom':
                value = tp.custom_value if is_custom else tp.parameter_value.value
                terminal_param_values[str(param.id)] = {
                    'value': value,
                    'is_custom': is_custom,
                    'value_id': tp.parameter_value.id  # Добавляем ID значения для сравнения
                }
            else:
                terminal_param_values[str(param.id)] = {
                    'value': tp.parameter_value.value,
                    'is_custom': False,
                    'value_id': tp.parameter_value.id
                }

        data = {
            'id': terminal.id,
            'rza_code': (terminal.terminal.rza_code if terminal.terminal else None),
            'terminal_device_id': terminal.terminal.id if terminal.terminal else None,
            'terminal_number': terminal.terminal_number,
            'parameters': parameters,
            'terminal_param_values': terminal_param_values,
            'mod_00_created': mod_00_created
        }
        return JsonResponse({'data': data})

    except Exception as e:
        print(f"Ошибка в функции get_terminal_data: {str(e)}")
        return JsonResponse({'error': 'Internal server error'}, status=500)


@require_POST
def save_terminal_data(request, terminal_id):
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
        print(f"Получены параметры: {parameter_data}")

        # Обрабатываем каждый модифицированный параметр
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

        return JsonResponse({'status': 'success', 'message': 'Данные успешно сохранены'})

    except ValidationError as e:
        print(f"Ошибка валидации: {str(e)}")
        return JsonResponse({'status': 'error', 'message': e.message_dict}, status=400)
    except Exception as e:
        print(f"Общая ошибка: {str(e)}")
        return JsonResponse({'status': 'error', 'message': str(e)}, status=400)



def check_terminal_number_uniqueness(request):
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
