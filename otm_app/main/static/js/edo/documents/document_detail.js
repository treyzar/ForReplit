// document_detail.js

/**
 * @namespace EDO.detail
 * @requires EDO.utils
 * @requires EDO.modal
 */
EDO.detail = (function() {
    // Приватные переменные
    let documentId;
    const csrfToken = EDO.utils.getCsrfToken();

    /**
     * Инициализация страницы детального просмотра
     */
    function init() {
        // Стили для кнопки копирования
        const style = document.createElement('style');
        style.textContent = `
            .copy-doc-number {
                opacity: 0.6;
                transition: all 0.2s;
            }
            .copy-doc-number:hover {
                opacity: 1;
                transform: scale(1.1);
            }
            .copy-doc-number:active {
                transform: scale(0.95);
            }
        `;
        document.head.appendChild(style);


        // Проверка, находимся ли мы на странице детального просмотра
        if (!isDetailPage()) return;

        // Получаем ID документа
        documentId = getDocumentIdFromUrl();
        if (!documentId) {
            console.error("Не удалось получить ID документа из URL");
            return;
        }

        // Инициализация модального окна с пользовательской конфигурацией
        EDO.modal.init({
            pageType: 'detail', // Указываем, что это страница детального просмотра
            onDocumentUpdated: function(data) {
                // После обновления документа перезагружаем страницу
                window.location.reload();
            }
        });

        // Загрузка файлов документа
        loadFiles();

        // Инициализация обработчиков событий
        initEventHandlers();
    }

    /**
     * Инициализация обработчиков событий
     */
    function initEventHandlers() {
        // Обработчик кнопки редактирования
        const editButton = document.querySelector('.edit-document-btn');
        if (editButton) {
            editButton.addEventListener('click', function() {
                const docId = this.dataset.id;
                EDO.modal.openEditModal(docId);
            });
        }

        // Обработчик кнопки просмотра истории
        const viewHistoryBtn = document.getElementById('view-history-btn');
        if (viewHistoryBtn) {
            viewHistoryBtn.addEventListener('click', function() {
                // Открываем модальное окно
                const historyModal = new bootstrap.Modal(document.getElementById('historyModal'));
                historyModal.show();

                // Загружаем историю
                historyModule.loadHistory();
            });
        }

        // Обработчик кнопки копирования номера документа
        const copyNumberBtn = document.querySelector('.copy-doc-number');
        if (copyNumberBtn) {
            copyNumberBtn.addEventListener('click', function(e) {
                e.preventDefault();
                const docNumber = this.dataset.number;
                EDO.utils.copyToClipboard(docNumber, 'Номер документа');
            });
        }

        // Обработчик кнопки удаления
        // const deleteBtn = document.querySelector('.btn-outline-danger[data-bs-toggle="modal"][data-bs-target="#deleteConfirmModal"]');
        // if (deleteBtn) {
        //     deleteBtn.addEventListener('click', function() {
        //         // Устанавливаем номер документа в модальном окне
        //         const documentNumberSpan = document.getElementById('document-number');
        //         if (documentNumberSpan) {
        //             fetch(`/edo/api/documents/${documentId}/`)
        //                 .then(response => response.json())
        //                 .then(data => {
        //                     documentNumberSpan.textContent = data.document_number;
        //                 })
        //                 .catch(err => console.error("Ошибка при загрузке данных документа:", err));
        //         }
        //     });
        // }

        // Обработчик кнопки подтверждения удаления
        // const confirmDeleteBtn = document.getElementById('confirm-delete');
        // if (confirmDeleteBtn) {
        //     confirmDeleteBtn.addEventListener('click', function() {
        //         deleteDocument();
        //     });
        // }
    }

    /**
     * Загрузка списка файлов
     */
    function loadFiles() {
        fetch(`/edo/api/documents/${documentId}/files/`)
            .then(response => response.json())
            .then(data => {
                console.log('Полученные данные файлов:', data);

                const container = document.getElementById('files-container');
                if (!container) return;

                // Получаем массив файлов, учитывая возможную пагинацию
                const files = Array.isArray(data) ? data :
                             (data.results ? data.results : []);

                // Очистка контейнера
                container.innerHTML = '';

                if (files.length === 0) {
                    container.innerHTML = '<p class="text-muted">Нет прикрепленных файлов</p>';
                    return;
                }

                // Добавление файлов
                files.forEach(file => {
                    const fileItem = document.createElement('div');
                    fileItem.className = 'list-group-item d-flex justify-content-between align-items-center';

                    const fileInfo = document.createElement('div');
                    fileInfo.innerHTML = `
                        <i class="${EDO.utils.getFileIconClass(file.file_name)} me-2"></i>
                        <span>${file.file_name}</span>
                        <small class="text-muted ms-2">(${EDO.utils.formatFileSize(file.file_size)})</small>
                    `;

                    const actions = document.createElement('div');
                    actions.className = 'btn-group';

                    const downloadBtn = document.createElement('a');
                    downloadBtn.href = `/edo/api/files/${file.id}/download/`;
                    downloadBtn.className = 'btn btn-sm btn-primary';
                    downloadBtn.title = 'Скачать';
                    downloadBtn.innerHTML = '<i class="fas fa-download"></i>';

                    actions.appendChild(downloadBtn);

                    fileItem.appendChild(fileInfo);
                    fileItem.appendChild(actions);

                    container.appendChild(fileItem);
                });
            })
            .catch(error => {
                console.error('Ошибка при загрузке файлов:', error);
                const container = document.getElementById('files-container');
                if (container) {
                    container.innerHTML = '<p class="text-danger">Ошибка при загрузке файлов</p>';
                }
            });
    }

    /**
     * Удаление документа
     */
    function deleteDocument() {
        fetch(`/edo/api/documents/${documentId}/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': csrfToken,
                'Content-Type': 'application/json'
            }
        })
        .then(response => {
            if (response.ok) {
                // Перенаправляем на список документов
                window.location.href = '/edo/documents/';
            } else {
                throw new Error('Ошибка при удалении документа');
            }
        })
        .catch(error => {
            console.error('Ошибка:', error);

            // Скрываем модальное окно
            const modalElement = document.getElementById('deleteConfirmModal');
            if (modalElement) {
                const modalInstance = bootstrap.Modal.getInstance(modalElement);
                if (modalInstance) {
                    modalInstance.hide();
                    setTimeout(EDO.utils.fixBackdropIssue, 300);
                }
            }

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
     * Проверка, находимся ли мы на странице детального просмотра
     * @returns {boolean}
     */
    function isDetailPage() {
        return window.location.pathname.match(/\/documents\/\d+\/?$/);
    }

    /**
     * Получение ID документа из URL
     * @returns {string|null}
     */
    function getDocumentIdFromUrl() {
        const match = window.location.pathname.match(/\/documents\/(\d+)/);
        return match ? match[1] : null;
    }

    // Публичный API модуля
    return {
        init: init,
        loadFiles: loadFiles
    };
})();

/**
 * Модуль для работы с историей изменений
 */
const historyModule = (function() {
    /**
     * Загрузка и отображение истории документа
     */
    function loadHistory() {
        const historyModal = document.getElementById('historyModal');
        const historyLoading = document.getElementById('history-loading');
        const historyContent = document.getElementById('history-content');
        const historyEmpty = document.getElementById('history-empty');
        const historyTimeline = document.getElementById('history-timeline');

        // Показываем индикатор загрузки
        historyLoading.style.display = 'block';
        historyContent.style.display = 'none';
        historyEmpty.style.display = 'none';

        // Загружаем историю
        fetch(`/edo/api/documents/${documentId}/history/`)
            .then(response => response.json())
            .then(data => {
                console.log('История документа:', data);

                historyLoading.style.display = 'none';

                if (data.length === 0) {
                    historyEmpty.style.display = 'block';
                    return;
                }

                // Очищаем timeline
                historyTimeline.innerHTML = '';

                // Отображаем историю
                data.forEach(entry => {
                    const timelineItem = createTimelineItem(entry);
                    historyTimeline.appendChild(timelineItem);
                });

                // Добавляем конечную точку timeline
                const endPoint = document.createElement('div');
                endPoint.innerHTML = '<i class="fa fa-clock bg-gray"></i>';
                historyTimeline.appendChild(endPoint);

                historyContent.style.display = 'block';
            })
            .catch(error => {
                console.error('Ошибка при загрузке истории:', error);
                historyLoading.style.display = 'none';

                Swal.fire({
                    icon: 'error',
                    title: 'Не удалось загрузить историю',
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            });
    }

    /**
     * Создание элемента timeline
     * @param {Object} entry - запись истории
     * @returns {HTMLElement}
     */
    function createTimelineItem(entry) {
        const div = document.createElement('div');

        // Определяем иконку и цвет
        let iconClass = '';
        let bgClass = '';

        if (entry.history_type === '+') {
            iconClass = 'fas fa-plus-circle';
            bgClass = 'bg-success';
        } else if (entry.history_type === '-') {
            iconClass = 'fas fa-trash';
            bgClass = 'bg-danger';
        } else {
            iconClass = 'fas fa-edit';
            bgClass = 'bg-gray';
        }

        // Создаем иконку
        const icon = document.createElement('i');
        icon.className = `${iconClass} ${bgClass} text-xs`;
        div.appendChild(icon);

        // Создаем timeline-item
        const timelineItem = document.createElement('div');
        timelineItem.className = 'timeline-item';

        // Добавляем время
        const timeSpan = document.createElement('span');
        timeSpan.className = 'time';
        timeSpan.innerHTML = `<i class="fas fa-clock"></i> ${formatDate(entry.history_date)}`;
        timelineItem.appendChild(timeSpan);

        // Создаем заголовок
        const header = document.createElement('h4');
        header.className = 'timeline-header no-border';

        if (entry.type === 'file') {
            // Для файлов
            header.innerHTML = `
                <span class="mini quiet">${entry.action}</span>
                ${entry.file_size ? `<span class="file-size">(${EDO.utils.formatFileSize(entry.file_size)})</span>` : ''}
            `;
        } else if (entry.changes && entry.changes.length > 0) {
            // Для документов с изменениями
            header.innerHTML = '<span class="mini quiet">Изменены поля:</span>';

            const changesDiv = document.createElement('div');
            changesDiv.className = 'mt-2';

            entry.changes.forEach(change => {
                const changeItem = document.createElement('div');
                changeItem.className = 'change-item';
                changeItem.innerHTML = `
                    <div class="change-field">${change.field}:</div>
                    <div class="change-values">
                        <span class="old-value">${escapeHtml(change.old)}</span>
                        <i class="fas fa-arrow-right mx-2"></i>
                        <span class="new-value">${escapeHtml(change.new)}</span>
                    </div>
                `;
                changesDiv.appendChild(changeItem);
            });

            header.appendChild(changesDiv);
        } else if (entry.history_type === '+') {
            // Для создания документа
            header.innerHTML = `<span class="mini quiet">${entry.action}</span>`;
        } else {
            header.innerHTML = '<span class="mini quiet">Поля не были изменены</span>';
        }

        timelineItem.appendChild(header);

        // Добавляем тело с информацией о пользователе
        const body = document.createElement('div');
        body.className = 'timeline-body';
        body.innerHTML = `
            <ul style="list-style: none; padding: 0;">
                <li class="text-sm-end">Кем: ${entry.history_user}</li>
            </ul>
        `;
        timelineItem.appendChild(body);

        div.appendChild(timelineItem);

        return div;
    }

    /**
     * Форматирование даты
     * @param {string} dateString - строка с датой
     * @returns {string}
     */
    function formatDate(dateString) {
        const date = new Date(dateString);
        const options = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return date.toLocaleDateString('ru-RU', options);
    }

    /**
     * Экранирование HTML
     * @param {string} text - текст для экранирования
     * @returns {string}
     */
    function escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    // Публичный API
    return {
        loadHistory: loadHistory
    };
})();

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    EDO.detail.init();
});
