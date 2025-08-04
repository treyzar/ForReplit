// document_list.js

/**
 * @namespace EDO.list
 * @requires EDO.utils
 * @requires EDO.modal
 */
EDO.list = (function() {
    // Приватные переменные
    let table;
    let currentPage = 0; // переменная для отслеживания текущей страницы
    const csrfToken = EDO.utils.getCsrfToken();

    /**
     * Инициализация таблицы документов
     */
    function init() {
        // Проверка, находимся ли мы на странице списка документов
        if (!isListPage()) return;

        // Получаем данные текущего пользователя
        const currentUserElement = document.getElementById('edoCurrentUser');
        const currentUserId = currentUserElement ? parseInt(currentUserElement.dataset.userId) : null;
        const currentUsername = currentUserElement ? currentUserElement.dataset.username : null;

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

        // Подгружаем исполнителей в <select> (в фильтр)
        loadAllExecutors();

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
                data: function(d) {
                    // 1) Стандартные параметры DataTables (draw, start, length, columns, order)
                    //    DataTables сам их формирует в объектe d.
                    // 2) Добавляем свои фильтры:
                    d.executor  = $('#filter-executor').val();
                    // (если понадобится, позже можно добавить ещё date, document_number и т.п.)
                },
                dataSrc: function(json) {
                    // console.log('Полученные данные документов:', json);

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
                    render: function(data, type, row) {
                        // Для сортировки и фильтрации возвращаем чистые данные
                        if (type !== 'display') {
                            return data;
                        }

                        // Для отображения добавляем кнопку копирования (без template literals)
                        return '<div class="d-flex align-items-center justify-content-center gap-1">' +
                               '<span>' + data + '</span>' +
                               '<button type="button" ' +
                               'class="btn btn-sm btn-link p-0 ms-1 copy-doc-number" ' +
                               'data-number="' + data + '" ' +
                               'title="Копировать номер" ' +
                               'style="line-height: 1;">' +
                               '<i class="fas fa-copy text-secondary" style="font-size: 0.75rem;"></i>' +
                               '</button>' +
                               '</div>';
                    }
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
                    data: 'note',
                    className: 'text-center',
                    render: function(data, type, row) {
                        // Исправлена проверка на null/undefined
                        if (!data || (typeof data === 'string' && data.trim() === '')) {
                            return '';
                        }

                        // Преобразуем в строку на всякий случай
                        const noteText = String(data);

                        // Обрезаем длинные заметки для отображения в таблице
                        if (noteText.length > 50) {
                            const truncated = noteText.substring(0, 50);
                            const escaped = noteText.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
                            return `<span title="${escaped}">${truncated}...</span>`;
                        }
                        return noteText;
                    }
                },
                {
                    data: null,
                    className: 'text-center',
                    orderable: false,
                    searchable: false,
                    render: function(data, type, row) {
                        // Проверяем, является ли текущий пользователь создателем документа
                        const isOwner = currentUserId && row.created_by && currentUserId === row.created_by.id;

                        let buttons = '';

                        if (isOwner) {
                            buttons = `
                                <button type="button" class="btn btn-sm btn-outline-secondary edit-btn" data-id="${row.id}" title="Редактировать">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <!--
                                <button class="btn btn-sm btn-outline-secondary delete-btn" data-id="${row.id}" data-number="${row.document_number}" title="Удалить">
                                    <i class="fas fa-trash"></i>
                                </button>
                                -->
                            `;
                        }

                        // Если нет кнопок, показываем прочерк или сообщение
                        if (!buttons) {
                            return '<span class="text-muted" data-bs-toggle="tooltip" title="Редактировать может только создатель">—</span>';
                        }

                        return `<div class="btn-group" role="group">${buttons}</div>`;
                    }
                }
            ],
            order: [],
            select: true,
            autoWidth: false,
            responsive: true,
            dom: "<'row mb-3'<'col-sm-12 col-md-6'l><'col-sm-12 col-md-6 d-flex justify-content-md-end'f>>" +
                 "<'row'<'col-sm-12'tr>>" +
                 "<'row mt-3'<'col-sm-12 col-md-5'i><'col-sm-12 col-md-7'p>>",
            "aLengthMenu": [[20, 50, 100], [20, 50, 100]],
            "iDisplayLength": 20,
            language: {
                url: langUrl,
                search: "",
                searchPlaceholder: "Поиск..."
            },
            columnDefs: [
                {
                    // Делаем колонку "Действия" несортируемой
                    targets: [6],
                    orderable: false,
                    searchable: false
                },
                {
                    // Настройки для колонки заметок
                    targets: [5],
                    orderable: true,
                    searchable: true
                }
            ],
            initComplete: function (settings, json) {
                // Применяем стили к элементам управления DataTables
                $('.dataTables_filter input').addClass('form-control-sm');
                $('.dataTables_length select').addClass('form-select-sm');

                // Инициализируем текущую страницу
                currentPage = this.api().page.info().page;
            },
            drawCallback: function(settings) {
                const api = this.api();
                const newPage = api.page.info().page;

                // Проверяем, изменилась ли страница
                if (newPage !== currentPage) {
                    // Плавная прокрутка к началу страницы
                    window.scrollTo({
                        top: 0,
                        behavior: 'smooth'
                    });
                    currentPage = newPage;
                }

                // Для плагина searchHighlight (если установлен jquery.highlight.js)
                if (api.search() && typeof $.fn.highlight === 'function') {
                    $(api.table().body()).unhighlight();
                    $(api.table().body()).highlight(api.search());
                }
            }
        });

        // Изменение курсора при наведении на строку таблицы
        $('#documents_table tbody').on('mouseenter', 'tr', function() {
            $(this).css('cursor', 'pointer');
        });

        // Инициализация обработчиков событий
        bindRowClick();
        initEventHandlers();

        // Перезагрузка при изменении исполнителя
        $('#filter-executor').on('change', () => table.ajax.reload());

        // Сброс фильтра
        $('#reset-filters').on('click', () => {
            $('#filter-executor').val(null).trigger('change');
            table.ajax.reload();
        });
    }

    /**
     * Обработчик клика по строке таблицы для перехода на просмотр документа
     */
    function bindRowClick() {
        $('#documents_table tbody')
            .on('click', 'tr', e => {
                if (!$(e.target).closest('.btn-group, .copy-doc-number').length) {
                    const data = table.row(e.currentTarget).data();
                    if (data) window.location.href = `/edo/documents/${data.id}/`;
                }
            })
            .on('mouseenter', 'tr', () => $(this).css('cursor', 'pointer'));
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
        // $('#documents_table').on('click', '.delete-btn', function(e) {
        //     e.preventDefault();
        //     e.stopPropagation();
        //     const documentId = $(this).data('id');
        //     const documentNumber = $(this).data('number');
        //
        //     // Показываем модальное окно подтверждения
        //     showDeleteConfirmModal(documentId, documentNumber);
        // });

        // Обработчик подтверждения удаления
        $('#confirm-delete').on('click', function() {
            const documentId = $(this).data('id');
            const modal = bootstrap.Modal.getInstance(document.getElementById('deleteConfirmModal'));
            deleteDocument(documentId, modal);
        });

        // Обработчик клика по кнопке копирования номера документа
        $('#documents_table').on('click', '.copy-doc-number', function(e) {
            console.log('Клик по кнопке копирования'); // Отладка
            e.preventDefault();
            e.stopPropagation();

            const docNumber = $(this).data('number');
            console.log('Номер документа:', docNumber); // Отладка

            // Проверяем доступность функции
            if (window.EDO && window.EDO.utils && window.EDO.utils.copyToClipboard) {
                console.log('Функция copyToClipboard доступна'); // Отладка
                EDO.utils.copyToClipboard(docNumber, 'Номер документа');
            } else {
                console.error('EDO.utils.copyToClipboard не найден'); // Отладка
                // Fallback - простое копирование
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(docNumber).then(function() {
                        alert('Номер ' + docNumber + ' скопирован');
                    }).catch(function(err) {
                        console.error('Ошибка копирования:', err);
                    });
                }
            }
        });
    }

    /**
     * Функция подгружает полный список исполнителей
     */
    function loadAllExecutors() {
        fetch('/edo/api/users/?executor_only=true', {
            method: 'GET',
            headers: {
                'X-CSRFToken': csrfToken,
                'Content-Type': 'application/json'
            }
        })
        .then(res => res.json())
        .then(data => {
            // если DRF вернул пагинацию — берем data.results, иначе сам data
            const users = Array.isArray(data) ? data : data.results || [];

            // Сортировка по фамилии, имени и отчеству (если есть)
            users.sort((a, b) => {
                const getFullName = user =>
                    `${user.last_name} ${user.first_name} ${user.third_name || ''}`.trim();

                const nameA = getFullName(a);
                const nameB = getFullName(b);

                return nameA.localeCompare(nameB);
            });

            const $sel = $('#filter-executor').empty();
            $sel.append('<option value="">Все исполнители</option>');
            users.forEach(u => {
                // Проверяем, есть ли third_name и не пустой ли он
                let fullName = `${u.last_name} ${u.first_name}`.trim();
                if (u.third_name) {
                    fullName += ` ${u.third_name}`;
                }
                $sel.append(
                  `<option value="${u.id}" data-count="${u.num_documents}">${fullName}</option>`
                );
            });

            // инициализируем Select2 с бейджами
            $sel.select2({
                placeholder: 'Выберите исполнителя',
                allowClear: true,
                width: 'resolve',
                theme: 'bootstrap-5',
                templateResult: function(item) {
                    if (!item.id) return item.text;
                    const count = $(item.element).data('count') || 0;
                    return $(`
                      <span>${item.text}
                        <span class="badge bg-secondary ms-lg-1">${count}</span>
                      </span>
                    `);
                }
            });
        })
        .catch(err => console.error('Error loading executors:', err));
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

                // Обновляем список исполнителей
                loadAllExecutors();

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
        init,
        loadAllExecutors
    };
})();

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    EDO.list.init();
});
