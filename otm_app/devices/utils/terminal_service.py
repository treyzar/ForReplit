from typing import List, Dict, Optional, Tuple, Any
from django.db.models import QuerySet
from django.core.exceptions import ValidationError
from devices.models import DeviceComponent, ComponentVisual, ModRZA
from devices.constants import (
    SIZE_DETERMINING_COMPONENTS,
    TERMINAL_SIZES,
    COMPONENT_PRIORITIES,
    TERMINAL_LAYOUT_PARAMS,
    ERROR_MESSAGES,
    MUTUALLY_EXCLUSIVE_COMPONENTS
)
import logging

logger = logging.getLogger(__name__)


class TerminalService:
    """
    Сервис для работы с терминалами и их компонентами
    """

    @staticmethod
    def get_terminal_sizes() -> QuerySet:
        """
        Получить компоненты, определяющие габариты терминалов

        Returns:
            QuerySet: Компоненты габаритов (DB28, DB42, etc.)
        """
        return DeviceComponent.objects.filter(
            component_name__in=SIZE_DETERMINING_COMPONENTS,
            is_active=True
        ).select_related('component_type')

    @staticmethod
    def get_components(exclude_terminal_sizes: bool = True) -> QuerySet:
        """
        Получить обычные компоненты (исключая габариты)

        Args:
            exclude_terminal_sizes: Исключить габаритные компоненты

        Returns:
            QuerySet: Обычные компоненты терминала
        """
        queryset = DeviceComponent.objects.filter(is_active=True)

        if exclude_terminal_sizes:
            queryset = queryset.exclude(
                component_name__in=SIZE_DETERMINING_COMPONENTS
            )

        return queryset.select_related('component_type')

    @staticmethod
    def determine_terminal_size(components: List[DeviceComponent]) -> Optional[int]:
        """
        Определить габарит терминала по компонентам

        Args:
            components: Список компонентов терминала

        Returns:
            int: Номер габарита (1-4) или None
        """
        component_names = [comp.component_name for comp in components]

        for size_id, size_info in TERMINAL_SIZES.items():
            if size_info['component_name'] in component_names:
                return size_id

        return None

    @staticmethod
    def get_component_priority(component: DeviceComponent) -> Dict[str, Any]:
        """
        Получить приоритет и метаданные компонента по его типу

        Args:
            component: Экземпляр DeviceComponent

        Returns:
            Dict: {'priority': int, 'required': bool}
        """
        component_type_name = component.component_type.name
        return COMPONENT_PRIORITIES.get(component_type_name, {
            'priority': 999,  # Низкий приоритет по умолчанию
            'required': False
        })

    @staticmethod
    def get_component_visual(component: DeviceComponent, visual_type: str = 'rear') -> Optional[ComponentVisual]:
        """
        Получить визуальные данные компонента

        Args:
            component: Компонент
            visual_type: Тип вида ('rear', 'front', 'outline')

        Returns:
            ComponentVisual или None
        """
        try:
            return ComponentVisual.objects.filter(
                component=component,
                visual_type=visual_type,
                is_primary=True
            ).first()
        except Exception as e:
            logger.error(f"Ошибка получения визуальных данных для {component.component_name}: {e}")
            return None

    @staticmethod
    def get_terminal_outline(terminal_size: int) -> Optional[ComponentVisual]:
        """
        Получить контур терминала для указанного габарита

        Args:
            terminal_size: Номер габарита (1-4)

        Returns:
            ComponentVisual с контуром или None
        """
        if terminal_size not in TERMINAL_SIZES:
            return None

        component_name = TERMINAL_SIZES[terminal_size]['component_name']

        try:
            # Ищем компонент габарита
            component = DeviceComponent.objects.get(
                component_name=component_name,
                is_active=True
            )

            # Ищем контур для этого компонента
            outline = ComponentVisual.objects.filter(
                component=component,
                visual_type='outline',
                is_primary=True
            ).first()

            return outline

        except DeviceComponent.DoesNotExist:
            logger.error(f"Компонент габарита {component_name} не найден")
            return None

    @staticmethod
    def validate_terminal_components(components: List[DeviceComponent]) -> Tuple[bool, List[str]]:
        """
        Валидация компонентов терминала с учетом взаимоисключающих групп
        И РАЗНОЙ ЛОГИКИ ПРОВЕРКИ ИЗОБРАЖЕНИЙ для габаритных и обычных компонентов

        Args:
            components: Список компонентов

        Returns:
            Tuple[bool, List[str]]: (is_valid, error_messages)
        """
        errors = []

        # Проверяем наличие габарита
        terminal_size = TerminalService.determine_terminal_size(components)
        if terminal_size is None:
            errors.append(ERROR_MESSAGES['NO_TERMINAL_SIZE'])

        # Получаем типы всех компонентов
        component_types_present = [comp.component_type.name for comp in components]

        # Проверяем обычные обязательные компоненты (исключая взаимоисключающие)
        from devices.constants import MUTUALLY_EXCLUSIVE_COMPONENTS
        exclusive_types = set()
        for group_info in MUTUALLY_EXCLUSIVE_COMPONENTS.values():
            exclusive_types.update(group_info['types'])

        for comp_type, meta in COMPONENT_PRIORITIES.items():
            if meta.get('required', False) and comp_type not in exclusive_types:
                if comp_type not in component_types_present:
                    errors.append(f"Отсутствует обязательный тип компонента: {comp_type}")

        # Проверяем группы взаимоисключающих компонентов
        for group_name, group_info in MUTUALLY_EXCLUSIVE_COMPONENTS.items():
            group_types = group_info['types']
            required = group_info.get('required', False)
            max_count = group_info.get('max_count', 1)
            description = group_info.get('description', group_name)

            # Подсчитываем сколько компонентов из этой группы присутствует
            present_from_group = [t for t in component_types_present if t in group_types]
            count_from_group = len(present_from_group)

            # Проверяем обязательность группы
            if required and count_from_group == 0:
                errors.append(ERROR_MESSAGES['MISSING_REQUIRED_COMPONENT_GROUP'].format(description))

            # Проверяем максимальное количество
            if count_from_group > max_count:
                errors.append(ERROR_MESSAGES['TOO_MANY_EXCLUSIVE_COMPONENTS'].format(
                    description, max_count, count_from_group
                ))

        # НОВАЯ ЛОГИКА: Проверяем наличие визуальных данных с учетом типа компонента
        for component in components:
            # Определяем, является ли компонент габаритным
            is_size_component = component.component_name in SIZE_DETERMINING_COMPONENTS

            if is_size_component:
                # Для габаритных компонентов ищем контур ('outline')
                visual = TerminalService.get_component_visual(component, 'outline')
                if visual is None:
                    errors.append(
                        f"Отсутствует контур (outline) для габаритного компонента: {component.component_name}")
            else:
                # Для обычных компонентов ищем изображение сзади ('rear')
                visual = TerminalService.get_component_visual(component, 'rear')
                if visual is None:
                    errors.append(f"Отсутствует изображение (rear) для компонента: {component.component_name}")

        return len(errors) == 0, errors

    @staticmethod
    def get_component_visual_safe(component: DeviceComponent, required_visual_type: str = None) -> Optional[
        ComponentVisual]:
        """
        Безопасное получение визуальных данных компонента с автоопределением типа

        Args:
            component: Компонент
            required_visual_type: Принудительно указанный тип (если None, определяется автоматически)

        Returns:
            ComponentVisual или None
        """
        # Определяем тип изображения автоматически, если не указан
        if required_visual_type is None:
            is_size_component = component.component_name in SIZE_DETERMINING_COMPONENTS
            visual_type = 'outline' if is_size_component else 'rear'
        else:
            visual_type = required_visual_type

        return TerminalService.get_component_visual(component, visual_type)

    @staticmethod
    def sort_components_by_priority(components: List[DeviceComponent]) -> List[DeviceComponent]:
        """
        Сортировка компонентов по приоритету размещения

        Args:
            components: Список компонентов

        Returns:
            List[DeviceComponent]: Отсортированный список
        """

        def get_priority(component):
            priority_info = TerminalService.get_component_priority(component)
            return priority_info.get('priority', 999)

        # Исключаем габаритные компоненты из сортировки
        regular_components = [
            comp for comp in components
            if comp.component_name not in SIZE_DETERMINING_COMPONENTS
        ]

        return sorted(regular_components, key=get_priority)


