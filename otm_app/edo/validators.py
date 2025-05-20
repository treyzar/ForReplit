import os
from django.core.exceptions import ValidationError


def validate_file_type(file):
    """Валидация типа файла по расширению"""
    # Список разрешенных расширений файлов
    allowed_extensions = [
        'pdf',  # PDF
        'doc', 'docx',  # Word
        'xls', 'xlsx',  # Excel
        'ppt', 'pptx',  # PowerPoint
        'zip', 'rar',  # Архивы
        'txt',  # Текст
        'jpg', 'jpeg', 'png', 'gif'  # Изображения
    ]

    # Получение расширения файла
    ext = os.path.splitext(file.name)[1][1:].lower()

    if ext not in allowed_extensions:
        raise ValidationError(
            f'Неподдерживаемый тип файла: {ext}. '
            f'Разрешены только: {", ".join(allowed_extensions)}'
        )


def validate_file_size(file):
    """Валидация размера файла (максимум 10 МБ)"""
    max_size = 10 * 1024 * 1024  # 10 МБ в байтах

    if file.size > max_size:
        raise ValidationError(f'Размер файла не должен превышать 10 МБ')