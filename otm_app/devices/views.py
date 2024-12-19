from django.shortcuts import render

from django.shortcuts import render, get_object_or_404
from django.http import HttpResponseRedirect, HttpResponse, JsonResponse
from django.views.decorators.http import require_POST
from django.core.exceptions import ValidationError

from .models import Parameter, ParameterValue, TerminalParameter, ModRZAParameter, DeviceRZAParameter
from main.models import TerminalInOrder
import json

from django.db.models import Prefetch


def get_values_for_parameter(parameter, device_rza, mod_rza=None):
    """Определяем допустимые значения для параметра по приоритету: mod_rza > device_rza > global."""

    # Проверка модификации
    if mod_rza:
        mrp = ModRZAParameter.objects.filter(mod_rza=mod_rza, parameter=parameter).first()
        if mrp:
            mod_values = mrp.allowed_values.all()
            if mod_values.exists():
                return [v.parameter_value.value for v in mod_values]

    # Если нет или пусто у модификации, проверяем серию
    drp = DeviceRZAParameter.objects.filter(device_rza=device_rza, parameter=parameter).first()
    if drp:
        device_values = drp.allowed_values.all()
        if device_values.exists():
            return [v.parameter_value.value for v in device_values]

    # Если ни модификация, ни серия не задали значений, используем глобальные
    global_values = parameter.values.all()
    return [gv.value for gv in global_values]


def build_tree_with_values(parameters_qs, device_rza, mod_rza):
    # Предполагается, что parameters_qs – это QuerySet параметров, отселекченных для данного device_rza и mod_rza.
    # Можно получить аннотированный список с помощью встроенного метода django-treebeard или своего.

    annotated_parameters = Parameter.get_annotated_list_qs(parameters_qs)

    def recursive_build(nodes, level=0):
        tree = []
        for parameter, info in nodes:
            if info['level'] == level:
                # Получаем значения параметра, учитывая приоритеты
                values = get_values_for_parameter(parameter, device_rza, mod_rza)
                node = {
                    'id': parameter.id,
                    'name': parameter.name,
                    'level': info['level'],
                    'values': values,
                    'children': []
                }
                # Рекурсивно добавим детей
                children = [n for n in nodes if n[1]['level'] > level and n[1]['path'].startswith(info['path'])]
                node['children'] = recursive_build(children, level + 1)
                tree.append(node)
        return tree

    # annotated_parameters – список кортежей (parameter, info)
    # info обычно содержит 'level' и 'path'.
    # Нам нужно взять корневые элементы (level=1 или 0 в зависимости от настройки) и рекурсивно построить дерево.
    if not annotated_parameters:
        return []
    # Определим минимальный уровень (обычно это 1)
    min_level = min(info['level'] for p, info in annotated_parameters)
    return recursive_build(annotated_parameters, min_level)


def get_terminal_data(request, terminal_id):
    try:
        terminal_data = TerminalInOrder.objects.select_related('terminal', 'terminal_mod').get(id=terminal_id)
        device_rza = terminal_data.terminal
        mod_rza = terminal_data.terminal_mod

        # Находим параметры, доступные для серии:
        device_params = Parameter.objects.filter(device_rza_assignments__device_rza=device_rza).distinct()

        # Если есть модификация, добавляем параметры модификации (если они расширяют или изменяют набор):
        if mod_rza:
            mod_params = Parameter.objects.filter(mod_rza_assignments__mod_rza=mod_rza)
            # Объединяем оба QS. Если нужно пересечение – используйте intersection,
            # но чаще всего нужна именно логика union, так как модификация может добавлять новые параметры.
            all_params = device_params.union(mod_params)
        else:
            all_params = device_params

        # Строим дерево параметров с учётом доступных значений
        parameters = build_tree_with_values(all_params, device_rza, mod_rza)

        # Текущие выбранные значения параметров терминала
        terminal_parameters = TerminalParameter.objects.filter(
            terminal=terminal_data
        ).select_related('parameter_value__parameter')

        terminal_param_values = {
            tp.parameter_value.parameter.id: tp.parameter_value.value
            for tp in terminal_parameters
        }

        data = {
            'id': terminal_data.id,
            'rza_code': terminal_data.terminal.rza_code,
            'terminal_number': terminal_data.terminal_number,
            'parameters': parameters,
            'terminal_param_values': terminal_param_values
        }

        return JsonResponse({'data': data})
    except TerminalInOrder.DoesNotExist:
        return JsonResponse({'error': 'Terminal not found'}, status=404)
    except Exception as e:
        print(f"Error in get_terminal_data: {str(e)}")
        return JsonResponse({'error': 'Internal server error'}, status=500)





