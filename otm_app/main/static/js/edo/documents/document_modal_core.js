/**
 * @namespace EDO.modal
 * @requires EDO.utils
 */
EDO.modal = (function() {
    // Константы
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 МБ

    // Приватные переменные
    let modal;
    let isEditMode = false;
    let documentId = null;
    let csrfToken = EDO.utils.getCsrfToken();

    // Хранилище для списка файлов, помеченных для удаления
    let filesToDelete = [];

    // Хранилища для файлов
    let filesDataTransfer = new DataTransfer();
    let newFilesDataTransfer = new DataTransfer();

    // Конфигурация по умолчанию
    let config = {
        modalId: 'documentFormModal',
        formId: 'document-form',
        saveButtonId: 'save-document',
        dateFieldId: 'date',
        documentIdFieldId: 'document-id',
        fileContainerId: 'files-container',
        attachedFilesContainerId: 'attached-files-container',
        modalTitleId: 'documentFormModalLabel',
        executorFieldId: 'executor',
        noteFieldId: 'note',
        filesInputId: 'files',
        newFilesInputId: 'new-files',
        filePreviewId: 'file-preview',
        newFilePreviewId: 'new-file-preview',
        attachedFilesListId: 'attached-files-list',
        pageType: 'detail',
        onDocumentCreated: null,
        onDocumentUpdated: null
    };

    /**
     * Инициализация модального окна
     * @param {Object} customConfig - пользовательская конфигурация
     */
    function init(customConfig = {}) {
        // Объединяем конфигурации
        config = Object.assign({}, config, customConfig);

        // Получаем модальное окно
        const modalElement = document.getElementById(config.modalId);
        if (modalElement) {
            modal = new bootstrap.Modal(modalElement, {
                keyboard: false, // Отключаем закрытие по Esc
                backdrop: 'static' // Запрещаем закрытие по клику на фон
            });

            // Глобальный обработчик клавиши Esc для предотвращения
            // стандартного поведения Bootstrap
            document.addEventListener('keydown', function(event) {
                if (event.key === 'Escape' && modalElement.classList.contains('show')) {
                    event.stopPropagation(); // Останавливаем всплытие события

                    // Восстанавливаем backdrop, если он был удален
                    if (!document.querySelector('.modal-backdrop')) {
                        document.body.classList.add('modal-backdrop-fix');
                        document.body.classList.add('modal-open');

                        const backdrop = document.createElement('div');
                        backdrop.className = 'modal-backdrop fade show';
                        document.body.appendChild(backdrop);
                    }

                    return false;
                }
            }, true); // Используем фазу перехвата для перехвата события до Bootstrap

            // Обработчик события закрытия модального окна - сброс формы
            modalElement.addEventListener('hidden.bs.modal', function() {
                resetForm();
                isEditMode = false;

                // Восстанавливаем видимость контейнера файлов в зависимости от типа страницы
                const isListPage = config.pageType === 'list';
                const filesContainer = document.getElementById(config.fileContainerId);

                if (isListPage && filesContainer) {
                    filesContainer.classList.remove('d-none');
                }

                // Удаляем фиксирующий класс для backdrop
                document.body.classList.remove('modal-backdrop-fix');

                EDO.utils.fixBackdropIssue();
            });

            // Обработчики кнопок закрытия модального окна
            modalElement.querySelectorAll('[data-bs-dismiss="modal"]').forEach(button => {
                button.addEventListener('click', function() {
                    if (modal) {
                        modal.hide();
                        setTimeout(EDO.utils.fixBackdropIssue, 300);
                    }
                });
            });

            // Обработчик клавиши Esc для закрытия модального окна
            document.addEventListener('keydown', function(e) {
                if (e.key === 'Escape' && document.querySelector('.modal.show')) {
                    setTimeout(EDO.utils.fixBackdropIssue, 300);
                }
            });
        }

        // Инициализация обработчика кнопки сохранения
        const saveButton = document.getElementById(config.saveButtonId);
        if (saveButton) {
            saveButton.addEventListener('click', function() {
                saveDocument();
            });
        }

        // Обработчик нажатия Enter для сохранения формы
        const form = document.getElementById(config.modalId);
        if (form) {
            form.addEventListener('keydown', function(event) {
                // Проверяем, что нажат Enter
                if (event.key === 'Enter' || event.keyCode === 13) {
                    // Получаем активный элемент
                    const activeElement = document.activeElement;

                    // Проверяем, находится ли фокус внутри Select2
                    const isInSelect2 = activeElement.closest('.select2-container') !== null ||
                                       activeElement.classList.contains('select2-search__field') ||
                                       activeElement.classList.contains('select2-selection') ||
                                       activeElement.classList.contains('select2-selection__rendered');

                    // Проверяем, что фокус НЕ на textarea и НЕ в Select2
                    if (activeElement.tagName !== 'TEXTAREA' && !isInSelect2) {

                        // Предотвращаем стандартное поведение
                        event.preventDefault();
                        event.stopPropagation();

                        // Проверяем, что модальное окно открыто
                        if (this.classList.contains('show')) {
                            // Проверяем, что не нажимаем на кнопку закрытия
                            if (!activeElement.hasAttribute('data-bs-dismiss')) {
                                // Вызываем сохранение документа
                                saveDocument();
                            }
                        }
                    }
                }
            });
        }

        // Инициализация загрузки файлов
        initFileUploads();

        // При загрузке страницы убедимся, что не осталось backdrop от предыдущих модальных окон
        EDO.utils.fixBackdropIssue();
    }

    /**
     * Открытие модального окна для создания документа
     */
    function openCreateModal() {
        isEditMode = false;
        documentId = null;

        // Обновляем заголовок
        const titleElement = document.getElementById(config.modalTitleId);
        if (titleElement) {
            titleElement.textContent = 'Новый документ';
        }

        // Сбрасываем скрытое поле ID
        const idField = document.getElementById(config.documentIdFieldId);
        if (idField) {
            idField.value = '';
        }

        // Показываем блок с обычной загрузкой файлов, скрываем блок для редактирования файлов
        toggleFileContainers(false);

        // Устанавливаем значение поля даты как текущую дату
        const dateField = document.getElementById(config.dateFieldId);
        if (dateField) {
            const today = new Date();
            const formattedDate = today.toISOString().substr(0, 10);
            dateField.value = formattedDate;
        }

        // Очищаем поле заметок
        const noteField = document.getElementById(config.noteFieldId);
        if (noteField) {
            noteField.value = '';
        }

        // Получаем ID текущего пользователя для предварительного выбора
        let currentUserId = null;
        try {
            const currentUserElement = document.getElementById('edoCurrentUser');
            if (currentUserElement && currentUserElement.dataset.userId) {
                currentUserId = parseInt(currentUserElement.dataset.userId);
            }
        } catch (error) {
            console.warn('Не удалось получить ID текущего пользователя:', error);
        }

        // Загружаем список пользователей
        loadUsers(currentUserId);

        // Открываем модальное окно
        if (modal) {
            modal.show();
        }
    }

    /**
     * Открытие модального окна для редактирования документа
     * @param {string|number} id - ID документа
     */
    function openEditModal(id) {
        isEditMode = true;
        documentId = id;

        // Обновляем заголовок
        const titleElement = document.getElementById(config.modalTitleId);
        if (titleElement) {
            titleElement.textContent = 'Редактирование документа';
        }

        // Устанавливаем ID документа
        const idField = document.getElementById(config.documentIdFieldId);
        if (idField) {
            idField.value = id;
        }

        // Скрываем блок с обычной загрузкой файлов, показываем блок для редактирования файлов
        toggleFileContainers(true);

        // Загружаем данные документа
        loadDocumentInfo(id);

        // Открываем модальное окно
        if (modal) {
            modal.show();
        }
    }

    /**
     * Переключение контейнеров файлов
     * @param {boolean} isEdit - режим редактирования
     */
    function toggleFileContainers(isEdit) {
        const filesContainer = document.getElementById(config.fileContainerId);
        const attachedFilesContainer = document.getElementById(config.attachedFilesContainerId);

        // Определяем тип страницы на основе конфигурации
        const isListPage = config.pageType === 'list';

        // Разная логика в зависимости от типа страницы
        if (isListPage) {
            // На странице списка документов должны показываться либо файлы, либо прикрепленные файлы
            if (filesContainer) {
                filesContainer.classList.toggle('d-none', isEdit);
            }

            if (attachedFilesContainer) {
                attachedFilesContainer.classList.toggle('d-none', !isEdit);
            }
        } else {
            // На странице детального просмотра показываем только прикрепленные файлы при редактировании
            // и не трогаем основной контейнер файлов на странице
            if (attachedFilesContainer) {
                attachedFilesContainer.classList.toggle('d-none', !isEdit);
            }
        }
    }

    /**
     * Загрузка данных документа для редактирования
     * @param {string|number} id - ID документа
     */
    function loadDocumentInfo(id) {
        fetch(`/edo/api/documents/${id}/`)
            .then(response => response.json())
            .then(data => {
                console.log('Получены данные документа:', data);

                // Обновляем заголовок модального окна с номером документа
                const titleElement = document.getElementById(config.modalTitleId);
                if (titleElement && data.document_number) {
                    titleElement.textContent = `Редактирование документа ${data.document_number}`;
                }

                // Заполняем поля формы данными документа
                const form = document.getElementById(config.formId);
                if (form) {
                    // Заполняем основные поля
                    for (const field in data) {
                        const input = form.querySelector(`[name="${field}"]`);
                        if (input && !Array.isArray(data[field]) && typeof data[field] !== 'object') {
                            input.value = data[field] || '';
                        }
                    }

                    // Специальная обработка для поля заметок (textarea)
                    const noteField = form.querySelector(`[name="note"]`);
                    if (noteField && data.note !== undefined) {
                        noteField.value = data.note || '';
                    }
                }

                // Загружаем список пользователей и выбираем нужного исполнителя
                loadUsers(data.executor?.id);

                // Загружаем файлы
                loadFiles(id);
            })
            .catch(error => {
                console.error('Ошибка при загрузке информации о документе:', error);

                // В случае ошибки можем оставить базовый заголовок
                const titleElement = document.getElementById(config.modalTitleId);
                if (titleElement) {
                    titleElement.textContent = 'Редактирование документа';
                }

                Swal.fire({
                    icon: 'error',
                    title: 'Не удалось загрузить информацию о документе',
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            });
    }

    /**
     * Загрузка списка пользователей
     * @param {string|number|null} selectedUserId - ID выбранного пользователя
     */
    function loadUsers(selectedUserId = null) {
        fetch('/edo/api/users/')
            .then(response => response.json())
            .then(data => {
                console.log('Полученные данные пользователей:', data);

                const select = document.getElementById(config.executorFieldId);
                if (!select) return;

                // Очистка списка
                select.innerHTML = '<option value="">Выберите исполнителя</option>';

                // Проверяем формат данных и получаем массив пользователей
                const users = Array.isArray(data) ? data :
                            (data.results ? data.results :
                             (typeof data === 'object' && Object.keys(data).length > 0 ? [data] : []));

                // Сортировка по фамилии, имени и отчеству (если есть)
                users.sort((a, b) => {
                    const getFullName = user =>
                        `${user.last_name} ${user.first_name} ${user.third_name || ''}`.trim();

                    const nameA = getFullName(a);
                    const nameB = getFullName(b);

                    return nameA.localeCompare(nameB);
                });

                // Добавление пользователей
                users.forEach(user => {
                    const option = document.createElement('option');
                    option.value = user.id;

                    // Проверяем, есть ли third_name и не пустой ли он
                    let fullName = `${user.last_name} ${user.first_name}`.trim();
                    if (user.third_name) {
                        fullName += ` ${user.third_name}`;
                    }

                    option.textContent = fullName;

                    // Если это режим редактирования и текущий пользователь совпадает с исполнителем
                    if (selectedUserId && user.id === selectedUserId) {
                        option.selected = true;
                    }

                    select.appendChild(option);
                });

                // Инициализация Select2
                try {
                    $(select).select2({
                        theme: 'bootstrap-5',
                        language: 'ru',
                        dropdownParent: document.getElementById(config.modalId)
                    });
                } catch (e) {
                    console.warn('Select2 не инициализирован:', e);
                }
            })
            .catch(error => {
                console.error('Ошибка при загрузке пользователей:', error);
                Swal.fire({
                    icon: 'error',
                    title: 'Не удалось загрузить список пользователей',
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            });
    }

    /**
     * Загрузка списка файлов документа
     * @param {string|number} docId - ID документа
     */
    function loadFiles(docId) {
        fetch(`/edo/api/documents/${docId}/files/`)
            .then(response => response.json())
            .then(data => {
                console.log('Полученные данные файлов:', data);

                const container = document.getElementById(config.attachedFilesListId);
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
                    // Пропускаем файлы, которые помечены для удаления
                    if (filesToDelete.includes(file.id)) {
                        return;
                    }

                    const fileItem = document.createElement('div');
                    fileItem.className = 'edo-file-item';

                    // Определяем иконку в зависимости от типа файла
                    const iconClass = EDO.utils.getFileIconClass(file.file_name);

                    fileItem.innerHTML = `
                        <div class="edo-file-item-icon">
                            <i class="${iconClass}"></i>
                        </div>
                        <div class="edo-file-item-info">
                            <div class="edo-file-item-name">${file.file_name}</div>
                            <div class="edo-file-item-size">${EDO.utils.formatFileSize(file.file_size)}</div>
                        </div>
                        <div class="edo-file-item-actions">
                            <a href="/edo/api/files/${file.id}/download/" class="btn btn-sm btn-primary" title="Скачать">
                                <i class="fas fa-download"></i>
                            </a>
                            <button type="button" class="btn btn-sm btn-danger mark-delete-file" data-id="${file.id}" title="Удалить">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    `;

                    container.appendChild(fileItem);
                });

                // Добавляем обработчики для кнопок удаления
                container.querySelectorAll('.mark-delete-file').forEach(button => {
                    button.addEventListener('click', function() {
                        const fileId = this.dataset.id;
                        markFileForDeletion(fileId);
                    });
                });
            })
            .catch(error => {
                console.error('Ошибка при загрузке файлов:', error);
                const container = document.getElementById(config.attachedFilesListId);
                if (container) {
                    container.innerHTML = '<p class="text-danger">Ошибка при загрузке файлов</p>';
                }
            });
    }

    /**
     * Отметка файла для удаления (без фактического удаления с сервера)
     * @param {string|number} fileId - ID файла
     */
    function markFileForDeletion(fileId) {
    // Добавляем ID файла в список файлов, отмеченных для удаления
        if (!filesToDelete.includes(fileId)) {
            filesToDelete.push(fileId);
        }

        // Находим родительский элемент файла
        const fileElement = document.querySelector(`.mark-delete-file[data-id="${fileId}"]`);
        if (fileElement) {
            const fileItem = fileElement.closest('.edo-file-item');
            if (fileItem) {
                // Анимация скрытия элемента
                fileItem.style.transition = 'opacity 0.3s ease';
                fileItem.style.opacity = '0';

                // После завершения анимации полностью скрываем элемент
                setTimeout(() => {
                    fileItem.style.display = 'none';
                }, 300);
            }
        }
    }

    /**
     * Фактическое удаление файлов с сервера
     * @returns {Promise} Промис, который разрешается, когда все файлы удалены
     */
    function deleteMarkedFiles() {
        // Если нет файлов для удаления, возвращаем разрешенный промис
        if (filesToDelete.length === 0) {
            return Promise.resolve();
        }

        // Создаем массив промисов удаления файлов
        const deletePromises = filesToDelete.map(fileId => {
            return fetch(`/edo/api/files/${fileId}/`, {
                method: 'DELETE',
                headers: {
                    'X-CSRFToken': csrfToken
                }
            }).catch(error => {
                console.error(`Ошибка при удалении файла ${fileId}:`, error);
                // Возвращаем разрешенный промис, чтобы не прерывать цепочку
                return Promise.resolve();
            });
        });

        // Ждем завершения всех запросов на удаление
        return Promise.all(deletePromises);
    }

    /**
     * Сброс списка файлов, отмеченных для удаления
     */
    function resetFilesToDelete() {
        filesToDelete = [];
    }

    /**
     * Удаление файла
     * @param {string|number} fileId - ID файла
     */
    function deleteFile(fileId) {
        Swal.fire({
            title: 'Подтверждение',
            text: 'Вы действительно хотите удалить этот файл?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Удалить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
                fetch(`/edo/api/files/${fileId}/`, {
                    method: 'DELETE',
                    headers: {
                        'X-CSRFToken': csrfToken
                    }
                })
                .then(response => {
                    if (response.ok) {
                        // Перезагрузка списка файлов
                        const currentDocId = document.getElementById(config.documentIdFieldId).value;
                        if (currentDocId) {
                            loadFiles(currentDocId);
                        }

                        Swal.fire({
                            icon: 'success',
                            title: 'Файл успешно удален',
                            showConfirmButton: false,
                            timer: 2500,
                            toast: true,
                            position: 'top-end',
                            timerProgressBar: true
                        });
                    } else {
                        throw new Error('Ошибка при удалении файла');
                    }
                })
                .catch(error => {
                    console.error('Ошибка:', error);
                    Swal.fire({
                        icon: 'error',
                        title: 'Не удалось удалить файл',
                        showConfirmButton: false,
                        timer: 2500,
                        toast: true,
                        position: 'top-end',
                        timerProgressBar: true
                    });
                });
            }
        });
    }

    /**
     * Сохранение документа
     */
    function saveDocument() {
        // Сбрасываем предыдущие ошибки
        resetFormErrors();

        // Проверяем валидность формы
        const form = document.getElementById(config.formId);
        if (!form.checkValidity()) {
            form.classList.add('was-validated');
            return;
        }

        // Определяем режим редактирования по значению isEditMode
        if (isEditMode) {
            updateDocument();
        } else {
            createDocument();
        }
    }

    /**
     * Создание нового документа
     */
    function createDocument() {
        const form = document.getElementById(config.formId);
        const formData = new FormData();

        // Собираем все поля формы, кроме файлов
        const inputs = form.querySelectorAll('input:not([type="file"]), select, textarea');
        inputs.forEach(input => {
            if (input.name && (input.value || input.name === 'note')) {
                formData.append(input.name, input.value);
            }
        });

        // Добавляем файлы только если они выбраны
        const filesInput = document.getElementById(config.filesInputId);
        if (filesInput && filesInput.files && filesInput.files.length > 0) {
            for (let i = 0; i < filesInput.files.length; i++) {
                formData.append('files', filesInput.files[i]);
            }
        }

        fetch('/edo/api/documents/', {
            method: 'POST',
            headers: {
                'X-CSRFToken': csrfToken
            },
            body: formData
        })
        .then(response => {
            if (response.ok) {
                return response.json();
            } else {
                return response.json().then(errors => {
                    throw errors;
                });
            }
        })
        .then(data => {
            console.log(data);
            // Закрываем модальное окно
            if (modal) {
                modal.hide();
                setTimeout(EDO.utils.fixBackdropIssue, 300);
            }

            // Вызываем пользовательский обработчик, если он есть
            if (typeof config.onDocumentCreated === 'function') {
                config.onDocumentCreated(data);
            }

            // Подгружаем исполнителей в <select> (в фильтр)
            EDO.list.loadAllExecutors()

            // Копируем номер документа в буфер обмена
            const documentNumber = data.document_number;

            // Проверяем поддержку Clipboard API
            if (navigator.clipboard && window.isSecureContext) {
                // Копируем номер в буфер обмена
                navigator.clipboard.writeText(documentNumber)
                    .then(() => {
                        // Показываем одно уведомление с информацией о создании и копировании
                        Swal.fire({
                            icon: 'success',
                            title: `Документ ${documentNumber} создан`,
                            text: 'Номер документа скопирован в буфер обмена',
                            showConfirmButton: false,
                            timer: 4000,
                            toast: true,
                            position: 'top-end',
                            timerProgressBar: true
                        });
                    })
                    .catch(err => {
                        console.error('Не удалось скопировать номер:', err);
                        // Показываем уведомление только о создании
                        Swal.fire({
                            icon: 'success',
                            title: `Документ ${documentNumber} успешно создан`,
                            showConfirmButton: false,
                            timer: 3000,
                            toast: true,
                            position: 'top-end',
                            timerProgressBar: true
                        });
                    });
            } else {
                // Если Clipboard API не поддерживается
                Swal.fire({
                    icon: 'success',
                    title: `Документ ${documentNumber} успешно создан`,
                    showConfirmButton: false,
                    timer: 3000,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            }
        })
        .catch(errors => {
            console.error('Ошибки:', errors);

            // Отображение ошибок
            displayFormErrors(errors);

            Swal.fire({
                icon: 'error',
                title: 'Пожалуйста, исправьте ошибки в форме',
                showConfirmButton: false,
                timer: 2500,
                toast: true,
                position: 'top-end',
                timerProgressBar: true
            });
        });
    }

    /**
     * Обновление документа
     */
    function updateDocument() {
        const currentDocId = document.getElementById(config.documentIdFieldId).value;
        if (!currentDocId) {
            console.error("ID документа не найден для обновления");
            return;
        }

        console.log("Updating document with ID:", currentDocId);

        const formData = new FormData();

        // Добавление основных полей из формы
        const form = document.getElementById(config.formId);
        if (form) {
            // Собираем поля формы, кроме files и new-files
            const inputs = form.querySelectorAll('input:not([name="files"]):not([name="new-files"]), select, textarea');
            inputs.forEach(input => {
                if (input.name) {
                    // Для исполнителя нужно использовать executor_id
                    if (input.name === 'executor') {
                        formData.append('executor_id', input.value);
                    } else {
                        formData.append(input.name, input.value || '');
                    }
                }
            });
        }

        // Проверяем, есть ли новые файлы для загрузки
        const newFiles = document.getElementById(config.newFilesInputId);
        const hasNewFiles = newFiles && newFiles.files && newFiles.files.length > 0;

        // Сначала удаляем файлы, отмеченные для удаления
        deleteMarkedFiles()
            .then(() => {
                // Затем обновляем документ
                return fetch(`/edo/api/documents/${currentDocId}/`, {
                    method: 'PUT',
                    headers: {
                        'X-CSRFToken': csrfToken
                    },
                    body: formData
                });
            })
            .then(response => {
                if (response.ok) {
                    return response.json();
                } else {
                    return response.json().then(errors => {
                        throw errors;
                    });
                }
            })
            .then(data => {
                // Если есть новые файлы, загружаем их отдельно
                if (hasNewFiles) {
                    // Создаем новую FormData для файлов
                    const fileFormData = new FormData();
                    for (let i = 0; i < newFiles.files.length; i++) {
                        fileFormData.append('files', newFiles.files[i]);
                    }

                    return fetch(`/edo/api/documents/${currentDocId}/upload_files/`, {
                        method: 'POST',
                        headers: {
                            'X-CSRFToken': csrfToken
                        },
                        body: fileFormData
                    }).then(response => {
                        if (!response.ok) {
                            throw new Error('Ошибка при загрузке файлов');
                        }
                        return data; // Возвращаем данные документа для дальнейшей обработки
                    });
                }
                return data;
            })
            .then(data => {
                // Очищаем список файлов, отмеченных для удаления
                resetFilesToDelete();

                // Закрываем модальное окно
                if (modal) {
                    modal.hide();
                    setTimeout(EDO.utils.fixBackdropIssue, 300);
                }

                // Вызываем пользовательский обработчик, если он есть
                if (typeof config.onDocumentUpdated === 'function') {
                    config.onDocumentUpdated(data);
                }

                // Подгружаем исполнителей в <select> (в фильтр)
                EDO.list.loadAllExecutors()

                Swal.fire({
                    icon: 'success',
                    title: `Документ ${data.document_number} успешно обновлен`,
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            })
            .catch(errors => {
                console.error('Ошибки:', errors);

                // Отображение ошибок
                displayFormErrors(errors);

                Swal.fire({
                    icon: 'error',
                    title: 'Пожалуйста, исправьте ошибки в форме',
                    showConfirmButton: false,
                    timer: 2500,
                    toast: true,
                    position: 'top-end',
                    timerProgressBar: true
                });
            });
    }

    /**
     * Отображение ошибок формы
     * @param {Object} errors - объект с ошибками
     */
    function displayFormErrors(errors) {
        for (const field in errors) {
            const errorField = document.getElementById(`${field}-feedback`);
            const inputField = document.getElementById(field);

            if (errorField && inputField) {
                errorField.textContent = Array.isArray(errors[field]) ? errors[field].join(' ') : errors[field];
                inputField.classList.add('is-invalid');
            }
        }
    }

    /**
     * Сброс ошибок формы
     */
    function resetFormErrors() {
        const invalidFields = document.querySelectorAll('.is-invalid');
        const errorFeedbacks = document.querySelectorAll('.invalid-feedback');

        invalidFields.forEach(field => {
            field.classList.remove('is-invalid');
        });

        errorFeedbacks.forEach(feedback => {
            feedback.textContent = '';
        });
    }

    /**
     * Сброс формы
     */
    function resetForm() {
        // Сбрасываем список файлов, отмеченных для удаления
        resetFilesToDelete();

        const form = document.getElementById(config.formId);
        if (form) {
            form.reset();
            form.classList.remove('was-validated');
        }

        resetFormErrors();

        // Сброс предпросмотра файлов
        const filePreview = document.getElementById(config.filePreviewId);
        const newFilePreview = document.getElementById(config.newFilePreviewId);

        if (filePreview) filePreview.innerHTML = '';
        if (newFilePreview) newFilePreview.innerHTML = '';

        // Сброс сохраненных файлов
        filesDataTransfer = new DataTransfer();
        newFilesDataTransfer = new DataTransfer();

        // Сброс input файлов
        const filesInput = document.getElementById(config.filesInputId);
        const newFilesInput = document.getElementById(config.newFilesInputId);

        if (filesInput) filesInput.files = filesDataTransfer.files;
        if (newFilesInput) newFilesInput.files = newFilesDataTransfer.files;

        // Сброс Select2, если он используется
        try {
            $(`#${config.executorFieldId}`).val(null).trigger('change');
        } catch (e) {
            console.warn('Select2 не сброшен:', e);
        }

        // Сброс поля заметок
        const noteField = document.getElementById(config.noteFieldId);
        if (noteField) {
            noteField.value = '';
        }
    }

    /**
     * Инициализация загрузки файлов и предпросмотра
     */
    function initFileUploads() {
        // Обработчик обычной загрузки файлов
        const filesInput = document.getElementById(config.filesInputId);
        if (filesInput) {
            filesInput.addEventListener('change', function() {
                // Проверяем размер новых файлов
                const validation = validateFiles(this.files);
                if (showValidationErrors(validation)) {
                    // Сбрасываем input
                    this.value = '';
                    return;
                }

                // Получаем новый DataTransfer с добавленными файлами
                filesDataTransfer = addFilesToDataTransfer(this.files, filesDataTransfer);
                // Обновляем input с новыми файлами
                this.files = filesDataTransfer.files;
                // Показываем предпросмотр
                previewFiles(filesDataTransfer.files, config.filePreviewId);
            });
        }

        // Обработчик загрузки новых файлов при редактировании
        const newFilesInput = document.getElementById(config.newFilesInputId);
        if (newFilesInput) {
            newFilesInput.addEventListener('change', function() {
                // Проверяем размер новых файлов
                const validation = validateFiles(this.files);
                if (showValidationErrors(validation)) {
                    // Сбрасываем input
                    this.value = '';
                    return;
                }

                // Получаем новый DataTransfer с добавленными файлами
                newFilesDataTransfer = addFilesToDataTransfer(this.files, newFilesDataTransfer);
                // Обновляем input с новыми файлами
                this.files = newFilesDataTransfer.files;
                // Показываем предпросмотр
                previewFiles(newFilesDataTransfer.files, config.newFilePreviewId);
            });
        }

        // Настройка функции drag&drop для загрузки файлов
        setupDragDrop(config.fileContainerId, config.filesInputId);
        setupDragDrop(config.attachedFilesContainerId, config.newFilesInputId);
    }

    /**
     * Превью загружаемых файлов
     * @param {FileList} files - список файлов
     * @param {string} containerId - ID контейнера для превью
     */
    function previewFiles(files, containerId) {
        console.log(`Обновление превью для ${files.length} файлов в ${containerId}`);

        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';

        if (files.length === 0) {
            container.innerHTML = '<p class="text-muted">Нет выбранных файлов</p>';
            return;
        }

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const fileItem = document.createElement('div');
            fileItem.className = 'edo-file-item';

            // Определяем иконку в зависимости от типа файла
            const iconClass = EDO.utils.getFileIconClass(file.name);

            fileItem.innerHTML = `
                <div class="edo-file-item-icon">
                    <i class="${iconClass}"></i>
                </div>
                <div class="edo-file-item-info">
                    <div class="edo-file-item-name">${file.name}</div>
                    <div class="edo-file-item-size">${EDO.utils.formatFileSize(file.size)}</div>
                </div>
                <div class="edo-file-item-actions">
                    <button type="button" class="btn btn-sm btn-outline-danger remove-file" data-index="${i}">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;

            container.appendChild(fileItem);
        }

        // Добавляем обработчики для кнопок удаления
        container.querySelectorAll('.remove-file').forEach(button => {
            button.addEventListener('click', function() {
                const index = parseInt(this.dataset.index);
                const inputId = containerId === config.filePreviewId ? config.filesInputId : config.newFilesInputId;
                removeFileFromInput(inputId, index);
            });
        });
    }

    /**
     * Проверка всех файлов в коллекции
     * @param {FileList} files - список файлов для проверки
     * @returns {Object} результат валидации
     */
    function validateFiles(files) {
        const invalidFiles = [];

        for (let i = 0; i < files.length; i++) {
            const validation = validateFileSize(files[i]);
            if (!validation.valid) {
                invalidFiles.push(validation.message);
            }
        }

        return {
            valid: invalidFiles.length === 0,
            messages: invalidFiles
        };
    }

    /**
     * Проверка размера файла
     * @param {File} file - файл для проверки
     * @returns {Object} результат валидации
     */
    function validateFileSize(file) {
        if (file.size > MAX_FILE_SIZE) {
            const truncatedName = EDO.utils.truncateFileName(file.name);
            return {
                valid: false,
                message: `Файл "${truncatedName}" превышает максимальный размер (${EDO.utils.formatFileSize(MAX_FILE_SIZE)})`
            };
        }
        return { valid: true };
    }

    /**
     * Отображение ошибок валидации файлов
     * @param {Object} validation - результат валидации
     * @returns {boolean} true если были ошибки
     */
    function showValidationErrors(validation) {
        if (!validation.valid) {
            // Добавляем пустую строку между сообщениями
            const errorMessages = validation.messages.join('<br><br>');

            Swal.fire({
                icon: 'error',
                title: 'Ошибка при загрузке файлов',
                html: errorMessages,
                confirmButtonText: 'ОК'
            });
            return true; // Возвращаем true, если были ошибки
        }
        return false; // Возвращаем false, если ошибок не было
    }

    /**
     * Функция для добавления файлов в DataTransfer
     * @param {FileList} newFiles - новые файлы
     * @param {DataTransfer} dataTransfer - текущий DataTransfer
     * @returns {DataTransfer} обновленный DataTransfer
     */
    function addFilesToDataTransfer(newFiles, dataTransfer) {
        console.log(`Начало добавления: ${dataTransfer.files.length} существующих файлов`);

        // Проверяем размер новых файлов
        const validation = validateFiles(newFiles);
        if (showValidationErrors(validation)) {
            return dataTransfer; // Возвращаем исходный DataTransfer без изменений
        }

        // Создаем временный DataTransfer
        const tempDt = new DataTransfer();

        // Сначала добавляем существующие файлы
        for (let i = 0; i < dataTransfer.files.length; i++) {
            tempDt.items.add(dataTransfer.files[i]);
        }

        // Затем добавляем новые файлы
        for (let i = 0; i < newFiles.length; i++) {
            tempDt.items.add(newFiles[i]);
        }

        console.log(`Завершено добавление: всего ${tempDt.files.length} файлов`);

        // Возвращаем новый DataTransfer
        return tempDt;
    }

    /**
     * Удаление файла из input type="file"
     * @param {string} inputId - ID input элемента
     * @param {number} index - индекс файла
     */
    function removeFileFromInput(inputId, index) {
        const input = document.getElementById(inputId);
        if (!input || !input.files || index >= input.files.length) return;

        // Определяем какой DataTransfer использовать
        let dt = inputId === config.filesInputId ? filesDataTransfer : newFilesDataTransfer;

        // Создаем полностью новый DataTransfer
        const newDt = new DataTransfer();

        // Перебираем все файлы, кроме удаляемого
        for (let i = 0; i < dt.files.length; i++) {
            if (i !== index) {
                newDt.items.add(dt.files[i]);
            }
        }

        // Полностью заменяем старый DataTransfer на новый
        if (inputId === config.filesInputId) {
            filesDataTransfer = newDt;
        } else {
            newFilesDataTransfer = newDt;
        }

        // Обновляем input файлами из нового DataTransfer
        input.files = newDt.files;

        // Обновляем превью с новым списком файлов
        const previewId = inputId === config.filesInputId ? config.filePreviewId : config.newFilePreviewId;
        previewFiles(newDt.files, previewId);

        console.log(`Файл удален, осталось ${newDt.files.length} файлов`);
    }

    /**
     * Настройка drag-and-drop для загрузки файлов
     * @param {string} containerId - ID контейнера
     * @param {string} inputId - ID input элемента
     */
    function setupDragDrop(containerId, inputId) {
        const container = document.getElementById(containerId);
        const input = document.getElementById(inputId);

        if (!container || !input) return;

        const fileWrapper = container.querySelector('.edo-file-drop-area');
        if (!fileWrapper) return;

        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            fileWrapper.addEventListener(eventName, preventDefaults, false);
        });

        function preventDefaults(e) {
            e.preventDefault();
            e.stopPropagation();
        }

        ['dragenter', 'dragover'].forEach(eventName => {
            fileWrapper.addEventListener(eventName, highlight, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            fileWrapper.addEventListener(eventName, unhighlight, false);
        });

        function highlight() {
            fileWrapper.classList.add('highlight');
        }

        function unhighlight() {
            fileWrapper.classList.remove('highlight');
        }

        fileWrapper.addEventListener('drop', function(e) {
            handleDrop(e, inputId, fileWrapper);
        }, false);

        function handleDrop(e, inputId, fileWrapper) {
            const dt = e.dataTransfer;
            const droppedFiles = dt.files;

            // Получаем актуальный DataTransfer
            let currentDataTransfer = inputId === config.filesInputId ? filesDataTransfer : newFilesDataTransfer;

            console.log(`Перетащено ${droppedFiles.length} файлов. Уже было ${currentDataTransfer.files.length}`);

            // Проверяем размер файлов
            const validation = validateFiles(droppedFiles);
            if (showValidationErrors(validation)) {
                // Сбрасываем стили и возвращаемся без изменений
                fileWrapper.classList.remove('highlight');
                return;
            }

            // Создаем временный DataTransfer для добавления новых файлов
            const tempDt = new DataTransfer();

            // Сначала добавляем существующие файлы из текущего DataTransfer
            for (let i = 0; i < currentDataTransfer.files.length; i++) {
                tempDt.items.add(currentDataTransfer.files[i]);
            }

            // Затем добавляем новые файлы
            for (let i = 0; i < droppedFiles.length; i++) {
                tempDt.items.add(droppedFiles[i]);
            }

            // Обновляем глобальный DataTransfer
            if (inputId === config.filesInputId) {
                filesDataTransfer = tempDt;
            } else {
                newFilesDataTransfer = tempDt;
            }

            // Обновляем input с новыми файлами
            const input = document.getElementById(inputId);
            input.files = tempDt.files;

            console.log(`После добавления: всего ${tempDt.files.length} файлов`);

            // Обновляем превью
            const previewId = inputId === config.filesInputId ? config.filePreviewId : config.newFilePreviewId;
            previewFiles(tempDt.files, previewId);
        }
    }

    // Публичный API модуля
    return {
        init: init,
        openCreateModal: openCreateModal,
        openEditModal: openEditModal,
        loadUsers: loadUsers,
        loadFiles: loadFiles,
        resetForm: resetForm,
        deleteFile: deleteFile
    };
})();
