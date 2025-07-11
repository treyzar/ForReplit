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

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    EDO.detail.init();
});
