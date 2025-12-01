from rest_framework import serializers
from .models import *
from users.models import User
from users.serializers import UserSerializer
from django.urls import reverse
from .models import Template


class DocumentFileSerializer(serializers.ModelSerializer):
    """Сериализатор для файлов документов"""

    class Meta:
        model = DocumentFile
        fields = ['id', 'file', 'file_name', 'file_type', 'file_size', 'uploaded_at']
        read_only_fields = ['file_name', 'file_type', 'file_size', 'uploaded_at']


class DocumentSerializer(serializers.ModelSerializer):
    """Сериализатор для документов"""
    executor = UserSerializer(read_only=True)
    executor_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='executor',
        write_only=True
    )
    # created_by = UserSerializer(read_only=True)
    files = DocumentFileSerializer(many=True, read_only=True)

    class Meta:
        model = Document
        fields = ['id', 'document_number', 'date', 'recipient', 'theme', 'executor',
                  'executor_id', 'files', 'updated_at', 'note'
                  ]
        read_only_fields = ['updated_at', 'created_by', 'document_number']


class DocumentCreateSerializer(serializers.ModelSerializer):
    """Сериализатор для создания документов с возможностью загрузки файлов"""
    files = serializers.ListField(
        child=serializers.FileField(),
        required=False,
        write_only=True,
        allow_empty=True
    )

    class Meta:
        model = Document
        fields = ['date', 'recipient', 'theme', 'executor', 'files', 'document_number', 'note']
        read_only_fields = ['document_number']

    def create(self, validated_data):
        print(f"VALIDATED_DATA: {validated_data}")
        files_data = validated_data.pop('files', [])
        # Получаем создателя документа из контекста
        # validated_data['created_by'] = self.context['request'].user

        # Создаем документ - номер будет сгенерирован автоматически в модели
        document = Document.objects.create(**validated_data)

        # Создаем файлы документа только если они есть
        for file_data in files_data:
            # Дополнительная проверка на валидность файла
            if file_data and hasattr(file_data, 'name') and file_data.name:
                DocumentFile.objects.create(document=document, file=file_data)

        return document

    def validate_files(self, value):
        """Дополнительная валидация файлов"""
        if not value:
            return []  # Возвращаем пустой список, если файлы не предоставлены

        # Фильтруем только валидные файлы
        valid_files = []
        for file in value:
            if file and hasattr(file, 'name') and file.name and hasattr(file, 'size') and file.size > 0:
                valid_files.append(file)

        return valid_files

    def validate_note(self, value):
        """Валидация поля заметок"""
        # Обрезаем лишние пробелы
        if value:
            value = value.strip()
            # Если после обрезки пробелов строка пустая, возвращаем None
            if not value:
                return None
        return value


class DocumentUpdateSerializer(serializers.ModelSerializer):
    """Сериализатор для обновления документов"""
    executor_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='executor',
        write_only=True
    )

    class Meta:
        model = Document
        fields = ['date', 'recipient', 'theme', 'executor_id', 'document_number', 'note']
        read_only_fields = ['document_number']

    def validate_note(self, value):
        """Валидация поля заметок"""
        # Обрезаем лишние пробелы
        if value:
            value = value.strip()
            # Если после обрезки пробелов строка пустая, возвращаем None
            if not value:
                return None
        return value


class DocumentListSerializer(serializers.ModelSerializer):
    """Упрощенный сериализатор для списка документов"""
    executor = serializers.StringRelatedField()

    # created_by = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = ['id', 'document_number', 'date', 'recipient', 'theme', 'executor', 'note']

    def get_created_by(self, obj):
        """Возвращаем только ID создателя для проверки прав"""
        return {
            'id': obj.created_by.id,
            'username': obj.created_by.username
        }


class DocumentDetailSerializer(serializers.ModelSerializer):
    executor = UserSerializer(read_only=True)
    files = DocumentFileSerializer(many=True, read_only=True)
    links = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            'id', 'document_number', 'date', 'recipient', 'theme',
            'executor', 'note', 'files', 'links',
        ]
        read_only_fields = fields

    def get_links(self, obj):
        request = self.context.get('request')
        def abs(url_name):
            url = reverse(url_name, kwargs={'pk': obj.pk})
            return request.build_absolute_uri(url) if request else url

        return {
            'self':    abs('document-detail'),
            'history': abs('document-history'),
            'files':   abs('document-files'),
        }

class TemplateSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    has_docx = serializers.SerializerMethodField()
    docx_url = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Template
        fields = [
            "id",
            "title",
            "type",
            "is_public",
            "owner",
            "schema_json",
            "has_docx",
            "docx_url",
            "download_url",
            "version",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_has_docx(self, obj):
        return bool(obj.docx_file)

    def get_docx_url(self, obj):
        if not obj.docx_file:
            return None
        request = self.context.get("request")
        url = obj.docx_file.url
        return request.build_absolute_uri(url) if request else url

    def get_download_url(self, obj):
        # Если позже сделаете отдельный action download — верните его URL.
        # Пока отдадим прямую ссылку на файл.
        return self.get_docx_url(obj)

class TemplateWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Template
        fields = ["id", "title", "type", "is_public", "schema_json", "docx_file"]

    def validate(self, data):
        instance: Template | None = getattr(self, "instance", None)
        t = data.get("type", instance.type if instance else None)
        schema_json = data.get("schema_json", instance.schema_json if instance else None)
        docx_file   = data.get("docx_file",   instance.docx_file   if instance else None)

        if t not in (Template.CANVAS, Template.DOCX):
            raise serializers.ValidationError({"type": "Use 'canvas' or 'docx'."})

        # Нельзя менять тип у существующей записи
        if instance and "type" in self.initial_data and self.initial_data["type"] != instance.type:
            raise serializers.ValidationError({"type": "Changing type is not allowed."})

        if t == Template.CANVAS:
            if not schema_json:
                raise serializers.ValidationError({"schema_json": "Required for type='canvas'."})
            if "docx_file" in self.initial_data and self.initial_data.get("docx_file"):
                raise serializers.ValidationError({"docx_file": "Must be empty for type='canvas'."})

        if t == Template.DOCX:
            if not (docx_file or ("docx_file" in self.initial_data)):
                raise serializers.ValidationError({"docx_file": "Required for type='docx'."})
            # if "schema_json" in self.initial_data and self.initial_data.get("schema_json"):
            #     raise serializers.ValidationError({"schema_json": "Must be empty for type='docx'."})

        request = self.context.get("request")
        if data.get("is_public") is True and not (request and request.user and request.user.is_staff):
            raise serializers.ValidationError({"is_public": "Only staff can set public."})

        return data

    def create(self, validated_data):
        request = self.context.get("request")
        owner = request.user if request and request.user.is_authenticated else None
        return Template.objects.create(owner=owner, **validated_data)

    def update(self, instance, validated_data):
        return super().update(instance, validated_data)
