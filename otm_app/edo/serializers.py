from rest_framework import serializers
from .models import *
from users.models import User
from users.serializers import UserSerializer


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
    created_by = UserSerializer(read_only=True)
    files = DocumentFileSerializer(many=True, read_only=True)

    class Meta:
        model = Document
        fields = ['id', 'document_number', 'date', 'recipient', 'theme', 'executor',
                  'executor_id',  'created_by', 'files', 'created_at', 'updated_at'
                  ]
        read_only_fields = ['created_at', 'updated_at', 'created_by']


class DocumentCreateSerializer(serializers.ModelSerializer):
    """Сериализатор для создания документов с возможностью загрузки файлов"""
    files = serializers.ListField(
        child=serializers.FileField(),
        required=False,
        write_only=True
    )

    class Meta:
        model = Document
        fields = ['document_number', 'date', 'recipient', 'theme', 'executor', 'files']

    def create(self, validated_data):
        files_data = validated_data.pop('files', [])
        # Получаем создателя документа из контекста
        validated_data['created_by'] = self.context['request'].user
        document = Document.objects.create(**validated_data)

        # Создаем файлы документа
        for file_data in files_data:
            DocumentFile.objects.create(document=document, file=file_data)

        return document


class DocumentListSerializer(serializers.ModelSerializer):
    """Упрощенный сериализатор для списка документов"""
    executor = serializers.StringRelatedField()

    class Meta:
        model = Document
        fields = ['id', 'document_number', 'date', 'recipient', 'theme', 'executor']