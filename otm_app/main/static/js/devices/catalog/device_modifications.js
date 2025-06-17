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

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            this.config = config;
            this.bindEvents();
            this.initModals();

            // console.log('✅ DeviceModificationsManager инициализирован');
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

            // Навешиваем “когда модалка уже открылась” → фокус на инпут:
            $(addModalElement).on('shown.bs.modal', () => {
                $('#newModCode').focus();
            });
        }

        // Модальное окно редактирования
        const editModalElement = document.getElementById('editModificationModal');
        if (editModalElement && typeof bootstrap !== 'undefined') {
            this.editModal = new bootstrap.Modal(editModalElement);

            // Навешиваем “когда модалка уже открылась” → фокус на инпут:
            $(editModalElement).on('shown.bs.modal', () => {
                $('#editModCode').focus();
            });
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // =============================================================
        // ДОБАВЛЕНИЕ МОДИФИКАЦИИ
        // =============================================================

        // Кнопка добавления модификации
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
        // РЕДАКТИРОВАНИЕ МОДИФИКАЦИИ
        // =============================================================

        // Кнопки редактирования модификации
        $(document).on('click', '.device-modification__edit-btn', (e) => {
            e.stopPropagation(); // Предотвращаем клик по карточке
            const modId = $(e.currentTarget).data('mod-id');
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
        // УДАЛЕНИЕ МОДИФИКАЦИИ
        // =============================================================

        // Кнопки удаления модификации
        $(document).on('click', '.device-modification__delete-btn', (e) => {
            e.stopPropagation(); // Предотвращаем клик по карточке
            const modId = $(e.currentTarget).data('mod-id');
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
        // Получаем данные модификации из карточки
        const $modCard = $(`.device-modification[data-mod-id="${modId}"]`);

        if ($modCard.length === 0) {
            this.showNotification('error', 'Ошибка!', 'Модификация не найдена');
            return;
        }

        // Заполняем форму редактирования
        const modCode = $modCard.attr('data-mod-code') || '';
        const modName = $modCard.attr('data-mod-name') || '';
        const alterModCode = $modCard.attr('data-alter-mod-code') || '';
        const secModCode = $modCard.attr('data-sec-mod-code') || '';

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
            this.addModal.hide();
        }
    },

    closeEditModal: function() {
        if (this.editModal) {
            // 1) Находим текущее активное (сфокусированное) внутри документа
            const focused = document.activeElement;

            // 2) Проверяем, что этот элемент — потомок нашего модального окна
            const modalEl = document.getElementById('editModificationModal');
            if (focused && modalEl.contains(focused)) {
                // Если да, сбрасываем фокус
                focused.blur();
            }

            // 3) Теперь можно безопасно скрыть модалку
            this.editModal.hide();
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

        // Обновляем список модификаций
        this.addModificationToList(modificationData);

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

        // Обновляем карточку модификации
        this.updateModificationCard(modificationData);

        // Обновляем бейджи в DeviceDetailManager, если эта модификация активна
        this.updateDetailBadgesIfActive(modificationData);
    },

    // =========================================================================
    // УДАЛЕНИЕ МОДИФИКАЦИИ
    // =========================================================================

    handleDeleteModification: function(modId) {
        // Получаем название модификации для подтверждения
        const $modCard = $(`.device-modification[data-mod-id="${modId}"]`);
        const modCode = $modCard.data('mod-code');
        const modName = $modCard.data('mod-name');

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
        this.removeModificationFromList(modId);

        // Сбросит DeviceDetailManager, если мы удалили активную модификацию
        this.updateDetailAfterDelete(modId);
    },

    // =========================================================================
    // ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
    // =========================================================================

    addModificationToList: function(modificationData) {
        const $container = $('#modifications-container');
        const $emptyState = $('#modifications-empty-state');

        // Если контейнер не существует, создаем его
        if ($container.length === 0) {
            // Скрываем пустое состояние
            $emptyState.addClass('d-none');

            // Создаем контейнер для модификаций
            const containerHtml = '<div class="row" id="modifications-container"></div>';
            $emptyState.parent().append(containerHtml);
        } else {
            // Скрываем пустое состояние если оно есть
            $emptyState.addClass('d-none');
        }

        // Создаем HTML для новой модификации
        const modificationHtml = this.createModificationHtml(modificationData);

        // Добавляем новую модификацию
        $('#modifications-container').append(modificationHtml);

        // Добавляем анимацию появления
        const $newMod = $('#modifications-container').children().last();
        $newMod.addClass('modification-fade-in');
    },

    updateModificationCard: function(modificationData) {
        const $modCard = $(`.device-modification[data-mod-id="${modificationData.id}"]`);

        if ($modCard.length === 0) {
            console.error('Карточка модификации не найдена для обновления');
            return;
        }

        // Обновляем data-атрибуты
        $modCard.attr('data-mod-code', modificationData.mod_code);
        $modCard.attr('data-mod-name', modificationData.mod_name);
        $modCard.attr('data-alter-mod-code', modificationData.alter_mod_code || '');
        $modCard.attr('data-sec-mod-code', modificationData.SEC_mod_code || '');

        // Обновляем содержимое карточки
        const newInnerHtml = this.createModificationHtml(modificationData, true);

        // Заменяем содержимое карточки
        $modCard.html(newInnerHtml);

        // Добавляем анимацию обновления
        $modCard.addClass('modification-fade-in');
        setTimeout(() => {
            $modCard.removeClass('modification-fade-in');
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
        }
    },

    removeModificationFromList: function(modId) {
        const $modCard = $(`.device-modification[data-mod-id="${modId}"]`).parent();

        if ($modCard.length === 0) {
            return;
        }

        // Анимация исчезновения
        $modCard.fadeOut(300, function() {
            $(this).remove();

            // Проверяем, остались ли модификации
            const remainingMods = $('#modifications-container .device-modification').length;
            $('.device-count-badge').text(remainingMods);

            if (remainingMods === 0) {
                // Показываем пустое состояние
                $('#modifications-empty-state').removeClass('d-none');
                $('#modifications-container').remove();
            }
        });
    },

    createModificationHtml: function(data, isUpdate = false) {
        const secCodeHtml = data.SEC_mod_code ?
            `<span class="device-modification__sec-code">ШЭТ: ${data.SEC_mod_code}</span>` : '';

        const alterCodeHtml = data.alter_mod_code ?
            `<p class="device-modification__alt">
                <small>
                    <i class="fas fa-info-circle"></i>
                    Альт. код: ${data.alter_mod_code}
                </small>
            </p>` : '';

        const innerHtml = `
            <!-- Кнопки действий -->
            <div class="device-modification__actions">
                <button type="button" 
                        class="btn btn-light device-modification__action-btn device-modification__edit-btn"
                        data-mod-id="${data.id}"
                        title="Редактировать модификацию">
                    <i class="fas fa-edit"></i>
                </button>
                <button type="button" 
                        class="btn btn-light device-modification__action-btn device-modification__delete-btn"
                        data-mod-id="${data.id}"
                        title="Удалить модификацию">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>

            <div class="device-modification__header">
                <h5 class="device-modification__code">${data.full_code}</h5>
                ${secCodeHtml}
            </div>
            <div class="device-modification__body">
                <p class="device-modification__name">${data.mod_name}</p>
                ${alterCodeHtml}
            </div>
        `;

        if (isUpdate) {
            // Возвращаем только внутреннее содержимое для обновления существующей карточки
            return innerHtml;
        } else {
            // Возвращаем полную структуру для новой карточки
            return `
                <div class="col-lg-4 col-md-6 mb-3">
                    <div class="device-modification"
                         data-mod-id="${data.id}"
                         data-mod-code="${data.mod_code}"
                         data-mod-name="${data.mod_name}"
                         data-alter-mod-code="${data.alter_mod_code || ''}"
                         data-sec-mod-code="${data.SEC_mod_code || ''}"
                         style="cursor: pointer;">
                        ${innerHtml}
                    </div>
                </div>
            `;
        }
    },

    updateModificationsCount: function() {
        const currentCount = $('#modifications-container .device-modification').length;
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
            Swal.fire(title, text, type);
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
                cancelButtonText: cancelText
            });
        } else {
            // Fallback для случая, если SweetAlert2 недоступен
            return Promise.resolve({ isConfirmed: confirm(`${title}\n${text}`) });
        }
    }
};
