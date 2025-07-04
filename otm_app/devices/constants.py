# Габариты терминалов и соответствующие им компоненты
TERMINAL_SIZES = {
    1: {
        'slots': 6,
        'name': 'DB28',
        'component_name': 'DB28 (Блок шины)',
        # 'width_mm': 280,  # примерные размеры, изменить!!!
        # 'height_mm': 200
    },
    2: {
        'slots': 9,
        'name': 'DB42',
        'component_name': 'DB42 (Блок шины)',
        # 'width_mm': 420,
        # 'height_mm': 200
    },
    3: {
        'slots': 15,
        'name': 'DB63',
        'component_name': 'DB63 (Блок шины)',
        # 'width_mm': 630,
        # 'height_mm': 200
    },
    4: {
        'slots': 20,
        'name': 'DB84',
        'component_name': 'DB84 (Блок шины)',
        # 'width_mm': 840,
        # 'height_mm': 200
    }
}

# Сообщения об ошибках
ERROR_MESSAGES = {
    'NO_TERMINAL_SIZE': 'Невозможно сформировать внешний вид терминала. Пожалуйста, выберите габарит терминала',
    'NO_OUTLINE': 'Нет контура для сборки терминала. Обратитесь к администратору.',
    'INVALID_TERMINAL_SIZE': 'Неподдерживаемый габарит терминала',
}

# Приоритеты размещения компонентов
COMPONENT_PRIORITIES = {
    'Блок процессора 6-35 кВ': {'priority': 1, 'fixed_slot': 1, 'required': True, 'slots_width': 1},
    'Блок процессора 110 кВ': {'priority': 1, 'fixed_slot': 1, 'required': True, 'slots_width': 1},
    'Блок питания': {'priority': 2, 'fixed_slot': 2, 'required': True, 'slots_width': 1},
    'Блок аналоговых входов': {'priority': 3, 'required': False, 'slots_width': 1},
    'Блок комбинированный': {'priority': 4, 'required': False, 'slots_width': 1},
    'Блок дискретных входов': {'priority': 5, 'required': False, 'slots_width': 1},
    'Блок дискретных выходов': {'priority': 6, 'required': False, 'slots_width': 1},
    'Блок миллиамперных входов': {'priority': 7, 'required': False, 'slots_width': 1},
}

# Типы компонентов, определяющие габарит
SIZE_DETERMINING_COMPONENTS = [
    'DB28 (Блок шины)',
    'DB42 (Блок шины)',
    'DB63 (Блок шины)',
    'DB84 (Блок шины)'
]

# Параметры размещения компонентов на терминале
TERMINAL_LAYOUT_PARAMS = {
    1: {  # DB28
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 6,
        'name': 'Вид сзади_28HP (Vybrid_v2).jpg'
    },
    2: {  # DB42
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 7,
        'name': 'Вид сзади_42HP.jpg'
    },
    3: {  # DB63
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 8,
        'name': 'Вид сзади_63HP.jpg'
    },
    4: {  # DB84
        'offset_x': 620,
        'offset_y': 54,
        'spacing': 9,
        'name': 'Вид сзади_84HP.jpg'
    }
}

# Стандартная ширина компонентов (в пикселях)
# Это приблизительные значения, реальные берутся из изображений
COMPONENT_STANDARD_WIDTH = {
    'cpu': 465,  # Ширина блока процессора
    'psu': 249,  # Ширина блока питания
    'standard': 402,  # Стандартная ширина других блоков
}

