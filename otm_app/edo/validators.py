import os
from django.core.exceptions import ValidationError


def validate_file_type(file):
    """Валидация типа файла по расширению"""
    # Проверяем, что файл существует и имеет имя
    if not file or not hasattr(file, 'name') or not file.name:
        return  # Пропускаем валидацию для пустых файлов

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
    # Проверяем, что файл существует и имеет размер
    if not file or not hasattr(file, 'size'):
        return  # Пропускаем валидацию для пустых файлов

    max_size = 10 * 1024 * 1024  # 10 МБ в байтах

    if file.size > max_size:
        raise ValidationError(f'Размер файла не должен превышать 10 МБ')