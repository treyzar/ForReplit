# Габариты терминалов (только определяющие компоненты)
TERMINAL_SIZES = {
    1: {
        'name': 'DB28',
        'component_name': 'DB28 (Блок шины)',
        'description': 'Габарит 28HP'
    },
    2: {
        'name': 'DB42',
        'component_name': 'DB42 (Блок шины)',
        'description': 'Габарит 42HP'
    },
    3: {
        'name': 'DB63',
        'component_name': 'DB63 (Блок шины)',
        'description': 'Габарит 63HP'
    },
    4: {
        'name': 'DB84',
        'component_name': 'DB84 (Блок шины)',
        'description': 'Габарит 84HP'
    }
}

# Параметры размещения компонентов (из Flask приложения)
TERMINAL_LAYOUT_PARAMS = {
    1: {  # DB28
        'offset_x': 620,      # Отступ от левого края контура (в пикселях)
        'offset_y': 54,       # Отступ от верхнего края контура
        'spacing': 6,         # Расстояние между компонентами в пикселях
        'outline_image': 'Вид сзади_28HP (Vybrid_v2).jpg'
    },
    2: {  # DB42
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 7,
        'outline_image': 'Вид сзади_42HP.jpg'
    },
    3: {  # DB63
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 8,
        'outline_image': 'Вид сзади_63HP.jpg'
    },
    4: {  # DB84
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 9,
        'outline_image': 'Вид сзади_84HP.jpg'
    }
}

# Приоритеты размещения компонентов
COMPONENT_PRIORITIES = {
    'Блок процессора 6-35 кВ': {'priority': 1, 'required': False},
    'Блок процессора 110 кВ': {'priority': 1, 'required': False},
    'Блок питания': {'priority': 2, 'required': True},
    'Блок аналоговых входов': {'priority': 3, 'required': False},
    'Блок комбинированный': {'priority': 4, 'required': False},
    'Блок дискретных входов': {'priority': 5, 'required': False},
    'Блок дискретных выходов': {'priority': 6, 'required': False},
    'Блок миллиамперных входов': {'priority': 7, 'required': False},
}

# Группы взаимоисключающих компонентов
MUTUALLY_EXCLUSIVE_COMPONENTS = {
    'processor_blocks': {
        'types': ['Блок процессора 6-35 кВ', 'Блок процессора 110 кВ'],
        'required': True,  # Один из группы обязателен
        'max_count': 1,    # Максимум один компонент из группы
        'description': 'блок процессора (6-35 кВ или 110 кВ)'
    }
}

# Сообщения об ошибках
ERROR_MESSAGES = {
    'NO_TERMINAL_SIZE': 'Невозможно сформировать внешний вид терминала. Пожалуйста, выберите габарит терминала',
    'NO_OUTLINE': 'Нет контура для сборки терминала. Обратитесь к администратору.',
    'INVALID_TERMINAL_SIZE': 'Неподдерживаемый габарит терминала',
    'NO_COMPONENTS': 'Нет компонентов для размещения',
    'MISSING_COMPONENT_DIMENSIONS': 'У некоторых компонентов не указаны размеры',
    'MISSING_COMPONENT_IMAGE': 'Отсутствует изображение компонента',
    'MISSING_COMPONENT_OUTLINE': 'Отсутствует контур (outline) для габаритного компонента',
    'COMPONENT_TOO_LARGE': 'Компонент не помещается в габарит терминала',
    'REQUIRED_GROUP_MISSING': 'Отсутствует обязательная группа компонентов: {group_name}',
    'REQUIRED_GROUP_TOO_MANY': 'Слишком много компонентов в группе "{group_name}". Максимум: {max_count}',
    'MUTUALLY_EXCLUSIVE_COMPONENTS': 'Нельзя использовать одновременно: {component1} и {component2}',
}

# Типы компонентов, определяющие габарит
SIZE_DETERMINING_COMPONENTS = [
    'DB28 (Блок шины)',
    'DB42 (Блок шины)',
    'DB63 (Блок шины)',
    'DB84 (Блок шины)'
]

# Настройки генерации изображений
IMAGE_GENERATION_SETTINGS = {
    'output_format': 'PNG',  # PNG для качества
    'quality': 95,           # Качество для JPEG (если потребуется)
    'background_color': (255, 255, 255, 0),  # Прозрачный фон (RGBA)
    'max_image_size': (2000, 1500),          # Максимальный размер итогового изображения
    'component_label_font_size': 12,         # Размер шрифта для подписей
    'component_label_color': (0, 0, 0, 255), # Цвет подписей (черный)
}

# Настройки для интерактивности на фронтенде
FRONTEND_SETTINGS = {
    'hover_highlight_color': '#ff6b35',  # Цвет подсветки при hover
    'selected_component_color': '#007bff', # Цвет выбранного компонента
    'component_tooltip_delay': 300,      # Задержка появления тултипа (мс)
}
