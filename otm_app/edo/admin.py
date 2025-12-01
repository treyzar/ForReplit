# admin.py
from django.contrib import admin
from .models import *


class DocumentFileInline(admin.TabularInline):
    """Инлайн для файлов документов"""
    model = DocumentFile
    extra = 1
    readonly_fields = ['file_name', 'file_type', 'file_size', 'uploaded_at']


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    """Административный интерфейс для документов"""
    list_display = ['id', 'document_number', 'date', 'recipient', 'theme', 'executor', 'created_by', 'created_at', 'note']
    list_filter = ['date', 'executor', 'created_by']
    search_fields = ['document_number', 'recipient', 'theme']
    readonly_fields = ['created_at', 'updated_at']
    date_hierarchy = 'date'
    inlines = [DocumentFileInline]

    def save_model(self, request, obj, form, change):
        """Установка пользователя при создании документа из админки"""
        if not change:  # Если создается новый объект
            obj.created_by = request.user
@admin.register(DocumentFile)
class DocumentFileAdmin(admin.ModelAdmin):
    """Административный интерфейс для файлов документов"""
    list_display = ['file_name', 'document', 'file_type', 'file_size', 'uploaded_at']
    list_filter = ['file_type', 'uploaded_at', 'document']
    search_fields = ['file_name', 'document__document_number']
    readonly_fields = ['file_name', 'file_type', 'file_size', 'uploaded_at']


@admin.register(Template)
class TemplateAdmin(admin.ModelAdmin):
    list_display = ("title", "type", "is_public", "owner", "version", "updated_at")
    list_filter = ("type", "is_public")
    search_fields = ("title",)
    raw_id_fields = ("owner",)  # чтобы не грузить выпадашку со всеми пользователями
    readonly_fields = ("created_at", "updated_at")
    fields = ("title", "type", "is_public", "owner",
              "schema_json", "docx_file",
              "version", "created_at", "updated_at")

    def save_model(self, request, obj, form, change):
        # при создании — автоматически проставим владельца, если он не выбран
        if not change and not obj.owner:
            obj.owner = request.user
        super().save_model(request, obj, form, change)




