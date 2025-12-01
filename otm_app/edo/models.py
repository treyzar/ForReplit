from django.db import models, transaction
from django.db.models import Max
from users.models import User
from django.urls import reverse
from .validators import validate_file_type, validate_file_size
from datetime import datetime
from django.conf import settings
from simple_history.models import HistoricalRecords

import re


class Document(models.Model):
    """Модель для хранения информации о документах"""
    document_number = models.CharField(max_length=20, db_index=True, verbose_name='Номер документа')
    date = models.DateField(verbose_name='Дата')
    recipient = models.CharField(max_length=255, verbose_name='Получатель')
    theme = models.CharField(max_length=255, verbose_name='Тема')
    executor = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='executed_documents',
        verbose_name='Исполнитель'
    )

    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Дата обновления')
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_documents',
        verbose_name='Создан пользователем',
        null = True,
        blank = True,
    )

    history = HistoricalRecords(
        excluded_fields=['created_at', 'updated_at'],
        verbose_name='История изменений'
    )
    note = models.TextField(blank=True, null=True, verbose_name="Заметки")

    class Meta:
        db_table = 'Document'
        verbose_name = 'Документ'
        verbose_name_plural = 'Документы'
        ordering = ['-id']

    def __str__(self):
        return f"{self.document_number} - {self.theme}"

    def get_absolute_url(self):
        """Получение прямой ссылки на конкретный объект модели"""
        return reverse('document-detail', kwargs={'pk': self.pk})

    def save(self, *args, **kwargs):
        """Переопределяем save для автоматической генерации номера"""
        if not self.document_number:
            self.document_number = self.generate_document_number()
        super().save(*args, **kwargs)

    @classmethod
    def generate_document_number(cls):
        """Генерация номера документа в формате М[месяц]-[номер]"""
        with transaction.atomic():
            # Получаем последний созданный документ
            last_document = cls.objects.order_by('-id').first()

            # Если документов нет, начинаем с 1
            if not last_document:
                new_sequence = 1
            else:
                # Извлекаем число из номера последнего документа
                # Паттерн учитывает различные форматы номеров
                pattern = re.compile(r'М\d{2}-(\d+)')
                match = pattern.match(last_document.document_number)

                if match:
                    last_sequence = int(match.group(1))
                    new_sequence = last_sequence + 1
                else:
                    # Если не удалось извлечь номер, берем максимальный из всех
                    max_sequence = 0
                    for doc in cls.objects.order_by('-id'):
                        match = pattern.match(doc.document_number)
                        if match:
                            seq = int(match.group(1))
                            max_sequence = max(max_sequence, seq)
                    new_sequence = max_sequence + 1

            # Получаем текущий месяц
            current_month = datetime.now().strftime('%m')

            # Формируем номер документа
            document_number = f"М{current_month}-{new_sequence}"

            return document_number


class DocumentFile(models.Model):
    """Модель для хранения файлов, связанных с документами"""
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='files',
        verbose_name='Документ'
    )
    file = models.FileField(
        upload_to='documents/%Y/%m/%d/',
        verbose_name='Файл',
        validators=[validate_file_type, validate_file_size]
    )
    file_name = models.CharField(max_length=255, blank=True, verbose_name='Имя файла')
    file_type = models.CharField(max_length=100, blank=True, verbose_name='Тип файла')
    file_size = models.PositiveIntegerField(default=0, verbose_name='Размер файла')
    uploaded_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата загрузки')

    history = HistoricalRecords(
        excluded_fields=['file'],
        verbose_name='История изменений файлов'
    )

    class Meta:
        db_table = 'DocumentFile'
        verbose_name = 'Файл документа'
        verbose_name_plural = 'Файлы документов'

    def __str__(self):
        return f"{self.file_name} ({self.document.document_number})"

    def save(self, *args, **kwargs):
        if not self.file_name and self.file:
            self.file_name = self.file.name
        if self.file:
            self.file_type = self.file.name.split('.')[-1].lower()
            self.file_size = self.file.size
        super().save(*args, **kwargs)


class Template(models.Model):
    CANVAS = "canvas"
    DOCX = "docx"
    TYPE_CHOICES = [(CANVAS, "Canvas"), (DOCX, "DOCX")]

    title = models.CharField(max_length=200, db_index=True)
    type = models.CharField(max_length=16, choices=TYPE_CHOICES, db_index=True)

    is_public = models.BooleanField(default=False, db_index=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.CASCADE,
        related_name="templates",
        db_index=True,
    )

    schema_json = models.JSONField(null=True, blank=True)
    docx_file = models.FileField(upload_to="templates/docx/", null=True, blank=True)

    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["is_public", "owner"]),
            models.Index(fields=["type", "is_public"]),
        ]
        ordering = ["-updated_at", "id"]

    def __str__(self):
        return f"{self.title} ({self.type})"

    @staticmethod
    def queryset_public():
        return Template.objects.filter(is_public=True)

    @staticmethod
    def queryset_mine(user):
        return Template.objects.filter(owner=user)

    @staticmethod
    def queryset_available(user):
        if user and user.is_authenticated:
            return Template.queryset_public().union(Template.queryset_mine(user))
        return Template.queryset_public()
