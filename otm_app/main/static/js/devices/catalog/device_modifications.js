/**
 * Модуль управления модификациями устройства.
 * Отвечает за добавление, редактирование и удаление модификаций.
 */
const DeviceModificationsManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    addModal: null,
    editModal: null,

    // Свойства для пагинации
    paginationConfig: {
        currentPage: 1,
        perPage: 10,
        totalPages: 1,
        totalCount: 0,
        searchQuery: '',
        isLoading: false
    },
    searchTimeout: null, // Для debounce поиска

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            this.config = config;
            this.bindEvents();
            this.initModals();
            this.initPagination();

            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceModificationsManager:', error);
            return false;
        }
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ МОДАЛЬНЫХ ОКОН
    // =========================================================================

    initModals: function() {
        // Модальное окно добавления
        const addModalElement = document.getElementById('addModificationModal');
        if (addModalElement && typeof bootstrap !== 'undefined') {
            this.addModal = new bootstrap.Modal(addModalElement);

            // Навешиваем "когда модалка уже открылась" → фокус на инпут:
            $(addModalElement).on('shown.bs.modal', () => {
                $('#newModCode').focus();
            });
        }

        // Модальное окно редактирования
        const editModalElement = document.getElementById('editModificationModal');
        if (editModalElement && typeof bootstrap !== 'undefined') {
            this.editModal = new bootstrap.Modal(editModalElement);

            // Навешиваем "когда модалка уже открылась" → фокус на инпут:
            $(editModalElement).on('shown.bs.modal', () => {
                $('#editModCode').focus();
            });
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ (ОБНОВЛЕННЫЕ СЕЛЕКТОРЫ)
    // =========================================================================

    bindEvents: function() {
        // =============================================================
        // ДОБАВЛЕНИЕ МОДИФИКАЦИИ
        // =============================================================

        // Кнопка добавления модификации в sidebar
        $(document).on('click', '#addModificationBtn', () => {
            this.openAddModal();
        });

        // Кнопка сохранения новой модификации
        $(document).on('click', '#saveNewModification', () => {
            this.handleSaveModification();
        });

        // Предварительный просмотр кода при вводе (добавление)
        $(document).on('input', '#newModCode', () => {
            this.updateCodePreview('#newModCode', '#fullCodePreview', '#codePreview');
        });

        // Сброс формы при закрытии модального окна добавления
        $('#addModificationModal').on('hidden.bs.modal', () => {
            this.resetForm('#addModificationForm', '#codePreview');
        });

        // =============================================================
        // РЕДАКТИРОВАНИЕ МОДИФИКАЦИИ (ОБНОВЛЕННЫЕ СЕЛЕКТОРЫ)
        // =============================================================

        // Кнопки редактирования модификации в sidebar
        $(document).on('click', '.device-mod-edit-btn', (e) => {
            e.stopPropagation(); // Предотвращаем клик по карточке

            // Ищем ближайший родительский элемент модификации
            const $modItem = $(e.currentTarget).closest('.device-modification-item');
            if ($modItem.length === 0) {
                console.error('Не найдена карточка модификации для редактирования');
                return;
            }

            const modId = $modItem.data('mod-id');
            this.openEditModal(modId);
        });

        // Кнопка сохранения изменений модификации
        $(document).on('click', '#saveEditModification', () => {
            this.handleEditModification();
        });

        // Предварительный просмотр кода при вводе (редактирование)
        $(document).on('input', '#editModCode', () => {
            this.updateCodePreview('#editModCode', '#editFullCodePreview', '#editCodePreview');
        });

        // Сброс формы при закрытии модального окна редактирования
        $('#editModificationModal').on('hidden.bs.modal', () => {
            this.resetForm('#editModificationForm', '#editCodePreview');
        });

        // =============================================================
        // УДАЛЕНИЕ МОДИФИКАЦИИ (ОБНОВЛЕННЫЕ СЕЛЕКТОРЫ)
        // =============================================================

        // Кнопки удаления модификации в sidebar
        $(document).on('click', '.device-mod-delete-btn', (e) => {
            e.stopPropagation(); // Предотвращаем клик по карточке

            // Ищем ближайший родительский элемент модификации
            const $modItem = $(e.currentTarget).closest('.device-modification-item');
            if ($modItem.length === 0) {
                console.error('Не найдена карточка модификации для удаления');
                return;
            }

            const modId = $modItem.data('mod-id');
            this.handleDeleteModification(modId);
        });

        // =============================================================
        // ОБЩИЕ ОБРАБОТЧИКИ
        // =============================================================

        // Очистка ошибок при изменении полей
        $(document).on('input', '#addModificationForm input, #addModificationForm textarea, #editModificationForm input, #editModificationForm textarea', (e) => {
            this.clearFieldError($(e.target));
        });
    },

    // =========================================================================
    // УПРАВЛЕНИЕ МОДАЛЬНЫМИ ОКНАМИ
    // =========================================================================

    openAddModal: function() {
        if (this.addModal) {
            this.addModal.show();
        }
    },

    openEditModal: function(modId) {
        // Получаем данные модификации из карточки в sidebar (обновленные селекторы)
        const $modItem = $(`.device-modification-item[data-mod-id="${modId}"]`);

        if ($modItem.length === 0) {
            this.showNotification('error', 'Ошибка!', 'Модификация не найдена');
            console.error('Карточка модификации не найдена для ID:', modId);
            return;
        }

        // Используем .attr() вместо .data() для более надежного получения значений
        const modCode = this.getDataAttribute($modItem, 'mod-code');
        const modName = this.getDataAttribute($modItem, 'mod-name');
        const alterModCode = this.getDataAttribute($modItem, 'alter-mod-code');
        const secModCode = this.getDataAttribute($modItem, 'sec-mod-code');

        // Заполняем форму редактирования
        $('#editModId').val(modId);
        $('#editModCode').val(modCode);
        $('#editModName').val(modName);
        $('#editAlterModCode').val(alterModCode);
        $('#editSecModCode').val(secModCode);

        // Обновляем предварительный просмотр
        this.updateCodePreview('#editModCode', '#editFullCodePreview', '#editCodePreview');

        // Показываем модальное окно
        if (this.editModal) {
            this.editModal.show();
        }
    },

    closeAddModal: function() {
        if (this.addModal) {
            // Убираем фокус со всех элементов внутри модального окна
            $('#addModificationModal').find('*').blur();

            // Сбрасываем фокус с документа
            if (document.activeElement) {
                document.activeElement.blur();
            }

            // Скрываем модальное окно
            this.addModal.hide();

            // Дополнительно убираем фокус после небольшой задержки
            setTimeout(() => {
                if (document.activeElement && document.activeElement.closest('#addModificationModal')) {
                    document.activeElement.blur();
                }
            }, 100);
        }
    },

    closeEditModal: function() {
        if (this.editModal) {
            // Убираем фокус со всех элементов внутри модального окна
            $('#editModificationModal').find('*').blur();

            // Сбрасываем фокус с документа
            if (document.activeElement) {
                document.activeElement.blur();
            }

            // Скрываем модальное окно
            this.editModal.hide();

            // Дополнительно убираем фокус после небольшой задержки
            setTimeout(() => {
                if (document.activeElement && document.activeElement.closest('#editModificationModal')) {
                    document.activeElement.blur();
                }
            }, 100);
        }
    },

    // =========================================================================
    // РАБОТА С ФОРМАМИ
    // =========================================================================

    resetForm: function(formSelector, previewSelector) {
        const form = document.querySelector(formSelector);
        if (form) {
            form.reset();
            this.clearAllErrors(formSelector);
            $(previewSelector).addClass('d-none');
        }
    },

    getDataAttribute: function($element, attributeName) {
        // Сначала пробуем получить через .attr()
        let value = $element.attr(`data-${attributeName}`);

        // Если не получилось или значение null/undefined, пробуем через .data()
        if (value === undefined || value === null) {
            value = $element.data(attributeName);
        }

        // Если все еще null/undefined, возвращаем пустую строку
        if (value === undefined || value === null || value === 'undefined' || value === 'null') {
            return '';
        }

        // Преобразуем в строку и очищаем
        const result = String(value).trim();
        return result;
    },

    safeDataValue: function(value) {
        if (value === undefined || value === null || value === 'undefined' || value === 'null') {
            return '';
        }
        return String(value);
    },

    getFormData: function(formSelector) {
        const form = document.querySelector(formSelector);
        const formData = new FormData(form);

        // Получаем device_id из кнопки (для добавления) или из конфигурации
        if (formSelector === '#addModificationForm') {
            const deviceId = $('#addModificationBtn').data('device-id');
            formData.append('device_id', deviceId);
        }

        return formData;
    },

    validateForm: function(formSelector) {
        const isEdit = formSelector === '#editModificationForm';
        const prefix = isEdit ? 'edit' : 'new';

        const modCode = $(`#${prefix}ModCode`).val().trim();
        const modName = $(`#${prefix}ModName`).val().trim();
        let isValid = true;

        // Проверка кода модификации
        if (!modCode) {
            this.showFieldError(`#${prefix}ModCode`, 'Код модификации обязателен для заполнения');
            isValid = false;
        } else if (modCode.length > 10) {
            this.showFieldError(`#${prefix}ModCode`, 'Код модификации не может быть длиннее 10 символов');
            isValid = false;
        }

        // Проверка названия модификации
        if (!modName) {
            this.showFieldError(`#${prefix}ModName`, 'Название модификации обязательно для заполнения');
            isValid = false;
        } else if (modName.length > 350) {
            this.showFieldError(`#${prefix}ModName`, 'Название модификации слишком длинное');
            isValid = false;
        }

        return isValid;
    },

    // =========================================================================
    // ПРЕДВАРИТЕЛЬНЫЙ ПРОСМОТР КОДА
    // =========================================================================

    updateCodePreview: function(inputSelector, previewSelector, containerSelector) {
        const inputValue = $(inputSelector).val();
        const modCode = (inputValue || '').trim();

        const seriesCode = this.config.seriesName; // "Бреслер-0107.200"

        if (modCode) {
            const fullCode = `${seriesCode}.${modCode}`;
            $(previewSelector).text(fullCode);
            $(containerSelector).removeClass('d-none');
        } else {
            $(containerSelector).addClass('d-none');
        }
    },

    // =========================================================================
    // РАБОТА С ОШИБКАМИ
    // =========================================================================

    showFieldError: function(fieldSelector, message) {
        const $field = $(fieldSelector);
        const $errorDiv = $field.siblings('.invalid-feedback');

        $field.addClass('is-invalid');
        $errorDiv.text(message);
    },

    clearFieldError: function($field) {
        $field.removeClass('is-invalid');
        $field.siblings('.invalid-feedback').text('');
    },

    clearAllErrors: function(formSelector) {
        $(`${formSelector} .form-control`).removeClass('is-invalid');
        $(`${formSelector} .invalid-feedback`).text('');
    },

    showFormErrors: function(errors, isEdit = false) {
        const prefix = isEdit ? 'edit' : 'new';

        // Очищаем предыдущие ошибки
        this.clearAllErrors(isEdit ? '#editModificationForm' : '#addModificationForm');

        // Показываем ошибки для каждого поля
        for (const [field, messages] of Object.entries(errors)) {
            const message = Array.isArray(messages) ? messages[0] : messages;

            switch (field) {
                case 'mod_code':
                    this.showFieldError(`#${prefix}ModCode`, message);
                    break;
                case 'mod_name':
                    this.showFieldError(`#${prefix}ModName`, message);
                    break;
                case 'alter_mod_code':
                    this.showFieldError(`#${prefix}AlterModCode`, message);
                    break;
                case 'SEC_mod_code':
                    this.showFieldError(`#${prefix}SecModCode`, message);
                    break;
                default:
                    console.warn(`Неизвестное поле ошибки: ${field}`);
            }
        }
    },

    // =========================================================================
    // ДОБАВЛЕНИЕ МОДИФИКАЦИИ
    // =========================================================================

    handleSaveModification: function() {
        // Валидируем форму
        if (!this.validateForm('#addModificationForm')) {
            return;
        }

        // Показываем состояние загрузки
        this.setButtonLoading('#saveNewModification', true);

        // Получаем данные формы
        const formData = this.getFormData('#addModificationForm');
        const deviceId = $('#addModificationBtn').data('device-id');

        // Отправляем запрос
        const url = `/devices/catalog/devices_relay_terminals/${deviceId}/add-modification/`;

        fetch(url, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            this.setButtonLoading('#saveNewModification', false);

            if (data.success) {
                this.handleSuccessfulSave(data.modification);
            } else {
                this.handleSaveError(data, false);
            }
        })
        .catch(error => {
            this.setButtonLoading('#saveNewModification', false);
            console.error('Ошибка при сохранении модификации:', error);
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при сохранении модификации');
        });
    },

    handleSuccessfulSave: function(modificationData) {
        // Закрываем модальное окно
        this.closeAddModal();

        // Показываем уведомление об успехе
        this.showNotification('success', 'Успешно!', 'Модификация была успешно создана');

        // Обновляем список модификаций в sidebar
        this.refreshCurrentPage();

        // Обновляем счетчик
        this.updateModificationsCount();
    },

    handleSaveError: function(data, isEdit = false) {
        if (data.errors) {
            // Показываем ошибки валидации
            this.showFormErrors(data.errors, isEdit);
        } else {
            // Показываем общую ошибку
            this.showNotification('error', 'Ошибка!', data.message || 'Не удалось сохранить модификацию');
        }
    },

    // =========================================================================
    // РЕДАКТИРОВАНИЕ МОДИФИКАЦИИ
    // =========================================================================

    handleEditModification: function() {
        // Валидируем форму
        if (!this.validateForm('#editModificationForm')) {
            return;
        }

        // Показываем состояние загрузки
        this.setButtonLoading('#saveEditModification', true);

        // Получаем данные формы
        const formData = this.getFormData('#editModificationForm');
        const modId = $('#editModId').val();
        const deviceId = this.config.deviceId;

        // Отправляем запрос
        const url = `/devices/catalog/devices_relay_terminals/${deviceId}/edit-modification/${modId}/`;

        fetch(url, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            this.setButtonLoading('#saveEditModification', false);

            if (data.success) {
                this.handleSuccessfulEdit(data.modification);
            } else {
                this.handleSaveError(data, true);
            }
        })
        .catch(error => {
            this.setButtonLoading('#saveEditModification', false);
            console.error('Ошибка при редактировании модификации:', error);
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при редактировании модификации');
        });
    },

    handleSuccessfulEdit: function(modificationData) {
        // Закрываем модальное окно
        this.closeEditModal();

        // Показываем уведомление об успехе
        this.showNotification('success', 'Успешно!', 'Модификация была успешно отредактирована');

        // Обновляем карточку модификации в sidebar
        this.refreshCurrentPage();

        // Обновляем бейджи в DeviceDetailManager, если эта модификация активна
        this.updateDetailBadgesIfActive(modificationData);
    },

    // =========================================================================
    // УДАЛЕНИЕ МОДИФИКАЦИИ
    // =========================================================================

    handleDeleteModification: function(modId) {
        // Получаем название модификации для подтверждения (обновленные селекторы)
        const $modItem = $(`.device-modification-item[data-mod-id="${modId}"]`);
        const modCode = $modItem.data('mod-code');
        const modName = $modItem.data('mod-name');

        // Показываем диалог подтверждения
        this.showConfirmDialog(
            'Удалить модификацию?',
            `Вы действительно хотите удалить модификацию "${modCode}" (${modName})?\n\nЭто действие нельзя отменить!`,
            'Да, удалить!',
            'Отмена'
        ).then((result) => {
            if (result.isConfirmed) {
                this.performDeleteModification(modId);
            }
        });
    },

    performDeleteModification: function(modId) {
        const deviceId = this.config.deviceId;
        const url = `/devices/catalog/devices_relay_terminals/${deviceId}/delete-modification/${modId}/`;

        fetch(url, {
            method: 'POST',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                this.handleSuccessfulDelete(modId);
            } else {
                this.showNotification('error', 'Ошибка!', data.message || 'Не удалось удалить модификацию');
            }
        })
        .catch(error => {
            console.error('Ошибка при удалении модификации:', error);
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при удалении модификации');
        });
    },

    handleSuccessfulDelete: function(modId) {
        // Показываем уведомление об успехе
        this.showNotification('success', 'Удалено!', 'Модификация была успешно удалена');

        // Удаляем карточку модификации с анимацией
        this.refreshCurrentPage();

        // Сбросит DeviceDetailManager, если мы удалили активную модификацию
        this.updateDetailAfterDelete(modId);

        DeviceDetailManager.updateContentHeader(this.config.seriesName, 'Серия устройства', 'series');
    },

    // =========================================================================
    // ОБНОВЛЕНИЕ ИНТЕРФЕЙСА (АДАПТИРОВАНО ДЛЯ SIDEBAR)
    // =========================================================================

    addModificationToList: function(modificationData) {
        const $container = $('#modificationsList');

        // Создаем HTML для новой модификации (новая структура sidebar)
        const modificationHtml = this.createModificationHtml(modificationData);

        // Добавляем новую модификацию в конец списка
        $container.append(modificationHtml);

        // Добавляем анимацию появления
        const $newMod = $container.children().last();
        $newMod.addClass('modification-fade-in');

        // Уведомляем DeviceFiltersManager об изменениях (если есть)
        setTimeout(() => {
            if (typeof DeviceFiltersManager !== 'undefined' &&
                typeof DeviceFiltersManager.updateModificationsInfo === 'function') {
                DeviceFiltersManager.updateModificationsInfo();
            }
        }, 100);
    },

    updateModificationItem: function(modificationData) {
        const $modItem = $(`.device-modification-item[data-mod-id="${modificationData.id}"]`);

        if ($modItem.length === 0) {
            console.error('Карточка модификации не найдена для обновления');
            return;
        }

        // Безопасно обрабатываем все значения
        const modCode = this.safeDataValue(modificationData.mod_code);
        const modName = this.safeDataValue(modificationData.mod_name);
        const alterModCode = this.safeDataValue(modificationData.alter_mod_code);
        const secModCode = this.safeDataValue(modificationData.SEC_mod_code);

        // Обновляем data-атрибуты используя .attr() для надежности
        $modItem.attr('data-mod-code', modCode);
        $modItem.attr('data-mod-name', modName);
        $modItem.attr('data-alter-mod-code', alterModCode);
        $modItem.attr('data-sec-mod-code', secModCode);

        // Также очищаем кэш jQuery data()
        $modItem.removeData('mod-code');
        $modItem.removeData('mod-name');
        $modItem.removeData('alter-mod-code');
        $modItem.removeData('sec-mod-code');

        // Обновляем содержимое карточки
        const newInnerHtml = this.createModificationContentHtml(modificationData);

        // Заменяем содержимое карточки
        $modItem.html(newInnerHtml);

        // Добавляем анимацию обновления
        $modItem.addClass('modification-fade-in');
        setTimeout(() => {
            $modItem.removeClass('modification-fade-in');
        }, 400);
    },

    // Обновляет бейджи в DeviceDetailManager(в параметрах и компонентах), при редактировании активной модификации
    updateDetailBadgesIfActive: function(modificationData) {
        // Проверяем, что DeviceDetailManager существует и в нём есть currentSelection
        if (
            typeof DeviceDetailManager !== 'undefined' &&
            DeviceDetailManager.currentSelection &&
            DeviceDetailManager.currentSelection.modId === modificationData.id
        ) {
            // Обновляем текущую выбранную модификацию в DeviceDetailManager
            DeviceDetailManager.currentSelection.modCode = modificationData.mod_code;
            DeviceDetailManager.currentSelection.modName = modificationData.mod_name;

            // Вызываем updateBadges, чтобы бейджи «Параметров» и «Компонентов» получили новый full_code
            DeviceDetailManager.updateBadges('modification', {
                full_code: modificationData.full_code
            });
        }
    },

    // Сбрасывает DeviceDetailManager в состояние «серии», если удалена активная модификация
    updateDetailAfterDelete: function(modId) {
        // Проверяем, что DeviceDetailManager существует и в нем есть выбор
        if (
            typeof DeviceDetailManager !== 'undefined' &&
            DeviceDetailManager.currentSelection &&
            DeviceDetailManager.currentSelection.modId === modId
        ) {
            // Сбрасываем выбор модификации
            DeviceDetailManager.currentSelection = null;

            // Заново подгружаем данные серии
            DeviceDetailManager.loadSeriesData();

            // Обновляем бейджи на «series»
            DeviceDetailManager.updateBadges('series', {});

            // Активируем серию в sidebar
            $('.device-modification-item--series').addClass('active');
        }
    },

    removeModificationFromList: function(modId) {
        const $modItem = $(`.device-modification-item[data-mod-id="${modId}"]`);

        if ($modItem.length === 0) {
            return;
        }

        // Анимация исчезновения
        $modItem.fadeOut(300, function() {
            $(this).remove();

            // Проверяем, остались ли модификации (исключая серию)
            const remainingMods = $('#modificationsList .device-modification-item:not(.device-modification-item--series)').length;
            $('.device-count-badge').text(remainingMods);

            // Уведомляем DeviceFiltersManager ПОСЛЕ завершения удаления
            if (typeof DeviceFiltersManager !== 'undefined' &&
                typeof DeviceFiltersManager.updateModificationsInfo === 'function') {
                DeviceFiltersManager.updateModificationsInfo();
            }
        });
    },

    createModificationHtml: function(data) {
        // Безопасно обрабатываем все значения
        const modCode = this.safeDataValue(data.mod_code);
        const modName = this.safeDataValue(data.mod_name);
        const alterModCode = this.safeDataValue(data.alter_mod_code);
        const secModCode = this.safeDataValue(data.SEC_mod_code);
        const fullCode = this.safeDataValue(data.full_code);

        const secCodeHtml = secModCode ?
            `<div class="device-mod-sec">
                <span class="device-mod-sec-badge">ШЭТ: ${secModCode}</span>
            </div>` : '';

        const alterCodeHtml = alterModCode ?
            `<div class="device-mod-alt">
                <small>
                    <i class="fas fa-info-circle"></i>
                    Альт. код: ${alterModCode}
                </small>
            </div>` : '';

        return `
            <div class="device-modification-item"
                 data-mod-id="${data.id}"
                 data-mod-code="${modCode}"
                 data-mod-name="${modName}"
                 data-alter-mod-code="${alterModCode}"
                 data-sec-mod-code="${secModCode}">
                
                <div class="device-mod-code">${fullCode}</div>
                <div class="device-mod-name">${modName}</div>
                                
                ${alterCodeHtml}
                ${secCodeHtml}
                
                <!-- Кнопки действий -->
                <div class="device-mod-actions">
                    <button type="button"
                            class="device-mod-action-btn device-mod-edit-btn"
                            data-mod-id="${data.id}"
                            title="Редактировать модификацию">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button"
                            class="device-mod-action-btn device-mod-delete-btn"
                            data-mod-id="${data.id}"
                            title="Удалить модификацию">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `;
    },

    createModificationContentHtml: function(data) {
        // Безопасно обрабатываем все значения
        const modCode = this.safeDataValue(data.mod_code);
        const modName = this.safeDataValue(data.mod_name);
        const alterModCode = this.safeDataValue(data.alter_mod_code);
        const secModCode = this.safeDataValue(data.SEC_mod_code);
        const fullCode = this.safeDataValue(data.full_code);

        const secCodeHtml = secModCode ?
            `<div class="device-mod-sec">
                <span class="device-mod-sec-badge">ШЭТ: ${secModCode}</span>
            </div>` : '';

        const alterCodeHtml = alterModCode ?
            `<div class="device-mod-alt">
                <small>
                    <i class="fas fa-info-circle"></i>
                    Альт. код: ${alterModCode}
                </small>
            </div>` : '';

        return `
            <div class="device-mod-code">${fullCode}</div>
            <div class="device-mod-name">${modName}</div>
                        
            ${alterCodeHtml}
            ${secCodeHtml}
            
            <!-- Кнопки действий -->
            <div class="device-mod-actions">
                <button type="button"
                        class="device-mod-action-btn device-mod-edit-btn"
                        data-mod-id="${data.id}"
                        title="Редактировать модификацию">
                    <i class="fas fa-edit"></i>
                </button>
                <button type="button"
                        class="device-mod-action-btn device-mod-delete-btn"
                        data-mod-id="${data.id}"
                        title="Удалить модификацию">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        `;
    },

    updateModificationsCount: function() {
        // Считаем модификации (исключая серию)
        const currentCount = $('#modificationsList .device-modification-item:not(.device-modification-item--series)').length;
        $('.device-count-badge').text(currentCount);
    },

    // =========================================================================
    // СОСТОЯНИЕ ЗАГРУЗКИ КНОПОК
    // =========================================================================

    setButtonLoading: function(buttonSelector, loading) {
        const $button = $(buttonSelector);

        if (loading) {
            $button.addClass('btn-loading').prop('disabled', true);
        } else {
            $button.removeClass('btn-loading').prop('disabled', false);
        }
    },

    // =========================================================================
    // УТИЛИТЫ
    // =========================================================================

    getCookie: function(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    },

    showNotification: function(type, title, text) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: title,
                text: text,
                icon: type,
                allowOutsideClick: true,
                allowEscapeKey: true,
                focusConfirm: false,
                // Убираем фокус после закрытия
                willClose: () => {
                    // Убираем фокус с активного элемента перед закрытием
                    if (document.activeElement) {
                        document.activeElement.blur();
                    }
                }
            });
        } else {
            // Fallback для случая, если SweetAlert2 недоступен
            alert(`${title}: ${text}`);
        }
    },

    showConfirmDialog: function(title, text, confirmText = 'Да', cancelText = 'Отмена') {
        if (typeof Swal !== 'undefined') {
            return Swal.fire({
                title: title,
                text: text,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                cancelButtonColor: '#6c757d',
                confirmButtonText: confirmText,
                cancelButtonText: cancelText,
                allowOutsideClick: true,
                allowEscapeKey: true,
                focusConfirm: false,
                focusCancel: false,
                // Убираем фокус после закрытия
                willClose: () => {
                    if (document.activeElement) {
                        document.activeElement.blur();
                    }
                }
            });
        } else {
            // Fallback для случая, если SweetAlert2 недоступен
            return Promise.resolve({ isConfirmed: confirm(`${title}\n${text}`) });
        }
    },


    // =========================================================================
    // ПАГИНАЦИЯ И ПОИСК МОДИФИКАЦИЙ
    // =========================================================================

    /**
     * Инициализация пагинации модификаций
     */
    initPagination: function() {
        // Привязываем обработчики для поиска
        this.bindSearchEvents();

        // Загружаем первую страницу модификаций
        this.loadModificationsPage(1, '');
    },

    /**
     * Привязка событий для поиска
     */
    bindSearchEvents: function() {
        // Поиск модификаций с debounce
        $(document).on('input', '#modificationsSearch', (e) => {
            const searchQuery = $(e.target).val().trim();

            // Показываем/скрываем кнопку очистки
            this.toggleClearButton(searchQuery);

            // Очищаем предыдущий таймаут
            if (this.searchTimeout) {
                clearTimeout(this.searchTimeout);
            }

            // Устанавливаем новый таймаут для debounce (300ms)
            this.searchTimeout = setTimeout(() => {
                this.handleSearch(searchQuery);
            }, 300);
        });

        // Обработчики для пагинации
        $(document).on('click', '.modifications-pagination .page-link', (e) => {
            e.preventDefault();

            const $link = $(e.currentTarget);
            const page = $link.data('page');

            if (page && !$link.parent().hasClass('disabled')) {
                this.loadModificationsPage(page, this.paginationConfig.searchQuery);
            }
        });

        // Кнопка очистки поиска
        $(document).on('click', '#clearModificationsSearch', () => {
            this.clearSearch();
        });

        // Очистка поиска по Escape
        $(document).on('keydown', '#modificationsSearch', (e) => {
            if (e.key === 'Escape') {
                this.clearSearch();
            }
        });
    },

    /**
     * Обработка поиска
     */
    handleSearch: function(searchQuery) {
        // Сбрасываем на первую страницу при новом поиске
        this.paginationConfig.currentPage = 1;
        this.paginationConfig.searchQuery = searchQuery;

        // Загружаем результаты поиска
        this.loadModificationsPage(1, searchQuery);
    },

    /**
     * Загрузка страницы модификаций
     */
    loadModificationsPage: function(page = 1, search = '') {
        // Предотвращаем множественные запросы
        if (this.paginationConfig.isLoading) {
            return;
        }

        this.paginationConfig.isLoading = true;
        this.showModificationsLoading();

        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/modifications/paginated/`;
        const params = new URLSearchParams({
            page: page,
            per_page: this.paginationConfig.perPage,
            search: search
        });

        fetch(`${url}?${params}`)
            .then(response => response.json())
            .then(data => {
                this.paginationConfig.isLoading = false;
                this.hideModificationsLoading();

                if (data.success) {
                    this.handleModificationsPageLoaded(data.data);
                } else {
                    console.error('Ошибка загрузки модификаций:', data.error);
                    this.showModificationsError('Ошибка загрузки модификаций');
                }
            })
            .catch(error => {
                this.paginationConfig.isLoading = false;
                this.hideModificationsLoading();
                console.error('Ошибка при загрузке модификаций:', error);
                this.showModificationsError('Ошибка сети при загрузке модификаций');
            });
    },

    /**
     * Обработка загруженной страницы модификаций
     */
    handleModificationsPageLoaded: function(data) {
        // Обновляем конфигурацию пагинации
        this.paginationConfig.currentPage = data.pagination.current_page;
        this.paginationConfig.totalPages = data.pagination.total_pages;
        this.paginationConfig.totalCount = data.pagination.total_count;
        this.paginationConfig.searchQuery = data.search;

        // Обновляем список модификаций
        this.updateModificationsList(data.modifications);

        // Обновляем пагинацию
        this.updatePaginationControls(data.pagination);

        // Обновляем счетчик
        this.updateModificationsCounter(data.pagination.total_count);
    },

    /**
     * Обновление списка модификаций
     */
    updateModificationsList: function(modifications) {
        const $container = $('#modificationsList');

        if (!modifications || modifications.length === 0) {
            // Показываем empty state
            $container.html(`
                <div class="device-empty-state" id="modifications-empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Модификации не найдены</p>
                    ${this.paginationConfig.searchQuery ? 
                        `<small class="text-muted">Попробуйте изменить поисковый запрос</small>` : 
                        ''
                    }
                </div>
            `);
            return;
        }

        // Генерируем HTML для модификаций
        let html = '';
        modifications.forEach(mod => {
            html += this.createModificationHtml(mod);
        });

        // Обновляем контейнер с анимацией
        $container.fadeOut(150, () => {
            $container.html(html).fadeIn(150);
        });
    },

    /**
     * Обновление элементов управления пагинацией
     */
    updatePaginationControls: function(pagination) {
        const $paginationContainer = $('#modificationsPagination');

        // Если только одна страница или нет модификаций, скрываем пагинацию
        if (pagination.total_pages <= 1) {
            $paginationContainer.hide();
            return;
        }

        let paginationHtml = '<nav aria-label="Навигация по модификациям"><ul class="pagination pagination-sm modifications-pagination">';

        // Кнопка "Предыдущая"
        if (pagination.has_previous) {
            paginationHtml += `
                <li class="page-item">
                    <a class="page-link" href="#" data-page="${pagination.previous_page_number}">
                        <i class="fas fa-chevron-left"></i>
                    </a>
                </li>
            `;
        } else {
            paginationHtml += `
                <li class="page-item disabled">
                    <span class="page-link"><i class="fas fa-chevron-left"></i></span>
                </li>
            `;
        }

        // Номера страниц (умная логика отображения)
        const visiblePages = this.calculateVisiblePages(pagination.current_page, pagination.total_pages);

        visiblePages.forEach(pageNum => {
            if (pageNum === '...') {
                paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            } else {
                const isActive = pageNum === pagination.current_page;
                paginationHtml += `
                    <li class="page-item ${isActive ? 'active' : ''}">
                        <a class="page-link" href="#" data-page="${pageNum}">${pageNum}</a>
                    </li>
                `;
            }
        });

        // Кнопка "Следующая"
        if (pagination.has_next) {
            paginationHtml += `
                <li class="page-item">
                    <a class="page-link" href="#" data-page="${pagination.next_page_number}">
                        <i class="fas fa-chevron-right"></i>
                    </a>
                </li>
            `;
        } else {
            paginationHtml += `
                <li class="page-item disabled">
                    <span class="page-link"><i class="fas fa-chevron-right"></i></span>
                </li>
            `;
        }

        paginationHtml += '</ul></nav>';

        $paginationContainer.html(paginationHtml).show();
    },

    /**
     * Вычисление видимых страниц для пагинации
     */
    calculateVisiblePages: function(currentPage, totalPages) {
        const pages = [];
        const maxVisiblePages = 7; // Максимум видимых страниц

        if (totalPages <= maxVisiblePages) {
            // Если страниц мало, показываем все
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            // Умная логика для большого количества страниц
            const halfVisible = Math.floor(maxVisiblePages / 2);

            pages.push(1); // Всегда показываем первую страницу

            let startPage = Math.max(2, currentPage - halfVisible);
            let endPage = Math.min(totalPages - 1, currentPage + halfVisible);

            // Добавляем многоточие после первой страницы если нужно
            if (startPage > 2) {
                pages.push('...');
            }

            // Добавляем страницы в середине
            for (let i = startPage; i <= endPage; i++) {
                if (i !== 1 && i !== totalPages) {
                    pages.push(i);
                }
            }

            // Добавляем многоточие перед последней страницей если нужно
            if (endPage < totalPages - 1) {
                pages.push('...');
            }

            if (totalPages > 1) {
                pages.push(totalPages); // Всегда показываем последнюю страницу
            }
        }

        return pages;
    },

    /**
     * Обновление счетчика модификаций
     */
    updateModificationsCounter: function(count) {
        $('.device-count-badge').text(count);
    },

    /**
     * Показать состояние загрузки
     */
    showModificationsLoading: function() {
        const $container = $('#modificationsList');
        const loadingHtml = `
            <div class="modifications-loading-state">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
                <p class="mt-2 mb-0">Загрузка модификаций...</p>
            </div>
        `;
        $container.html(loadingHtml);
    },

    /**
     * Скрыть состояние загрузки
     */
    hideModificationsLoading: function() {
        $('.modifications-loading-state').remove();
    },

    /**
     * Показать ошибку загрузки
     */
    showModificationsError: function(message) {
        const $container = $('#modificationsList');
        const errorHtml = `
            <div class="device-empty-state">
                <i class="fas fa-exclamation-triangle text-warning"></i>
                <p>${message}</p>
                <button class="btn btn-sm btn-outline-primary mt-2" onclick="DeviceModificationsManager.retryLoad()">
                    <i class="fas fa-redo"></i> Попробовать снова
                </button>
            </div>
        `;
        $container.html(errorHtml);
    },

    /**
     * Повторная попытка загрузки
     */
    retryLoad: function() {
        this.loadModificationsPage(this.paginationConfig.currentPage, this.paginationConfig.searchQuery);
    },

    /**
     * Обновление списка после изменений (переопределяем старые методы)
     */
    refreshCurrentPage: function() {
        this.loadModificationsPage(this.paginationConfig.currentPage, this.paginationConfig.searchQuery);
    },

    /**
     * Показать/скрыть кнопку очистки поиска
     */
    toggleClearButton: function(searchQuery) {
        const $clearBtn = $('#clearModificationsSearch');

        if (searchQuery && searchQuery.length > 0) {
            $clearBtn.addClass('show').show();
        } else {
            $clearBtn.removeClass('show');
            // Скрываем с небольшой задержкой для плавности анимации
            setTimeout(() => {
                if (!$clearBtn.hasClass('show')) {
                    $clearBtn.hide();
                }
            }, 200);
        }
    },

    /**
     * Очистить поиск
     */
    clearSearch: function() {
        const $searchInput = $('#modificationsSearch');
        const $clearBtn = $('#clearModificationsSearch');

        // Очищаем поле поиска
        $searchInput.val('').focus();

        // Скрываем кнопку очистки
        $clearBtn.removeClass('show');
        setTimeout(() => {
            $clearBtn.hide();
        }, 200);

        // Сбрасываем поиск и загружаем первую страницу
        this.paginationConfig.searchQuery = '';
        this.paginationConfig.currentPage = 1;
        this.loadModificationsPage(1, '');
    },
};
