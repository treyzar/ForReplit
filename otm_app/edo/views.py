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
    search_fields = ['document_number', 'date', 'theme', 'recipient', 'executor__first_name', 'executor__last_name', 'note']
    ordering_fields = ['id', 'document_number', 'date', 'created_at']
    ordering = ['-id']
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_serializer_class(self):
        """Выбор сериализатора в зависимости от действия"""
        if self.action == 'list':
            return DocumentListSerializer
        elif self.action == 'create':
            return DocumentCreateSerializer
        elif self.action in ['update', 'partial_update']:
            # Для обновления используем специальный сериализатор
            return DocumentUpdateSerializer
        return DocumentSerializer

    def perform_create(self, serializer):
        """При создании документа автоматически устанавливаем создателя"""
        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        """При обновлении документа запрещаем изменение номера"""
        # document_number уже read_only в сериализаторе, но добавим дополнительную проверку
        if 'document_number' in self.request.data:
            raise ValidationError({
                'document_number': 'Изменение номера документа запрещено'
            })
        serializer.save()

    # Добавляем метод для ручной фильтрации
    def get_queryset(self):
        queryset = super().get_queryset()

        executor_id = self.request.query_params.get('executor')

        if executor_id:
            queryset = queryset.filter(executor_id=executor_id)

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

        search_value = request.query_params.get('search[value]', '')
        if search_value:
            queryset = queryset.filter(
                models.Q(document_number__icontains=search_value) |
                models.Q(theme__icontains=search_value) |
                models.Q(recipient__icontains=search_value) |
                models.Q(executor__first_name__icontains=search_value) |
                models.Q(executor__last_name__icontains=search_value) |
                models.Q(note__icontains=search_value)
            )

        # Обработка сортировки DataTables
        order_column_index = request.query_params.get('order[0][column]')
        order_direction = request.query_params.get('order[0][dir]', 'asc')

        # Проверяем, есть ли вообще параметры сортировки от DataTables
        # Если их нет (первая загрузка) или order_column_index равен None - используем сортировку по -id
        if order_column_index is not None and draw is not None:
            try:
                column_index = int(order_column_index)

                # Маппинг индексов колонок к полям модели
                column_mapping = {
                    0: 'document_number',  # Номер документа
                    1: 'date',  # Дата
                    2: 'recipient',  # Получатель
                    3: 'theme',  # Тема
                    4: 'executor__last_name',  # Исполнитель (сортировка по фамилии)
                    5: 'note',
                }

                if column_index in column_mapping:
                    field_name = column_mapping[column_index]

                    # Добавляем префикс для убывающей сортировки
                    if order_direction == 'desc':
                        field_name = f'-{field_name}'

                    # Применяем сортировку
                    queryset = queryset.order_by(field_name)

                    # Для исполнителя добавляем дополнительную сортировку по имени
                    if column_index == 4:
                        if order_direction == 'desc':
                            queryset = queryset.order_by('-executor__last_name', '-executor__first_name')
                        else:
                            queryset = queryset.order_by('executor__last_name', 'executor__first_name')
                else:
                    # Если индекс колонки не найден, используем сортировку по умолчанию
                    queryset = queryset.order_by('-id')
            except (ValueError, KeyError):
                # Если произошла ошибка, используем сортировку по умолчанию (-id)
                queryset = queryset.order_by('-id')
        else:
            # Если сортировка не указана или это первая загрузка, используем сортировку по умолчанию (-id)
            queryset = queryset.order_by('-id')

        total = queryset.count()
        page_qs = queryset[start:start + length]
        serializer = self.get_serializer(page_qs, many=True)

        if draw is not None:
            return Response({
                'draw': int(draw),
                'recordsTotal': total,
                'recordsFiltered': total,
                'data': serializer.data
            })

        # если это обычный DRF-list без DataTables
        return super().list(request, *args, **kwargs)

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        """Получение истории изменений документа"""
        document = self.get_object()

        # Получаем историю документа
        document_history = document.history.all().order_by('-history_date')

        # Получаем историю файлов для этого документа
        file_history = DocumentFile.history.filter(document=document.id).order_by('-history_date')

        # Объединяем и сортируем историю
        all_history = []

        def get_user_name(user):
            if not user:
                return 'Система'
            full = user.get_full_name().strip()
            return full or f"{user.first_name} {user.last_name}".strip() or 'Система'

        # Обрабатываем историю документа
        for i, record in enumerate(document_history):
            user = record.history_user
            history_entry = {
                'id': f'doc_{record.history_id}',
                'type': 'document',
                'history_type': record.history_type,
                'history_date': record.history_date,
                'history_user': get_user_name(user),
                'history_user_id': user.id if user else None,
                'changes': []
            }

            # Определяем изменения для документа
            if record.history_type == '+':
                history_entry['action'] = 'Документ создан'
            elif record.history_type == '-':
                history_entry['action'] = 'Документ удален'
            elif record.history_type == '~':
                history_entry['action'] = 'Документ изменен'

                # Сравниваем с предыдущей версией
                if i < len(document_history) - 1:
                    prev_record = document_history[i + 1]

                    # Отслеживаемые поля
                    tracked_fields = {
                        'date': 'Дата',
                        'recipient': 'Получатель',
                        'theme': 'Тема',
                        'executor_id': 'Исполнитель',
                        'note': 'Заметки'
                    }

                    for field, field_name in tracked_fields.items():
                        old_value = getattr(prev_record, field, None)
                        new_value = getattr(record, field, None)

                        # Специальная обработка для исполнителя
                        if field == 'executor_id':
                            if old_value != new_value:
                                # Получаем имена пользователей
                                old_executor = User.objects.filter(id=old_value).first() if old_value else None
                                new_executor = User.objects.filter(id=new_value).first() if new_value else None

                                old_display = f"{old_executor.last_name} {old_executor.first_name}" if old_executor else "Не указан"
                                new_display = f"{new_executor.last_name} {new_executor.first_name}" if new_executor else "Не указан"

                                history_entry['changes'].append({
                                    'field': field_name,
                                    'old': old_display,
                                    'new': new_display
                                })
                        elif old_value != new_value:
                            # Обработка поля заметок
                            if field == 'note':
                                old_display = old_value if old_value else "Пусто"
                                new_display = new_value if new_value else "Пусто"
                            else:
                                old_display = str(old_value) if old_value is not None else "Не указано"
                                new_display = str(new_value) if new_value is not None else "Не указано"

                            history_entry['changes'].append({
                                'field': field_name,
                                'old': old_display,
                                'new': new_display
                            })

            all_history.append(history_entry)

        # Обрабатываем историю файлов
        for record in file_history:
            user = record.history_user
            history_entry = {
                'id': f'file_{record.history_id}',
                'type': 'file',
                'history_type': record.history_type,
                'history_date': record.history_date,
                'history_user': get_user_name(user),
                'history_user_id': user.id if user else None,
                'file_name': record.file_name,
                'file_size': record.file_size,
                'changes': []
            }

            if record.history_type == '+':
                history_entry['action'] = f'Файл "{record.file_name}" добавлен'
            elif record.history_type == '-':
                history_entry['action'] = f'Файл "{record.file_name}" удален'

            all_history.append(history_entry)

        # Сортируем всю историю по дате
        all_history.sort(key=lambda x: x['history_date'], reverse=True)

        return Response(all_history)


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet для просмотра пользователей (только для чтения)"""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None
    filter_backends = [filters.SearchFilter]
    search_fields = ['username', 'first_name', 'last_name', 'email']

    def get_queryset(self):
        qs = super().get_queryset()
        # Отбираем тех исполнителей, у кого есть хоть один документ
        if self.request.query_params.get('executor_only') in ['1', 'true', 'True']:
            qs = qs.filter(executed_documents__isnull=False)

        # Аннотируем число документов
        qs = qs.annotate(num_documents=models.Count('executed_documents')).distinct()
        return qs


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
