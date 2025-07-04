from django.utils import timezone

from .constants import TERMINAL_SIZES


def generate_automatic_layout(components_data, terminal_size):
    """
    Генерирует автоматическую расстановку компонентов по слотам

    Args:
        components_data: список словарей с данными компонентов
        terminal_size: габарит терминала (1-4)

    Returns:
        dict: данные расстановки в формате layout_data
    """
    if terminal_size not in TERMINAL_SIZES:
        return {}

    max_slots = TERMINAL_SIZES[terminal_size]['slots']

    # Сортируем компоненты по приоритету
    sorted_components = sorted(
        components_data,
        key=lambda x: (x.get('priority_order', 100), x.get('name', ''))
    )

    # Инициализируем слоты
    slots = {}
    occupied_slots = set()

    # Размещаем компоненты
    for component in sorted_components:
        component_id = component['id']
        slots_width = component.get('slots_width', 1)
        fixed_slot = component.get('fixed_slot')

        if fixed_slot:
            # Размещаем в фиксированном слоте
            if fixed_slot <= max_slots and fixed_slot not in occupied_slots:
                # Проверяем, что хватает места для компонента
                can_place = True
                for i in range(slots_width):
                    if (fixed_slot + i) > max_slots or (fixed_slot + i) in occupied_slots:
                        can_place = False
                        break

                if can_place:
                    slots[str(fixed_slot)] = {
                        'component_id': component_id,
                        'slots_occupied': list(range(fixed_slot, fixed_slot + slots_width))
                    }
                    occupied_slots.update(range(fixed_slot, fixed_slot + slots_width))
        else:
            # Ищем первое свободное место
            for slot_num in range(1, max_slots + 1):
                if slot_num in occupied_slots:
                    continue

                # Проверяем, что хватает места для компонента
                can_place = True
                for i in range(slots_width):
                    if (slot_num + i) > max_slots or (slot_num + i) in occupied_slots:
                        can_place = False
                        break

                if can_place:
                    slots[str(slot_num)] = {
                        'component_id': component_id,
                        'slots_occupied': list(range(slot_num, slot_num + slots_width))
                    }
                    occupied_slots.update(range(slot_num, slot_num + slots_width))
                    break

    return {
        'terminal_size': terminal_size,
        'slots': slots,
        'generated_at': str(timezone.now()) if 'timezone' in globals() else None
    }
