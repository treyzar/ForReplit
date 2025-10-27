from rest_framework import serializers
from .models import *
from users.models import User
from users.serializers import UserSerializer
from django.urls import reverse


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
