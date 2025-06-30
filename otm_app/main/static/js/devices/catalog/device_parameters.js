/**
 * Модуль управления параметрами устройств РЗА.
 * Отвечает за добавление, удаление и управление параметрами серий и модификаций.
 */
const DeviceParametersManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    addModal: null,
    currentContext: null, // { type: 'series'|'modification', deviceId, modId?, modCode? }
    onDataChanged: null, // Callback для уведомления об изменениях

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            this.config = config;
            this.bindEvents();
            this.initModals();
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceParametersManager:', error);
            return false;
        }
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ МОДАЛЬНЫХ ОКОН
    // =========================================================================

    initModals: function() {
        const addModalElement = document.getElementById('addParameterModal');
        if (addModalElement && typeof bootstrap !== 'undefined') {
            this.addModal = new bootstrap.Modal(addModalElement);

            // Сброс данных при закрытии модального окна
            $(addModalElement).on('hidden.bs.modal', () => {
                this.resetModal();
            });
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ (ОБНОВЛЕННЫЕ СЕЛЕКТОРЫ)
    // =========================================================================

    bindEvents: function() {
        // Кнопка добавления параметров в заголовке карточки
        $(document).on('click', '#addParameterBtn', () => {
            this.openParametersModal();
        });

        // Кнопки удаления параметров (обновленный селектор)
        $(document).on('click', '.parameter-remove-btn', (e) => {
            e.stopPropagation();
            const paramId = $(e.currentTarget).data('param-id');
            const isShiftPressed = e.shiftKey;
            this.handleRemoveParameter(paramId, isShiftPressed);
        });

        // Сохранение выбранных параметров
        $(document).on('click', '#saveSelectedParameters', () => {
            this.handleSaveSelectedParameters();
        });

        // Поиск параметров в модальном окне
        $(document).on('input', '#parameterSearch', () => {
            this.searchParameters();
        });

        // Выбор параметров в модальном окне
        $(document).on('change', '.parameter-checkbox', () => {
            this.updateSelectedParametersCount();
        });

        // Пагинация параметров
        $(document).on('click', '.parameters-pagination .page-link', (e) => {
            e.preventDefault();
            const page = $(e.currentTarget).data('page');
            if (page) {
                this.loadAvailableParameters(page);
            }
        });
    },

    // =========================================================================
    // УПРАВЛЕНИЕ КОНТЕКСТОМ
    // =========================================================================

    setContext: function(context) {
        this.currentContext = context;
        // console.log('🔄 DeviceParametersManager: Обновлен контекст', context);
    },

    getCurrentContext: function() {
        return this.currentContext;
    },

    setDataChangedCallback: function(callback) {
        this.onDataChanged = callback;
    },

    // =========================================================================
    // УПРАВЛЕНИЕ МОДАЛЬНЫМИ ОКНАМИ
    // =========================================================================

    openParametersModal: function() {
        if (!this.currentContext) {
            console.error('Контекст не установлен для DeviceParametersManager');
            return;
        }

        // Формируем заголовок модального окна
        const modalTitle = this.currentContext.type === 'modification' ?
            `Добавить параметры к модификации ${this.currentContext.modCode}` :
            `Добавить параметры к серии ${this.config.deviceCode}`;

        $('#parameterModalTitle').text(modalTitle);

        // Очищаем предыдущие данные
        this.resetModal();

        // Загружаем доступные параметры
        this.loadAvailableParameters();

        // Показываем модальное окно
        if (this.addModal) {
            this.addModal.show();
        }
    },

    resetModal: function() {
        $('#parametersSelection').empty();
        $('#parametersPagination').hide();
        $('#parameterSearch').val('');
        $('#selectedParametersCount').text('Выбрано: 0');
        $('#saveSelectedParameters').prop('disabled', true);
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadAvailableParameters: function(page = 1, search = '') {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        $('#parametersLoading').show();
        $('#parametersSelection').hide();

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            // Для модификации
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/parameters/available/`;
        } else {
            // Для серии
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/parameters/available/`;
        }

        const params = new URLSearchParams({
            page: page,
            search: search || $('#parameterSearch').val()
        });

        fetch(`${url}?${params}`)
            .then(response => response.json())
            .then(data => {
                $('#parametersLoading').hide();
                $('#parametersSelection').show();

                if (data.success) {
                    this.renderParametersList(data.parameters);
                    this.renderParametersPagination(data);
                    this.updateSelectedParametersCount();
                } else {
                    this.showError('Ошибка загрузки параметров: ' + data.error);
                }
            })
            .catch(error => {
                $('#parametersLoading').hide();
                console.error('Ошибка загрузки параметров:', error);
                this.showError('Ошибка загрузки параметров');
            });
    },

    // =========================================================================
    // ОТРИСОВКА ИНТЕРФЕЙСА
    // =========================================================================

    renderParametersList: function(parameters) {
        let html = '';

        if (parameters.length === 0) {
            html = `
                <div class="text-center py-4 text-muted">
                    <i class="fas fa-info-circle fa-2x mb-2"></i>
                    <p>Нет доступных параметров для добавления</p>
                </div>
            `;
        } else {
            parameters.forEach(param => {
                html += `
                    <div class="selection-item">
                        <input type="checkbox" class="form-check-input parameter-checkbox" 
                               value="${param.id}" id="param-${param.id}">
                        <div class="selection-item__content">
                            <label for="param-${param.id}" class="selection-item__name">${param.name}</label>
                            <div class="selection-item__type">${param.parameter_type}</div>
                            ${param.comment ? `<div class="selection-item__comment">${param.comment}</div>` : ''}
                        </div>
                    </div>
                `;
            });
        }

        $('#parametersSelection').html(html);
    },

    renderParametersPagination: function(data) {
        if (data.total_pages <= 1) {
            $('#parametersPagination').hide();
            return;
        }

        let html = '<ul class="pagination pagination-sm justify-content-center parameters-pagination">';

        // Кнопка "Предыдущая"
        if (data.has_previous) {
            html += `<li class="page-item">
                        <a class="page-link" href="#" data-page="${data.current_page - 1}">&laquo;</a>
                     </li>`;
        }

        // Номера страниц
        for (let i = 1; i <= data.total_pages; i++) {
            const active = i === data.current_page ? 'active' : '';
            html += `<li class="page-item ${active}">
                        <a class="page-link" href="#" data-page="${i}">${i}</a>
                     </li>`;
        }

        // Кнопка "Следующая"
        if (data.has_next) {
            html += `<li class="page-item">
                        <a class="page-link" href="#" data-page="${data.current_page + 1}">&raquo;</a>
                     </li>`;
        }

        html += '</ul>';

        $('#parametersPagination').html(html).show();
    },

    // =========================================================================
    // ОБРАБОТКА ДЕЙСТВИЙ
    // =========================================================================

    handleSaveSelectedParameters: function() {
        const selectedParams = $('.parameter-checkbox:checked').map(function() {
            return $(this).val();
        }).get();

        if (selectedParams.length === 0) {
            this.showNotification('warning', 'Внимание', 'Выберите параметры для добавления');
            return;
        }

        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/parameters/add/`;
        } else {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/parameters/add/`;
        }

        // Подготавливаем данные
        const formData = new FormData();
        selectedParams.forEach(paramId => {
            formData.append('parameter_ids[]', paramId);
        });

        // Показываем состояние загрузки
        this.setButtonLoading('#saveSelectedParameters', true);

        // Отправляем запрос
        fetch(url, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            this.setButtonLoading('#saveSelectedParameters', false);

            if (data.success) {
                // Закрываем модальное окно
                if (this.addModal) {
                    this.addModal.hide();
                }

                // Показываем уведомление
                this.showNotification('success', 'Успешно!', data.message);

                // Уведомляем об изменениях
                if (this.onDataChanged) {
                    this.onDataChanged();
                }
            } else {
                this.showNotification('error', 'Ошибка!', data.error);
            }
        })
        .catch(error => {
            this.setButtonLoading('#saveSelectedParameters', false);
            console.error('Ошибка добавления параметров:', error);
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при добавлении параметров');
        });
    },

    handleRemoveParameter: function(paramId, isShiftPressed = false) {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        if (isShiftPressed) {
            // Быстрое удаление без подтверждения
            this.performParameterDeletion(paramId, true);
        } else {
            // Обычное удаление с подтверждением
            this.showConfirmDialog(
                'Удалить параметр?',
                'Вы действительно хотите удалить этот параметр? Это действие нельзя отменить!',
                'Да, удалить!',
                'Отмена'
            ).then((result) => {
                if (result.isConfirmed) {
                    this.performParameterDeletion(paramId, false);
                }
            });
        }
    },

    // Метод для выполнения удаления (обновлен для новой структуры)
    performParameterDeletion: function(paramId, isQuickDelete = false) {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        // Проверяем, не удаляется ли уже этот параметр
        if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.isElementBeingDeleted) {
            if (DeviceDetailManager.isElementBeingDeleted(paramId, 'param')) {
                console.log('Параметр уже удаляется, игнорируем повторный запрос');
                return;
            }
        }

        // Помечаем элемент как "в процессе удаления"
        if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.markElementForDeletion) {
            DeviceDetailManager.markElementForDeletion(paramId, 'param');
        }

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/parameters/${paramId}/remove/`;
        } else {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/parameters/${paramId}/remove/`;
        }

        let $parameterElement = null;
        let backupHtml = null;
        let $container = null;
        let backupPosition = -1;

        // Для быстрого удаления сразу удаляем элемент из DOM
        if (isQuickDelete) {
            $parameterElement = $(`.parameter-item[data-param-id="${paramId}"]`);
            if ($parameterElement.length) {
                $container = $parameterElement.closest('.parameters-simple-list');

                // Запоминаем позицию элемента для точного восстановления
                backupPosition = $parameterElement.index();

                // Сохраняем элемент для возможного восстановления
                backupHtml = $parameterElement[0].outerHTML;

                // Очистка tooltips
                if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.aggressiveTooltipCleanup) {
                    DeviceDetailManager.aggressiveTooltipCleanup();
                }

                // Удаляем элемент с анимацией
                if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.safeElementRemoval) {
                    DeviceDetailManager.safeElementRemoval($parameterElement);
                } else {
                    $parameterElement.fadeOut(150, function() {
                        $(this).remove();
                    });
                }
            }
        }

        fetch(url, {
            method: 'POST',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            // Всегда снимаем блокировку
            if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.unmarkElementForDeletion) {
                DeviceDetailManager.unmarkElementForDeletion(paramId, 'param');
            }

            if (data.success) {
                if (!isQuickDelete) {
                    // Для обычного удаления показываем уведомление и перезагружаем
                    this.showNotification('success', 'Удалено!', data.message);
                    if (this.onDataChanged) {
                        this.onDataChanged();
                    }
                }
                // Для быстрого удаления элемент уже удален
            } else {
                // При ошибке восстанавливаем элемент для быстрого удаления
                if (isQuickDelete && backupHtml && $container && $container.length) {
                    // Восстанавливаем элемент в правильной позиции
                    if (backupPosition >= 0 && backupPosition < $container.children().length) {
                        $container.children().eq(backupPosition).before(backupHtml);
                    } else {
                        $container.append(backupHtml);
                    }
                }

                // Показываем ошибку
                this.showNotification('error', 'Ошибка!', data.error);

                // Для обычного удаления перезагружаем данные при ошибке
                if (!isQuickDelete && this.onDataChanged) {
                    this.onDataChanged();
                }
            }
        })
        .catch(error => {
            console.error('Ошибка удаления параметра:', error);

            // Всегда снимаем блокировку
            if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.unmarkElementForDeletion) {
                DeviceDetailManager.unmarkElementForDeletion(paramId, 'param');
            }

            // При ошибке восстанавливаем элемент для быстрого удаления
            if (isQuickDelete && backupHtml && $container && $container.length) {
                // Восстанавливаем элемент в правильной позиции
                if (backupPosition >= 0 && backupPosition < $container.children().length) {
                    $container.children().eq(backupPosition).before(backupHtml);
                } else {
                    $container.append(backupHtml);
                }
            }

            // Показываем ошибку
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при удалении параметра');

            // Для обычного удаления перезагружаем данные при ошибке
            if (!isQuickDelete && this.onDataChanged) {
                this.onDataChanged();
            }
        });
    },

    // =========================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // =========================================================================

    updateSelectedParametersCount: function() {
        const count = $('.parameter-checkbox:checked').length;
        $('#selectedParametersCount').text(`Выбрано: ${count}`);
        $('#saveSelectedParameters').prop('disabled', count === 0);
    },

    searchParameters: function() {
        const search = $('#parameterSearch').val();
        this.loadAvailableParameters(1, search);
    },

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
                // Добавляем настройки для корректного управления фокусом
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
            return Promise.resolve({ isConfirmed: confirm(`${title}\n${text}`) });
        }
    },

    showError: function(message) {
        console.error(message);
        // Можно добавить отображение ошибки в UI
    }
};
