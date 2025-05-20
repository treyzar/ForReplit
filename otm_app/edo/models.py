from django.db import models
from users.models import User
from django.urls import reverse
from .validators import validate_file_type, validate_file_size


class Document(models.Model):
    """Модель для хранения информации о документах"""
    document_number = models.CharField(max_length=20, unique=True, db_index=True, verbose_name='Номер документа')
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
        verbose_name='Создан пользователем'
    )

    class Meta:
        verbose_name = 'Документ'
        verbose_name_plural = 'Документы'
        ordering = ['-date', 'document_number']

    def __str__(self):
        return f"{self.document_number} - {self.theme}"

    def get_absolute_url(self):
        """Получение прямой ссылки на конкретный объект модели"""
        return reverse('document-detail', kwargs={'pk': self.pk})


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

    class Meta:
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
