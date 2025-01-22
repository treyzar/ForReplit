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

from django.db.models import Prefetch


def get_values_for_parameter(parameter, mod_rza=None):
    """Получаем допустимые значения параметра."""

    global_values = parameter.values.all()
    return [gv.value for gv in global_values]


def build_tree_with_values(parameters_qs, mod_rza):
    """
    Строим дерево параметров с учётом того, что все нужные параметры уже есть в parameters_qs
    (ModRZAParameter). Параметры и подпараметры берём из глобальной модели Parameter,
    загружая потомков по path.
    """
    annotated_parameters = []
    # Сортировка по path, чтобы дерево шло в порядке
    for p in parameters_qs.order_by('path'):
        annotated_parameters.append((p, {'level': p.get_depth(), 'path': p.path}))

    def recursive_build(nodes, parent_path=None, parent_level=None):
        tree = []
        if parent_level is None:
            min_level = min(info['level'] for p, info in nodes) if nodes else 0
            current_level = min_level
        else:
            current_level = parent_level + 1

        for parameter, info in nodes:
            if parent_path is None:
                if info['level'] == current_level:
                    values = get_values_for_parameter(parameter, mod_rza)
                    children = [n for n in nodes
                                if n[1]['level'] > current_level and
                                n[1]['path'].startswith(info['path'])]
                    node = {
                        'id': parameter.id,
                        'name': parameter.name,
                        'level': info['level'],
                        'values': values if parameter.is_leaf() else [],
                        'children': recursive_build(children, info['path'], info['level']) if children else []
                    }
                    tree.append(node)
            else:
                if (info['level'] == current_level
                        and info['path'].startswith(parent_path)
                        and info['path'] != parent_path):
                    values = get_values_for_parameter(parameter, mod_rza)
                    children = [n for n in nodes
                                if n[1]['level'] > current_level and
                                n[1]['path'].startswith(info['path'])]
                    node = {
                        'id': parameter.id,
                        'name': parameter.name,
                        'level': info['level'],
                        'values': values if parameter.is_leaf() else [],
                        'children': recursive_build(children, info['path'], info['level']) if children else []
                    }
                    tree.append(node)
        return tree

        # Конец recursive_build

    return recursive_build(annotated_parameters)


def get_terminal_data(request, terminal_id):
    """
    Получаем набор параметров, связанный с модификацией терминала.
    Если terminal_mod не указана, предполагаем, что она = "00".
    """
    try:
        terminal = get_object_or_404(TerminalInOrder, id=terminal_id)
        mod_00_created = False  # <-- флажок, что мы создали "00" в этом вызове

        if not terminal.terminal_mod:
            # Создаем/берем базовую:
            mod_00, created = ModRZA.objects.get_or_create(
                device_rza=terminal.terminal,
                mod_code="00",
                defaults={
                    "mod_name": f"Базовая модификация {terminal.terminal}"
                }
            )
            terminal.terminal_mod = mod_00
            terminal.save()

            if created:
                mod_00_created = True   # Отмечаем, что мы только что создали запись

        mod_rza = terminal.terminal_mod

        # 1. Получаем идентификаторы параметров, связанных с данной модификацией
        mod_param_ids = ModRZAParameter.objects.filter(mod_rza=mod_rza)\
                                               .values_list('parameter_id', flat=True)

        # 2. Загружаем их из глобальной модели Parameter
        base_params = Parameter.objects.filter(id__in=mod_param_ids)

        # 3. Если параметры имеют подпараметры (вложенность treebeard), подгружаем потомков
        all_ids = set(base_params.values_list('id', flat=True))
        for p in base_params:
            descendants = p.get_descendants()
            if descendants.exists():
                all_ids.update(descendants.values_list('id', flat=True))

        all_params = Parameter.objects.filter(id__in=all_ids)

        # 4. Строим дерево (build_tree_with_values)
        parameters = build_tree_with_values(all_params, mod_rza=mod_rza)

        # 5. Считываем уже выбранные пользователем значения
        terminal_parameters = TerminalParameter.objects.filter(terminal=terminal)\
                                                      .select_related('parameter_value__parameter')
        terminal_param_values = {
            tp.parameter_value.parameter.id: tp.parameter_value.value
            for tp in terminal_parameters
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

        new_terminal_number = data.get('terminal_number')
        if new_terminal_number:
            if str(terminal.terminal_number) != str(new_terminal_number):
                terminal.terminal_number = new_terminal_number
                terminal.full_clean()  # Валидация модели
                terminal.save()

        parameter_data = data.get('parameters', {})

        # Удаляем параметры, которые больше не выбраны
        existing_parameters = TerminalParameter.objects.filter(terminal=terminal)
        for existing_param in existing_parameters:
            if str(existing_param.parameter_value.parameter.pk) not in parameter_data:
                existing_param.delete()

        # Добавляем или обновляем параметры
        for param_id, selected_value in parameter_data.items():
            parameter = Parameter.objects.get(pk=param_id)
            parameter_value, created = ParameterValue.objects.get_or_create(parameter=parameter, value=selected_value)

            terminal_parameter = TerminalParameter.objects.filter(
                terminal=terminal,
                parameter_value__parameter=parameter
            ).first()

            if terminal_parameter:
                if terminal_parameter.parameter_value.value != selected_value:
                    terminal_parameter.parameter_value = parameter_value
                    terminal_parameter.save()
            else:
                TerminalParameter.objects.create(
                    terminal=terminal,
                    parameter_value=parameter_value
                )

        return JsonResponse({'status': 'success', 'message': 'Данные успешно сохранены'})

    except ValidationError as e:
        return JsonResponse(
            {'status': 'error', 'message': e.message_dict},
            status=400
        )
    except Exception as e:
        return JsonResponse(
            {'status': 'error', 'message': str(e)},
            status=400
        )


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
