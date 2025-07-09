import os
import base64
import io
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_GET
from django.contrib.auth.decorators import login_required
from django.conf import settings

from devices.models import DeviceRZA, ModRZA, ModRZAComponent
from devices.utils.terminal_image_generator import TerminalImageGenerator
from devices.constants import ERROR_MESSAGES
import logging

logger = logging.getLogger(__name__)


@require_GET
@login_required
def generate_modification_terminal_image(request, device_id, mod_id):
    """
    Генерация изображения терминала для модификации

    URL: /catalog/devices_relay_terminals/{device_id}/modifications/{mod_id}/terminal-image/
    """
    try:
        # Получаем серию и модификацию
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем компоненты модификации
        mod_components = ModRZAComponent.objects.filter(
            mod_rza=modification
        ).select_related('component', 'component__component_type')

        components = [mc.component for mc in mod_components if mc.component.is_active]

        if not components:
            return JsonResponse({
                'success': False,
                'error': 'У модификации нет привязанных компонентов'
            }, status=400)

        # Генерируем изображение
        result = _generate_and_process_image(
            components=components,
            context_info={
                'type': 'modification',
                'series_name': f"Бреслер-0107.{device.rza_code}",
                'modification_code': f"Бреслер-0107.{device.rza_code}.{modification.mod_code}",
                'device_id': device.id,
                'mod_id': modification.id,
                'device_name': device.rza_name,
                'modification_name': modification.mod_name
            }
        )

        return JsonResponse(result)

    except Exception as e:
        logger.error(f"Ошибка генерации изображения для модификации {device_id}/{mod_id}: {str(e)}")
        return JsonResponse({
            'success': False,
            'error': f'Внутренняя ошибка сервера: {str(e)}'
        }, status=500)


@require_GET
@login_required
def get_modification_layout_info(request, device_id, mod_id):
    """
    Получение информации о размещении компонентов модификации без генерации изображения

    URL: /catalog/devices_relay_terminals/{device_id}/modifications/{mod_id}/layout-info/
    """
    try:
        device = get_object_or_404(DeviceRZA, id=device_id)
        modification = get_object_or_404(ModRZA, id=mod_id, device_rza=device)

        # Получаем компоненты модификации
        mod_components = ModRZAComponent.objects.filter(
            mod_rza=modification
        ).select_related('component', 'component__component_type')
        components = [mc.component for mc in mod_components if mc.component.is_active]

        if not components:
            return JsonResponse({
                'success': False,
                'error': 'У модификации нет привязанных компонентов'
            }, status=400)

        # Используем только логику размещения без генерации изображения
        generator = TerminalImageGenerator()

        # Определяем габарит
        terminal_size = generator.terminal_service.determine_terminal_size(components)
        if terminal_size is None:
            return JsonResponse({
                'success': False,
                'error': ERROR_MESSAGES['NO_TERMINAL_SIZE']
            }, status=400)

        # Валидируем компоненты
        is_valid, validation_errors = generator.terminal_service.validate_terminal_components(components)
        if not is_valid:
            return JsonResponse({
                'success': False,
                'error': '; '.join(validation_errors)
            }, status=400)

        # Получаем информацию о размещении
        regular_components = [
            comp for comp in components
            if comp.component_name not in generator.terminal_service.get_terminal_sizes().values_list('component_name',
                                                                                                      flat=True)
        ]

        # Рассчитываем позиции компонентов
        _, component_positions = generator._create_components_composite(regular_components, terminal_size)

        # Получаем контур терминала
        terminal_outline = generator.terminal_service.get_terminal_outline(terminal_size)

        from devices.constants import TERMINAL_LAYOUT_PARAMS, TERMINAL_SIZES
        layout_params = TERMINAL_LAYOUT_PARAMS[terminal_size]
        terminal_info = TERMINAL_SIZES[terminal_size]

        # Пересчитываем координаты относительно итогового изображения
        final_component_positions = []
        for pos in component_positions:
            final_position = pos.copy()
            final_position['x'] += layout_params['offset_x']
            final_position['y'] += layout_params['offset_y']
            final_component_positions.append(final_position)

        return JsonResponse({
            'success': True,
            'data': {
                'context_type': 'modification',
                'context_name': f"Бреслер-0107.{device.rza_code}.{modification.mod_code}",
                'terminal_size': terminal_size,
                'terminal_info': terminal_info,
                'layout_params': layout_params,
                'components': final_component_positions,
                'components_count': len(final_component_positions),
                'outline_available': terminal_outline is not None,
                'outline_url': terminal_outline.image_file.url if terminal_outline and terminal_outline.image_file else None
            }
        })

    except Exception as e:
        logger.error(f"Ошибка получения информации о размещении модификации: {str(e)}")
        return JsonResponse({
            'success': False,
            'error': f'Внутренняя ошибка сервера: {str(e)}'
        }, status=500)


def _generate_and_process_image(components, context_info):
    """
    Внутренняя функция для генерации и обработки изображения

    Args:
        components: Список компонентов
        context_info: Информация о контексте (серия/модификация)

    Returns:
        Dict: Результат для JsonResponse
    """
    try:
        # Генерируем изображение
        generator = TerminalImageGenerator()
        result = generator.generate_terminal_image(components, return_metadata=True)

        if not result['success']:
            return {
                'success': False,
                'error': result['error']
            }

        image = result['image']
        metadata = result['metadata']

        # Определяем способ возврата изображения
        return_method = _get_image_return_method()

        if return_method == 'base64':
            # Конвертируем в base64
            image_base64 = _image_to_base64(image)

            return {
                'success': True,
                'image_data': {
                    'format': 'base64',
                    'data': image_base64,
                    'mime_type': 'image/png'
                },
                'metadata': metadata,
                'context': context_info
            }

        else:  # return_method == 'url'
            # Сохраняем изображение и возвращаем URL
            filename = _generate_filename(context_info)
            file_path = generator.save_terminal_image(image, filename)

            if file_path:
                # Генерируем URL для доступа к файлу
                relative_path = os.path.relpath(file_path, settings.MEDIA_ROOT)
                image_url = f"{settings.MEDIA_URL}{relative_path.replace(os.sep, '/')}"

                return {
                    'success': True,
                    'image_data': {
                        'format': 'url',
                        'url': image_url,
                        'file_path': relative_path
                    },
                    'metadata': metadata,
                    'context': context_info
                }
            else:
                return {
                    'success': False,
                    'error': 'Не удалось сохранить изображение'
                }

    except Exception as e:
        logger.error(f"Ошибка обработки изображения: {str(e)}")
        return {
            'success': False,
            'error': f'Ошибка обработки изображения: {str(e)}'
        }


def _get_image_return_method():
    """Определяет способ возврата изображения (base64 или url)"""
    # Пока используем сохранение файла, в будущем можно сделать настройкой
    return 'url'


def _image_to_base64(image):
    """Конвертирует PIL изображение в base64"""
    buffer = io.BytesIO()
    image.save(buffer, format='PNG')
    image_bytes = buffer.getvalue()
    return base64.b64encode(image_bytes).decode('utf-8')


def _generate_filename(context_info):
    """Генерирует имя файла для модификации"""
    import time
    timestamp = int(time.time())

    # Для модификации: terminal_device_mod_timestamp.png
    device_id = context_info.get('device_id', 'unknown')
    mod_id = context_info.get('mod_id', 'unknown')
    return f"terminal_{device_id}_{mod_id}_{timestamp}.png"
