// document_list.js

/**
 * @namespace EDO.list
 * @requires EDO.utils
 * @requires EDO.modal
 */
EDO.list = (function() {
    // Приватные переменные
    let table;
    const csrfToken = EDO.utils.getCsrfToken();

    /**
     * Инициализация таблицы документов
     */
    function init() {
        // Проверка, находимся ли мы на странице списка документов
        if (!isListPage()) return;

        // Инициализация модального окна с пользовательской конфигурацией
        EDO.modal.init({
            pageType: 'list', // Указываем, что это страница списка
            onDocumentCreated: function(data) {
                // Обновление таблицы после создания документа
                if (table) {
                    table.ajax.reload();
                }
            },
            onDocumentUpdated: function(data) {
                // Обновление таблицы после обновления документа
                if (table) {
                    table.ajax.reload();
                }
            }
        });

        // Получаем URL для языкового файла DataTables
        const langUrl = document.getElementById('edoDocumentListDatatableLang')?.dataset.url;

        // Проверяем, существует ли уже таблица
        if ($.fn.DataTable.isDataTable('#documents_table')) {
            $('#documents_table').DataTable().destroy();
        }

        // Инициализация DataTables
        table = $('#documents_table').DataTable({
            processing: true,
            serverSide: true,
            searchHighlight: true,
            ajax: {
                url: '/edo/api/documents/',
                type: 'GET',
                headers: {
                    'X-CSRFToken': csrfToken
                },
                dataSrc: function(json) {
                    console.log('Полученные данные документов:', json);

                    // Проверяем, есть ли у ответа свойство data (для формата DataTables)
                    // или свойство results (для REST-пагинации Django)
                    if (json.data) {
                        return json.data;
                    } else if (json.results) {
                        return json.results;
                    } else if (Array.isArray(json)) {
                        return json;
                    }
                    return [];
                }
            },
            columns: [
                {
                    data: 'document_number',
                    className: 'text-center',
                },
                {
                    data: 'date',
                    className: 'text-center',
                    render: function(data) {
                        return new Date(data).toLocaleDateString('ru-RU');
                    }
                },
                { data: 'recipient', className: 'text-center' },
                { data: 'theme', className: 'text-center' },
                { data: 'executor', className: 'text-center' },
                {
                    data: 'id',
                    className: 'text-center',
                    orderable: false,
                    searchable: false,
                    render: function(data, type, row) {
                        return `
                            <div class="btn-group" role="group">
                                <button type="button" class="btn btn-sm btn-outline-secondary edit-btn" data-id="${data}" title="Редактировать">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-sm btn-outline-secondary delete-btn" data-id="${data}" data-number="${row.document_number}" title="Удалить">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        `;
                    }
                }
            ],
            order: [
                [0, 'asc'],
            ],
            select: true,
            autoWidth: false,
            responsive: true,
            dom: "<'row mb-3'<'col-sm-12 col-md-6'l><'col-sm-12 col-md-6 d-flex justify-content-md-end'f>>" +
                 "<'row'<'col-sm-12'tr>>" +
                 "<'row mt-3'<'col-sm-12 col-md-5'i><'col-sm-12 col-md-7'p>>",
            "aLengthMenu": [[20, 50, 100, -1], [20, 50, 100, "Все"]],
            "iDisplayLength": 20,
            language: {
                url: langUrl,
                search: "",
                searchPlaceholder: "Поиск..."
            },
            initComplete: function (settings, json) {
                // Применяем стили к элементам управления DataTables
                $('.dataTables_filter input').addClass('form-control-sm');
                $('.dataTables_length select').addClass('form-select-sm');
            },
            drawCallback: function(settings) {
                var api = this.api();
                // Для плагина searchHighlight (если установлен jquery.highlight.js)
                if (api.search() && typeof $.fn.highlight === 'function') {
                    $(api.table().body()).unhighlight();
                    $(api.table().body()).highlight(api.search());
                }
            }
        });

        // Обработчик клика по строке таблицы для перехода на просмотр документа
        $('#documents_table tbody').on('click', 'tr', function(e) {
            // Проверяем, что клик был не по кнопкам действий
            if (!$(e.target).closest('.btn-group').length) {
                const data = table.row(this).data();
                if (data) {
                    window.location.href = `/edo/documents/${data.id}/`;
                }
            }
        });

        // Изменение курсора при наведении на строку таблицы
        $('#documents_table tbody').on('mouseenter', 'tr', function() {
            $(this).css('cursor', 'pointer');
        });

        // Инициализация обработчиков событий
        initEventHandlers();
    }

    /**
     * Инициализация обработчиков событий
     */
    function initEventHandlers() {
        // Обработчик клика по кнопке создания документа
        const createDocumentBtn = document.getElementById('create-document-btn');
        if (createDocumentBtn) {
            createDocumentBtn.addEventListener('click', function() {
                EDO.modal.openCreateModal();
            });
        }

        // Обработчик клика по кнопке редактирования
        $('#documents_table').on('click', '.edit-btn', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const documentId = $(this).data('id');
            EDO.modal.openEditModal(documentId);
        });

        // Обработчик клика по кнопке удаления
        $('#documents_table').on('click', '.delete-btn', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const documentId = $(this).data('id');
            const documentNumber = $(this).data('number');

            // Показываем модальное окно подтверждения
            showDeleteConfirmModal(documentId, documentNumber);
        });

        // Обработчик подтверждения удаления
        $('#confirm-delete').on('click', function() {
            const documentId = $(this).data('id');
            const modal = bootstrap.Modal.getInstance(document.getElementById('deleteConfirmModal'));
            deleteDocument(documentId, modal);
        });
    }

    /**
     * Показ модального окна подтверждения удаления
     * @param {string|number} documentId - ID документа
     * @param {string} documentNumber - номер документа
     */
    function showDeleteConfirmModal(documentId, documentNumber) {
        // Заполняем модальное окно информацией
        $('#document-number').text(documentNumber);
        $('#confirm-delete').data('id', documentId);

        // Показываем модальное окно
        const modal = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
        modal.show();
    }

    /**
     * Удаление документа
     * @param {string|number} documentId - ID документа
     * @param {Object} modal - инстанс модального окна
     */
    function deleteDocument(documentId, modal) {
        fetch(`/edo/api/documents/${documentId}/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': csrfToken,
                'Content-Type': 'application/json'
            }
        })
        .then(response => {
            if (response.ok) {
                // Скрываем модальное окно
                if (modal) {
                    modal.hide();
                    setTimeout(EDO.utils.fixBackdropIssue, 300);
                }

                // Обновляем таблицу
                if (table) {
                    table.ajax.reload();
                }

                // Показываем уведомление
                Swal.fire({
                    icon: 'success',
                    title: 'Документ успешно удален!',
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            } else {
                throw new Error('Ошибка при удалении документа');
            }
        })
        .catch(error => {
            console.error('Ошибка:', error);

            // Скрываем модальное окно
            if (modal) {
                modal.hide();
                setTimeout(EDO.utils.fixBackdropIssue, 300);
            }

            // Показываем уведомление об ошибке
            Swal.fire({
                icon: 'error',
                title: 'Не удалось удалить документ',
                showConfirmButton: false,
                timer: 2500,
                toast: true,
                position: 'top-end',
                timerProgressBar: true
            });
        });
    }

    /**
     * Проверка, находимся ли мы на странице списка документов
     * @returns {boolean}
     */
    function isListPage() {
        return window.location.pathname.endsWith('/documents/') ||
               window.location.pathname.endsWith('/documents');
    }

    // Публичный API модуля
    return {
        init: init
    };
})();

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    EDO.list.init();
});
