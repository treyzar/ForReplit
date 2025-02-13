import os
import json
from celery import shared_task
from django.conf import settings
from urllib3 import request

from .models import DeviceComponent


@shared_task
def import_components():
    """Задача импорта компонентов из JSON"""

    # ============================
    # Получение данных через GET запрос (в будущем)
    # ============================
    # import requests
    # url = "http://example.com/path/to/json"  # замените на нужный URL
    # response = requests.get(url)
    # response.raise_for_status()  # проверка успешности запроса
    # data = response.json()
    # ============================

    # При тестировании используем локальный JSON-файл
    file_path = os.path.join(settings.BASE_DIR, 'devices', 'tasks', 'блоки терминалов.json')
    with open(file_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    # Обходим каждый элемент верхнего уровня (например, каждый словарь из списка)
    for element in data:
        main_name = element.get("name")
        # Пропускаем элемент, если main_name равен None, "-" или "Пусто"
        if main_name in (None, "-", "Пусто"):
            continue

        # Если main_name ещё не присутствует в BLOCK_TYPES, добавляем его.
        # BLOCK_TYPES предполагается как список кортежей вида (value, display)
        current_types = [item[0] for item in DeviceComponent.BLOCK_TYPES]
        if main_name not in current_types:
            DeviceComponent.BLOCK_TYPES.append((main_name, main_name))
            print(f"Добавили новый тип компонента в BLOCK_TYPES: {main_name}")

        # Проверяем, что category.name равен "Блоки терминалов"
        category_name = element.get("category", {}).get("name")
        if category_name != "Блоки терминалов":
            continue

        # Итерируем по списку dipNames (если список пуст, цикл не выполнится)
        for dip in element.get("dipNames", []):
            # Проверяем, что dip["subCategory"]["id"] совпадает с element["id"]
            subcat_id = dip.get("subCategory", {}).get("id")
            if subcat_id != element.get("id"):
                continue

            # Наименование компонента берём из dip["name"]
            comp_name = dip.get("name")
            # Поле component_type берем из main_name
            comp_type = main_name

            # Значение id из JSON сохраняется в нвое поле produx_id
            produx_id = dip.get("id")
            # Сохраняем дополнительные параметры в отдельном словаре с ключом "import_params"
            additional_data = {
                "import_params": {
                    "analogCount": dip.get("analogCount"),
                    "supplyVoltage": dip.get("supplyVoltage"),
                    "digitalInputVoltage": dip.get("digitalInputVoltage")
                }
            }

            # Попытаемся найти существующий компонент по produx_id
            existing_component = DeviceComponent.objects.filter(produx_id=produx_id, is_active=True).first()

            if existing_component:
                # Если изменились параметры (имя, тип или дополнительные данные), обновляем запись:
                if (existing_component.component_type != comp_type or
                        existing_component.component_name != comp_name or
                        existing_component.additional_data.get("import_params") != additional_data.get(
                            "import_params")):
                    # Деактивируем старую версию
                    existing_component.is_active = False
                    existing_component.save()
                    # Создаем новую версию компонента с новыми данными
                    device_comp = DeviceComponent.objects.create(
                        produx_id=produx_id,
                        component_name=comp_name,
                        component_type=comp_type,
                        additional_data=additional_data,
                        is_active=True
                    )
                    print(f"Создан новый компонент (новая версия): {comp_name}")
                else:
                    print(f"Компонент {comp_name} без изменений")
            else:
                # Если компонента нет, создаем его
                device_comp = DeviceComponent.objects.create(
                    produx_id=produx_id,
                    component_name=comp_name,
                    component_type=comp_type,
                    additional_data=additional_data,
                    is_active=True
                )
                print(f"Создан компонент: {comp_name}")
