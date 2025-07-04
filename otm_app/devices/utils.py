from .models import DeviceComponent, ComponentVisual
from .constants import TERMINAL_SIZES, SIZE_DETERMINING_COMPONENTS, ERROR_MESSAGES


def get_terminal_size_from_components(mod_rza_components):
    """
    Определяет габарит терминала на основе выбранных компонентов

    Args:
        mod_rza_components: QuerySet ModRZAComponent

    Returns:
        tuple: (terminal_size: int|None, error_message: str|None)
    """
    # Ищем компоненты, определяющие габарит
    size_components = mod_rza_components.filter(
        component__component_name__in=SIZE_DETERMINING_COMPONENTS
    ).select_related('component')

    if not size_components.exists():
        return None, ERROR_MESSAGES['NO_TERMINAL_SIZE']

    # Берем первый найденный компонент габарита
    size_component = size_components.first()
    component_name = size_component.component.component_name

    # Определяем габарит по имени компонента
    for size, data in TERMINAL_SIZES.items():
        if data['component_name'] == component_name:
            # Проверяем наличие контура
            outline = ComponentVisual.get_terminal_outline(size)
            if not outline:
                return size, ERROR_MESSAGES['NO_OUTLINE']
            return size, None

    return None, ERROR_MESSAGES['INVALID_TERMINAL_SIZE']


def validate_terminal_layout(mod_rza):
    """
    Валидирует возможность построения внешнего вида терминала

    Returns:
        dict: {'success': bool, 'terminal_size': int|None, 'error': str|None}
    """
    components = mod_rza.mod_components.all()
    terminal_size, error = get_terminal_size_from_components(components)

    return {
        'success': error is None,
        'terminal_size': terminal_size,
        'error': error
    }