class TerminalLayoutService:
    """
    Сервис для автоматического размещения компонентов в терминале
    """

    @staticmethod
    def calculate_component_positions(components: List[DeviceComponent], terminal_size: int) -> List[Dict[str, Any]]:
        """
        Рассчитать позиции компонентов в терминале

        Args:
            components: Список компонентов (без габарита)
            terminal_size: Номер габарита терминала

        Returns:
            List[Dict]: Список с позициями компонентов
        """
        if terminal_size not in TERMINAL_LAYOUT_PARAMS:
            raise ValidationError(ERROR_MESSAGES['INVALID_TERMINAL_SIZE'])

        layout_params = TERMINAL_LAYOUT_PARAMS[terminal_size]
        sorted_components = TerminalService.sort_components_by_priority(components)

        positions = []
        current_x = layout_params['offset_x']
        current_y = layout_params['offset_y']

        for component in sorted_components:
            visual = TerminalService.get_component_visual(component)
            if visual is None:
                continue

            # Рассчитываем позицию компонента
            position = {
                'component_id': component.id,
                'component_name': component.component_name,
                'x': current_x,
                'y': current_y,
                'width': visual.image_width or 50,  # Значение по умолчанию
                'height': visual.image_height or 160,
                'image_url': visual.image_file.url if visual.image_file else None,
                'priority': TerminalService.get_component_priority(component)['priority']
            }

            positions.append(position)

            # Сдвигаем позицию для следующего компонента
            current_x += (visual.image_width or 50) + layout_params['spacing']

        return positions


# Функции для backward compatibility с существующим кодом

def get_terminal_size_from_components(components: List[DeviceComponent]) -> Optional[int]:
    """Обратная совместимость с utils.py"""
    return TerminalService.determine_terminal_size(components)


def validate_terminal_layout(components: List[DeviceComponent]) -> Tuple[bool, List[str]]:
    """Обратная совместимость с utils.py"""
    return TerminalService.validate_terminal_components(components)