# def build_tree(annotated_list):
#     if not annotated_list:
#         return []
#
#     level_dict = {0: []}  # Начальный уровень (корень)
#
#     for parameter, info in annotated_list:
#         node = {
#             'id': parameter.id,
#             'name': parameter.name,
#             'level': info['level'],
#             'values': [pv.value for pv in parameter.values.all()],
#             'children': []
#         }
#
#         parent_level = info['level'] - 1
#         if parent_level in level_dict and level_dict[parent_level]:
#             # Добавляем текущий узел в список детей родительского узла
#             level_dict[parent_level][-1]['children'].append(node)
#
#         # Обновляем или добавляем узел текущего уровня
#         level_dict.setdefault(info['level'], []).append(node)
#
#     return level_dict[0]  # Возвращаем список корневых узлов
#
#
# def get_terminal_data(request, terminal_id):
#     try:
#         terminal_data = TerminalInOrder.objects.select_related('terminal', 'terminal_mod').get(id=terminal_id)
#
#         parameters = []
#         terminal_param_values = {}
#
#         if terminal_data.terminal:
#
#             # Получаем текущие модификации терминала
#             terminal_modifications = terminal_data.terminal_mod.all()
#
#             parameters_qs = Parameter.objects.filter(
#                 device_rza=terminal_data.terminal,
#                 mod_rza=terminal_data.terminal_mod
#             ).distinct()
#
#             # Получаем аннотированный список параметров
#             annotated_parameters = Parameter.get_annotated_list_qs(parameters_qs)
#
#             # Строим древовидную структуру
#             parameters = build_tree(annotated_parameters)
#
#             # Получаем текущие значения параметров для терминала
#             terminal_parameters = TerminalParameter.objects.filter(terminal=terminal_data).select_related('parameter_value__parameter')
#             terminal_param_values = {
#                 tp.parameter_value.parameter.id: tp.parameter_value.value
#                 for tp in terminal_parameters
#             }
#
#         data = {
#             'id': terminal_data.id,
#             'rza_code': f"{terminal_data.terminal.rza_code}."
#                         "{', '.join([mod.mod_code for mod in terminal_data.terminal.mod_rza.all()])}"
#                         if terminal_data.terminal.mod_rza.exists() else terminal_data.terminal.rza_code,
#             'terminal_number': terminal_data.terminal_number,
#             'parameters': parameters,
#             'terminal_param_values': terminal_param_values
#         }
#
#         return JsonResponse({'data': data})
#     except TerminalInOrder.DoesNotExist:
#         return JsonResponse({'error': 'Terminal not found'}, status=404)
#     except Exception as e:
#         print(f"Error in get_terminal_data: {str(e)}")
#         return JsonResponse({'error': 'Internal server error'}, status=500)


@require_POST
def save_terminal_data(request, terminal_id):
    try:
        data = json.loads(request.body.decode('utf-8'))
        terminal = get_object_or_404(TerminalInOrder, pk=terminal_id)

        new_terminal_number = data.get('terminal_number')
        if new_terminal_number:
            if int(terminal.terminal_number) != int(new_terminal_number):
                terminal.terminal_number = new_terminal_number
                terminal.save()

        parameter_data = data.get('parameters', {})

        # Удаляем параметры, которые больше не выбраны
        existing_parameters = TerminalParameter.objects.filter(terminal=terminal)
        for existing_param in existing_parameters:
            if str(existing_param.parameter_value.parameter.pk) not in parameter_data:
                existing_param.delete()

        # Обрабатываем новые/измененные параметры
        for param_id, selected_value in parameter_data.items():
            parameter = Parameter.objects.get(pk=param_id)
            parameter_value = ParameterValue.objects.filter(parameter=parameter, value=selected_value).first()
            if not parameter_value:
                parameter_value = ParameterValue.objects.create(parameter=parameter, value=selected_value)

            terminal_parameter = TerminalParameter.objects.filter(
                terminal=terminal,
                parameter_value__parameter=parameter
            ).first()

            if terminal_parameter:
                # Обновляем только если значение поменялось
                if terminal_parameter.parameter_value.value != selected_value:
                    terminal_parameter.parameter_value = parameter_value
                    terminal_parameter.save()
            else:
                # Создаем новый параметр для терминала
                TerminalParameter.objects.create(
                    terminal=terminal,
                    parameter_value=parameter_value
                )

        return JsonResponse({'status': 'success', 'message': '������ ������� ���������'})

    except ValidationError as e:
        error_message = ', '.join(e.messages)
        return JsonResponse({'status': 'error', 'message': error_message})
    except Exception as e:
        return JsonResponse({'status': 'error', 'message': str(e)}, status=400)


def check_terminal_number_uniqueness(request):
    terminal_number = request.GET.get('terminal_number')
    current_terminal_id = request.GET.get('current_terminal_id')

    exists = TerminalInOrder.objects.filter(terminal_number=terminal_number).exclude(pk=current_terminal_id).exists()
    return JsonResponse({'exists': exists})
