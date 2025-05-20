import os
import mimetypes
from urllib.parse import quote

from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.core.exceptions import PermissionDenied, ValidationError
from django.contrib.auth import get_user_model

from rest_framework import viewsets, permissions, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .models import *
from .serializers import *
from users.serializers import UserSerializer

User = get_user_model()


# Разрешения
class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    Пользовательское решение, которое позволяет только владельцам объекта редактировать его.
    """
    def has_object_permission(self, request, view, obj):
        # Разрешения на чтение разрешены для любого запроса
        if request.method in permissions.SAFE_METHODS:
            return True

        # Разрешения на запись только владельцу
        return obj.created_by == request.user


# Пагинатор
class DocumentPagination(PageNumberPagination):
    """Пагинатор для документов"""
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100


# API ViewSets
class DocumentViewSet(viewsets.ModelViewSet):
    """ViewSet для работы с документами через API"""
    queryset = Document.objects.all().select_related('executor', 'created_by')
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    pagination_class = DocumentPagination
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['document_number', 'theme', 'recipient']
    ordering_fields = ['document_number', 'date', 'created_at']
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_serializer_class(self):
        """Выбор сериализатора в зависимости от действия"""
        if self.action == 'list':
            return DocumentListSerializer
        elif self.action == 'create':
            return DocumentCreateSerializer
        return DocumentSerializer

    def perform_create(self, serializer):
        """При создании документа автоматически устанавливаем создателя"""
        serializer.save(created_by=self.request.user)

    # Добавляем метод для ручной фильтрации
    def get_queryset(self):
        queryset = super().get_queryset()

        # Ручная фильтрация по параметрам запроса
        document_number = self.request.query_params.get('document_number')
        date = self.request.query_params.get('date')
        executor_id = self.request.query_params.get('executor')
        recipient = self.request.query_params.get('recipient')

        if document_number:
            queryset = queryset.filter(document_number=document_number)
        if date:
            queryset = queryset.filter(date=date)
        if executor_id:
            queryset = queryset.filter(executor_id=executor_id)
        if recipient:
            queryset = queryset.filter(recipient__icontains=recipient)

        return queryset

    @action(detail=True, methods=['post'])
    def upload_files(self, request, pk=None):
        """Загрузка файлов для документа"""
        document = self.get_object()
        files = request.FILES.getlist('files')

        if not files:
            return Response(
                {'error': 'Не предоставлены файлы'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Максимальный размер файла (10 МБ)
        max_size = 10 * 1024 * 1024
        # Проверяем все файлы на размер
        oversized_files = [f.name for f in files if f.size > max_size]

        if oversized_files:
            return Response(
                {
                    'error': 'Превышен максимальный размер файла',
                    'files': oversized_files,
                    'max_size': '10 МБ'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        file_instances = []
        errors = []

        for file in files:
            try:
                instance = DocumentFile.objects.create(document=document, file=file)
                file_instances.append(instance)
            except ValidationError as e:
                errors.append({
                    'file': file.name,
                    'error': str(e)
                })

        # Если были ошибки валидации, но некоторые файлы удалось загрузить
        if errors and file_instances:
            return Response({
                'success': True,
                'message': 'Некоторые файлы были загружены с ошибками',
                'files': DocumentFileSerializer(file_instances, many=True).data,
                'errors': errors
            }, status=status.HTTP_207_MULTI_STATUS)
        # Если были только ошибки
        elif errors:
            return Response({
                'success': False,
                'message': 'Ни один файл не был загружен',
                'errors': errors
            }, status=status.HTTP_400_BAD_REQUEST)

        # Если всё прошло успешно
        serializer = DocumentFileSerializer(file_instances, many=True)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def files(self, request, pk=None):
        """Получение списка файлов документа"""
        document = self.get_object()
        files = document.files.all()
        serializer = DocumentFileSerializer(files, many=True)
        return Response(serializer.data)

    def list(self, request, *args, **kwargs):
        """Адаптированная версия list для поддержки DataTables"""
        queryset = self.filter_queryset(self.get_queryset())

        # Получаем параметры DataTables, если они есть
        draw = request.query_params.get('draw')
        start = int(request.query_params.get('start', 0))
        length = int(request.query_params.get('length', 10))

        # Сохраняем общее количество записей до фильтрации
        total_records = queryset.count()

        # Обрабатываем поиск
        search_value = request.query_params.get('search[value]', '')
        if search_value:
            queryset = queryset.filter(
                models.Q(document_number__icontains=search_value) |
                models.Q(theme__icontains=search_value) |
                models.Q(recipient__icontains=search_value)
            )

        # Сохраняем количество записей после фильтрации
        total_records_filtered = queryset.count()

        # Обрабатываем сортировку
        order_column_index = request.query_params.get('order[0][column]', '')
        order_direction = request.query_params.get('order[0][dir]', 'asc')

        if order_column_index:
            column_name = request.query_params.get(f'columns[{order_column_index}][data]', 'document_number')
            if order_direction == 'desc':
                column_name = f'-{column_name}'
            queryset = queryset.order_by(column_name)

        # Применяем пагинацию
        queryset = queryset[start:start + length]

        # Сериализуем данные
        serializer = self.get_serializer(queryset, many=True)

        # Формируем ответ в формате, ожидаемом DataTables
        if draw:
            response_data = {
                'draw': int(draw),
                'recordsTotal': total_records,
                'recordsFiltered': total_records_filtered,
                'data': serializer.data
            }
        else:
            # Для обычного API запроса без DataTables
            page = self.paginate_queryset(queryset)
            if page is not None:
                serializer = self.get_serializer(page, many=True)
                return self.get_paginated_response(serializer.data)
            response_data = serializer.data

        return Response(response_data)


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet для просмотра пользователей (только для чтения)"""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [filters.SearchFilter]
    search_fields = ['username', 'first_name', 'last_name', 'email']


