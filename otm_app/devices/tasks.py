import os
import json
import logging
from logging.handlers import RotatingFileHandler

import requests
from celery import shared_task
from django.conf import settings
from urllib3 import request

from .models import ComponentType, DeviceComponent


def setup_logging():
    """Настройка логирования в файл"""
    try:
        # Создаем директорию Log, если она не существует
        devices_dir = os.path.join(settings.BASE_DIR, 'devices')
        log_dir = os.path.join(devices_dir, 'log')

        if not os.path.exists(log_dir):
            os.makedirs(log_dir, exist_ok=True)

        # Путь к файлу логов
        log_file = os.path.join(log_dir, 'components_import.log')

        # Настройка логгера
        logger = logging.getLogger('components_import')
        logger.setLevel(logging.INFO)

        # Удаляем существующие обработчики
        for handler in logger.handlers[:]:
            logger.removeHandler(handler)

        # Создаем обработчик с ротацией файлов (максимум 5 файлов по 2 МБ)
        handler = RotatingFileHandler(
            log_file,
            maxBytes=2 * 1024 * 1024,  # 2 МБ
            backupCount=5,
            encoding='utf-8'
        )

        # Формат сообщений
        formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
        handler.setFormatter(formatter)

        # Добавляем обработчик к логгеру
        logger.addHandler(handler)

        return logger
    except Exception as e:
        print(f"Ошибка при настройке логирования: {str(e)}")
        # В случае ошибки логирования возвращаем базовый логгер без файлового вывода
        logger = logging.getLogger('components_import')
        logger.setLevel(logging.INFO)
        console = logging.StreamHandler()
        console.setFormatter(logging.Formatter('%(asctime)s - %(levelname)s - %(message)s'))
        logger.addHandler(console)
        return logger


@shared_task
def import_components():
    """Задача импорта компонентов из JSON"""

    # Теперь настраиваем логирование
    logger = setup_logging()
    logger.info("Начало импорта компонентов")


    # При тестировании используем локальный JSON-файл
    # file_path = os.path.join(settings.BASE_DIR, 'devices', 'tasks', 'блоки терминалов.json')
    # with open(file_path, 'r', encoding='utf-8') as f:
    #     data = json.load(f)

    # ============================
    # Получение данных через GET запрос
    # ============================

    try:
        # 1. Получение токена
        auth_url = "https://app.bresler.ru/login"
        credentials = {
            "username": settings.SPRING_USERNAME,
            "password": settings.SPRING_PASSWORD
        }

        # Проверка наличия реквизитов для авторизации
        if not hasattr(settings, 'SPRING_USERNAME') or not hasattr(settings, 'SPRING_PASSWORD'):
            logger.error("Отсутствуют настройки SPRING_USERNAME или SPRING_PASSWORD")
            return

        logger.info("Выполняем запрос на получение токена")
        # Получаем JWT-токен
        auth_response = requests.post(
            auth_url,
            json=credentials,
            timeout=10
        )

        # Проверка статуса ответа на запрос токена
        auth_status = auth_response.status_code
        logger.info(f"Статус ответа авторизации: {auth_status}")

        if auth_status == 200:
            auth_response.raise_for_status()
            token = auth_response.json()['access_token']
            logger.info("Токен успешно получен")
        else:
            logger.error(f"Ошибка при получении токена. Статус: {auth_status}, Ответ: {auth_response.text}")
            return  # Прерываем выполнение функции при ошибке авторизации

        # 2. Запрос данных с токеном
        data_url = "https://app.bresler.ru:7007/order_otm/get_subcategories_by_category"
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }

        logger.info(f"Выполняем запрос к {data_url}")
        data_response = requests.get(
            data_url,
            headers=headers,
            timeout=10
        )

        # Проверка статуса ответа
        status_code = data_response.status_code
        logger.info(f"Статус ответа: {status_code}")

        if status_code == 200:
            data_response.raise_for_status()
            data = data_response.json()
            logger.info(f"Получены данные: {len(data)} элементов")

            # Сохраняем JSON-ответ в файл для отладки
            save_dir = os.path.join(settings.BASE_DIR, 'devices', 'tasks')
            os.makedirs(save_dir, exist_ok=True)
            json_file = os.path.join(save_dir, 'response_dump.json')
            with open(json_file, 'w', encoding='utf-8') as jf:
                json.dump(data, jf, ensure_ascii=False, indent=4)
            logger.info(f"Сохранен JSON-ответ в файл: {json_file}")
        else:
            logger.error(f"Ошибка при запросе данных. Статус: {status_code}, Ответ: {data_response.text}")
            return  # Прерываем выполнение функции при ошибке запроса

        # Обходим каждый элемент верхнего уровня (например, каждый словарь из списка)
        for element in data:
            main_name = element.get("name")
            # Пропускаем элемент, если main_name равен None, "-" или "Пусто"
            if main_name in (None, "-", "Пусто"):
                logger.debug(f"Пропускаем элемент с main_name: {main_name}")
                continue

            # Если main_name еще не присутствует в ComponentType, добавляем его
            comp_type, created = ComponentType.objects.get_or_create(name=main_name)
            if created:
                logger.info(f"Добавили новый тип компонента: {main_name}")

            # Проверяем, что category.name равен "Блоки терминалов"
            category_name = element.get("category", {}).get("name")
            if category_name != "Блоки терминалов":
                logger.debug(f"Пропускаем элемент с category_name: {category_name}")
                continue

            # Итерируем по списку dipNames (если список пуст, цикл не выполнится)
            for dip in element.get("dipNames", []):
                # Проверяем, что dip["subCategory"]["id"] совпадает с element["id"]
                subcat_id = dip.get("subCategory", {}).get("id")
                if subcat_id != element.get("id"):
                    logger.debug(f"Пропускаем dip с несовпадающим subcat_id: {subcat_id} != {element.get('id')}")
                    continue

                # Наименование компонента берём из dip["name"]
                comp_name = dip.get("name")

                # Значение id из JSON сохраняется в новое поле produx_id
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
                    if (existing_component.component_type.name != comp_type.name or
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
                        logger.info(f"Создан новый компонент (новая версия): {comp_name}")
                    else:
                        logger.debug(f"Компонент {comp_name} без изменений")
                else:
                    # Если компонента нет, создаем его
                    device_comp = DeviceComponent.objects.create(
                        produx_id=produx_id,
                        component_name=comp_name,
                        component_type=comp_type,
                        additional_data=additional_data,
                        is_active=True
                    )
                    logger.info(f"Создан компонент: {comp_name}")

        logger.info("Импорт компонентов успешно завершен")

    except requests.exceptions.RequestException as e:
        logger.error(f"Ошибка API запроса: {str(e)}")
    except Exception as e:
        logger.exception(f"Непредвиденная ошибка при импорте: {str(e)}")
