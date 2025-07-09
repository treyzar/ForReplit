import os
from typing import List, Dict, Optional, Tuple, Any
from PIL import Image, ImageDraw, ImageFont
from django.conf import settings
from devices.models import DeviceComponent, ComponentVisual
from devices.constants import (
    TERMINAL_LAYOUT_PARAMS,
    IMAGE_GENERATION_SETTINGS,
    ERROR_MESSAGES
)
from .terminal_service import TerminalService, TerminalLayoutService
import logging

logger = logging.getLogger(__name__)


class TerminalImageGenerator:
    """
    Генератор изображений терминалов с компонентами
    """

    def __init__(self):
        self.terminal_service = TerminalService()
        self.layout_service = TerminalLayoutService()

    def generate_terminal_image(
            self,
            components: List[DeviceComponent],
            terminal_size: int = None,
            return_metadata: bool = True
    ) -> Dict[str, Any]:
        """
        Генерирует изображение терминала с компонентами

        Args:
            components: Список компонентов терминала
            terminal_size: Габарит терминала (если None, определяется автоматически)
            return_metadata: Возвращать ли метаданные для интерактивности

        Returns:
            Dict с результатом генерации:
            {
                'success': bool,
                'image': PIL.Image или None,
                'image_path': str или None,
                'metadata': dict или None,
                'error': str или None
            }
        """
        try:
            # Валидация входных данных
            if not components:
                return self._error_result(ERROR_MESSAGES['NO_COMPONENTS'])

            # Определяем габарит терминала
            if terminal_size is None:
                terminal_size = self.terminal_service.determine_terminal_size(components)

            if terminal_size is None:
                return self._error_result(ERROR_MESSAGES['NO_TERMINAL_SIZE'])

            # Валидируем компоненты
            is_valid, validation_errors = self.terminal_service.validate_terminal_components(components)
            if not is_valid:
                return self._error_result("; ".join(validation_errors))

            # Получаем контур терминала
            terminal_outline = self.terminal_service.get_terminal_outline(terminal_size)
            if not terminal_outline or not terminal_outline.image_file:
                return self._error_result(ERROR_MESSAGES['NO_OUTLINE'])

            # Загружаем фоновое изображение (контур)
            contour_image = Image.open(terminal_outline.image_file.path)

            # Фильтруем компоненты (исключаем габаритные)
            regular_components = [
                comp for comp in components
                if comp.component_name not in self.terminal_service.get_terminal_sizes().values_list('component_name',
                                                                                                     flat=True)
            ]

            # Создаем композитное изображение компонентов
            components_image, component_positions = self._create_components_composite(
                regular_components, terminal_size
            )

            if components_image is None:
                return self._error_result("Не удалось создать композитное изображение компонентов")

            # Накладываем компоненты на контур
            layout_params = TERMINAL_LAYOUT_PARAMS[terminal_size]
            final_image = contour_image.copy()
            final_image.paste(
                components_image,
                (layout_params['offset_x'], layout_params['offset_y'])
            )

            # Подготавливаем метаданные для фронтенда
            metadata = None
            if return_metadata:
                metadata = self._prepare_metadata(
                    terminal_size,
                    component_positions,
                    layout_params,
                    final_image.size
                )

            return {
                'success': True,
                'image': final_image,
                'image_path': None,  # Пока не сохраняем на диск
                'metadata': metadata,
                'error': None
            }

        except Exception as e:
            logger.error(f"Ошибка генерации изображения терминала: {str(e)}")
            return self._error_result(f"Внутренняя ошибка: {str(e)}")

    def _create_components_composite(
            self,
            components: List[DeviceComponent],
            terminal_size: int
    ) -> Tuple[Optional[Image.Image], List[Dict[str, Any]]]:
        """
        Создает композитное изображение из компонентов
        ОБНОВЛЕНО: Использует правильный тип изображения для каждого компонента

        Args:
            components: Список компонентов
            terminal_size: Габарит терминала

        Returns:
            Tuple[Image, List[Dict]]: (композитное_изображение, позиции_компонентов)
        """
        if not components:
            return None, []

        # Сортируем компоненты по приоритету
        sorted_components = self.terminal_service.sort_components_by_priority(components)

        # Загружаем изображения компонентов
        component_images = []
        component_positions = []

        for component in sorted_components:
            # ИСПРАВЛЕНО: Используем правильный тип изображения
            is_size_component = component.component_name in self.terminal_service.get_terminal_sizes().values_list(
                'component_name', flat=True)
            visual_type = 'outline' if is_size_component else 'rear'

            visual = self.terminal_service.get_component_visual(component, visual_type)
            if visual and visual.image_file:
                try:
                    comp_image = Image.open(visual.image_file.path)
                    component_images.append({
                        'image': comp_image,
                        'component': component,
                        'visual': visual
                    })
                except Exception as e:
                    logger.warning(f"Не удалось загрузить изображение для {component.component_name}: {e}")
                    continue

        if not component_images:
            return None, []

        # Рассчитываем размеры композитного изображения
        layout_params = TERMINAL_LAYOUT_PARAMS[terminal_size]
        spacing = layout_params['spacing']

        # Получаем размеры всех изображений
        widths = [img_data['image'].width for img_data in component_images]
        heights = [img_data['image'].height for img_data in component_images]

        # Общие размеры композитного изображения
        total_width = sum(widths) + (spacing * (len(component_images) - 1))
        max_height = max(heights) if heights else 0

        # Создаем композитное изображение с прозрачным фоном
        composite_image = Image.new('RGBA', (total_width, max_height), (255, 255, 255, 0))

        # Размещаем компоненты
        x_offset = 0
        for i, img_data in enumerate(component_images):
            component = img_data['component']
            comp_image = img_data['image']
            visual = img_data['visual']

            # Вставляем изображение компонента
            composite_image.paste(comp_image, (x_offset, 0))

            # Сохраняем информацию о позиции для метаданных
            component_positions.append({
                'component_id': component.id,
                'component_name': component.component_name,
                'component_type': component.component_type.name,
                'x': x_offset,
                'y': 0,
                'width': comp_image.width,
                'height': comp_image.height,
                'priority': self.terminal_service.get_component_priority(component)['priority'],
                'image_url': visual.image_file.url if visual.image_file else None
            })

            # Сдвигаем позицию для следующего компонента
            x_offset += comp_image.width
            if i < len(component_images) - 1:
                x_offset += spacing

        return composite_image, component_positions

    def _prepare_metadata(
            self,
            terminal_size: int,
            component_positions: List[Dict[str, Any]],
            layout_params: Dict[str, int],
            final_image_size: Tuple[int, int]
    ) -> Dict[str, Any]:
        """
        Подготавливает метаданные для фронтенда

        Args:
            terminal_size: Габарит терминала
            component_positions: Позиции компонентов в композитном изображении
            layout_params: Параметры размещения
            final_image_size: Размер итогового изображения

        Returns:
            Dict с метаданными
        """
        # Пересчитываем координаты компонентов относительно итогового изображения
        final_component_positions = []
        for pos in component_positions:
            final_position = pos.copy()
            final_position['x'] += layout_params['offset_x']
            final_position['y'] += layout_params['offset_y']
            final_component_positions.append(final_position)

        return {
            'terminal_size': terminal_size,
            'terminal_size_name': f"DB{terminal_size * 21 + 7}",  # DB28, DB42, DB63, DB84
            'layout_params': layout_params,
            'components': final_component_positions,
            'image_size': {
                'width': final_image_size[0],
                'height': final_image_size[1]
            },
            'components_count': len(component_positions)
        }

    def save_terminal_image(
            self,
            image: Image.Image,
            filename: str = None,
            output_dir: str = None
    ) -> Optional[str]:
        """
        Сохраняет изображение терминала на диск

        Args:
            image: PIL изображение
            filename: Имя файла (если None, генерируется автоматически)
            output_dir: Директория для сохранения

        Returns:
            str: Путь к сохраненному файлу или None при ошибке
        """
        try:
            if output_dir is None:
                output_dir = os.path.join(settings.MEDIA_ROOT, 'generated_terminals')

            os.makedirs(output_dir, exist_ok=True)

            if filename is None:
                import time
                filename = f"terminal_{int(time.time())}.png"

            # Добавляем расширение если его нет
            if not filename.lower().endswith(('.png', '.jpg', '.jpeg')):
                filename += '.png'

            file_path = os.path.join(output_dir, filename)

            # Сохраняем в формате PNG для сохранения качества
            image.save(file_path,
                       format=IMAGE_GENERATION_SETTINGS['output_format'],
                       quality=IMAGE_GENERATION_SETTINGS['quality'])

            return file_path

        except Exception as e:
            logger.error(f"Ошибка сохранения изображения: {e}")
            return None

    def _error_result(self, error_message: str) -> Dict[str, Any]:
        """Возвращает результат с ошибкой"""
        return {
            'success': False,
            'image': None,
            'image_path': None,
            'metadata': None,
            'error': error_message
        }


# Функция для быстрого использования
def generate_terminal_image_quick(
        components: List[DeviceComponent],
        save_to_disk: bool = False
) -> Dict[str, Any]:
    """
    Быстрая генерация изображения терминала

    Args:
        components: Список компонентов
        save_to_disk: Сохранять ли изображение на диск

    Returns:
        Dict с результатом генерации
    """
    generator = TerminalImageGenerator()
    result = generator.generate_terminal_image(components)

    if result['success'] and save_to_disk and result['image']:
        file_path = generator.save_terminal_image(result['image'])
        result['image_path'] = file_path

    return result