class DocumentFileViewSet(viewsets.ModelViewSet):
    """ViewSet для работы с файлами документов"""
    queryset = DocumentFile.objects.all()
    serializer_class = DocumentFileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        """Фильтруем файлы по документу, если указан параметр document_id"""
        queryset = super().get_queryset()
        document_id = self.request.query_params.get('document_id')
        if document_id:
            queryset = queryset.filter(document_id=document_id)
        return queryset

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        """Скачивание файла"""
        document_file = self.get_object()
        file_handle = document_file.file.open()

        # Определяем тип файла
        file_path = document_file.file.path
        content_type, encoding = mimetypes.guess_type(file_path)
        if content_type is None:
            content_type = 'application/octet-stream'

        # Получаем оригинальное имя файла
        original_filename = os.path.basename(document_file.file.name)

        # Используем поле file_name, если оно заполнено
        if document_file.file_name:
            original_filename = document_file.file_name

        # Создаем HTTP-ответ с файлом
        response = HttpResponse(file_handle, content_type=content_type)

        # Кодирование имени файла для разных браузеров
        # Для IE и Edge
        response['Content-Disposition'] = f'attachment; filename="{quote(original_filename)}"'

        # Для современных браузеров (Firefox, Chrome) используем RFC 5987
        response['Content-Disposition'] += f"; filename*=UTF-8''{quote(original_filename)}"

        return response


# HTML Views
@login_required
@ensure_csrf_cookie
def documents_list(request):
    """Отображение списка документов"""
    return render(request, 'documents/documents_list.html')


@login_required
def document_detail(request, pk):
    """Детальная информация о документе"""
    document = get_object_or_404(Document, pk=pk)
    return render(request, 'documents/document_detail.html', {'document': document})


@login_required
def document_delete(request, pk):
    """Удаление документа"""
    document = get_object_or_404(Document, pk=pk)

    # Проверка прав доступа
    if document.created_by != request.user:
        messages.error(request, 'У вас нет прав для удаления этого документа')
        return redirect('documents')

    if request.method == 'POST':
        document_number = document.document_number
        document.delete()
        messages.success(request, f'Документ {document_number} успешно удален')
        return redirect('documents')

    return render(request, 'documents/document_confirm_delete.html', {'document': document})
