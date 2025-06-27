/**
 * Модуль управления компонентами устройств РЗА
 * Отвечает за добавление, удаление и управление компонентами серий и модификаций
 */
const DeviceComponentsManager = {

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
            console.error('❌ Ошибка инициализации DeviceComponentsManager:', error);
            return false;
        }
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ МОДАЛЬНЫХ ОКОН
    // =========================================================================

    initModals: function() {
        const addModalElement = document.getElementById('addComponentModal');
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
        // Кнопка добавления компонентов в заголовке карточки
        $(document).on('click', '#addComponentBtn', () => {
            this.openComponentsModal();
        });

        // Кнопки удаления компонентов (обновленный селектор)
        $(document).on('click', '.component-remove-btn', (e) => {
            e.stopPropagation();
            const compId = $(e.currentTarget).data('comp-id');
            const isShiftPressed = e.shiftKey;
            this.handleRemoveComponent(compId, isShiftPressed);
        });

        // Сохранение выбранных компонентов
        $(document).on('click', '#saveSelectedComponents', () => {
            this.handleSaveSelectedComponents();
        });

        // Поиск компонентов в модальном окне
        $(document).on('input', '#componentSearch', () => {
            this.searchComponents();
        });

        // Фильтр типов компонентов
        $(document).on('change', '#componentTypeFilter', () => {
            this.searchComponents();
        });

        // Выбор компонентов в модальном окне
        $(document).on('change', '.component-checkbox', () => {
            this.updateSelectedComponentsCount();
        });

        // Пагинация компонентов
        $(document).on('click', '.components-pagination .page-link', (e) => {
            e.preventDefault();
            const page = $(e.currentTarget).data('page');
            if (page) {
                this.loadAvailableComponents(page);
            }
        });
    },

    // =========================================================================
    // УПРАВЛЕНИЕ КОНТЕКСТОМ
    // =========================================================================

    setContext: function(context) {
        this.currentContext = context;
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

    openComponentsModal: function() {
        if (!this.currentContext) {
            console.error('Контекст не установлен для DeviceComponentsManager');
            return;
        }

        // Формируем заголовок модального окна
        const modalTitle = this.currentContext.type === 'modification' ?
            `Добавить компоненты к модификации ${this.currentContext.modCode}` :
            `Добавить компоненты к серии ${this.config.deviceCode}`;

        $('#componentModalTitle').text(modalTitle);

        // Очищаем предыдущие данные
        this.resetModal();

        // Загружаем доступные компоненты
        this.loadAvailableComponents();

        // Показываем модальное окно
        if (this.addModal) {
            this.addModal.show();
        }
    },

    resetModal: function() {
        $('#componentsSelection').empty();
        $('#componentsPagination').hide();
        $('#componentSearch').val('');
        $('#componentTypeFilter').val('');
        $('#selectedComponentsCount').text('Выбрано: 0');
        $('#saveSelectedComponents').prop('disabled', true);
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadAvailableComponents: function(page = 1, search = '', componentType = '') {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        $('#componentsLoading').show();
        $('#componentsSelection').hide();

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            // Для модификации
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/components/available/`;
        } else {
            // Для серии
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/components/available/`;
        }

        const params = new URLSearchParams({
            page: page,
            search: search || $('#componentSearch').val(),
            component_type: componentType || $('#componentTypeFilter').val()
        });

        fetch(`${url}?${params}`)
            .then(response => response.json())
            .then(data => {
                $('#componentsLoading').hide();
                $('#componentsSelection').show();

                if (data.success) {
                    this.renderComponentsList(data.components_by_type);
                    this.renderComponentsPagination(data);
                    this.renderComponentTypeFilter(data.component_types);
                    this.updateSelectedComponentsCount();
                } else {
                    this.showError('Ошибка загрузки компонентов: ' + data.error);
                }
            })
            .catch(error => {
                $('#componentsLoading').hide();
                console.error('Ошибка загрузки компонентов:', error);
                this.showError('Ошибка загрузки компонентов');
            });
    },

    // =========================================================================
    // ОТРИСОВКА ИНТЕРФЕЙСА
    // =========================================================================

    renderComponentsList: function(componentsByType) {
        let html = '';

        if (Object.keys(componentsByType).length === 0) {
            html = `
                <div class="text-center py-4 text-muted">
                    <i class="fas fa-info-circle fa-2x mb-2"></i>
                    <p>Нет доступных компонентов для добавления</p>
                </div>
            `;
        } else {
            Object.entries(componentsByType).forEach(([compType, components]) => {
                html += `
                    <div class="component-type-group">
                        <div class="component-type-header">
                            <i class="fas fa-layer-group"></i> ${compType}
                        </div>
                        <div class="component-type-items">
                `;

                components.forEach(comp => {
                    html += `
                        <div class="component-selection-item">
                            <input type="checkbox" class="form-check-input component-checkbox" 
                                   value="${comp.id}" id="comp-${comp.id}">
                            <div class="component-selection-item__content">
                                <label for="comp-${comp.id}" class="component-selection-item__name">${comp.component_name}</label>
                                <div class="component-selection-item__type">${comp.component_type}</div>
                                <div class="component-selection-item__details">
                                    <div class="component-selection-item__detail">
                                        <i class="fas fa-hashtag"></i>
                                        ID: ${comp.produx_id || 'N/A'}
                                    </div>
                                </div>
                            </div>
                            <div class="component-status-indicator component-status-indicator--${comp.is_active ? 'active' : 'inactive'}" 
                                 title="${comp.is_active ? 'Активный' : 'Неактивный'}"></div>
                        </div>
                    `;
                });

                html += `
                        </div>
                    </div>
                `;
            });
        }

        $('#componentsSelection').html(html);
    },

    renderComponentsPagination: function(data) {
        if (data.total_pages <= 1) {
            $('#componentsPagination').hide();
            return;
        }

        let html = '<ul class="pagination pagination-sm justify-content-center components-pagination">';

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

        $('#componentsPagination').html(html).show();
    },

    renderComponentTypeFilter: function(componentTypes) {
        let html = '<option value="">Все типы компонентов</option>';
        componentTypes.forEach(type => {
            html += `<option value="${type.id}">${type.name}</option>`;
        });
        $('#componentTypeFilter').html(html);
    },

    // =========================================================================
    // ОБРАБОТКА ДЕЙСТВИЙ
    // =========================================================================

    handleSaveSelectedComponents: function() {
        const selectedComps = $('.component-checkbox:checked').map(function() {
            return $(this).val();
        }).get();

        if (selectedComps.length === 0) {
            this.showNotification('warning', 'Внимание', 'Выберите компоненты для добавления');
            return;
        }

        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/components/add/`;
        } else {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/components/add/`;
        }

        // Подготавливаем данные
        const formData = new FormData();
        selectedComps.forEach(compId => {
            formData.append('component_ids[]', compId);
        });

        // Показываем состояние загрузки
        this.setButtonLoading('#saveSelectedComponents', true);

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
            this.setButtonLoading('#saveSelectedComponents', false);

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
            this.setButtonLoading('#saveSelectedComponents', false);
            console.error('Ошибка добавления компонентов:', error);
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при добавлении компонентов');
        });
    },

    handleRemoveComponent: function(compId, isShiftPressed = false) {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        if (isShiftPressed) {
            // Быстрое удаление без подтверждения
            this.performComponentDeletion(compId, true);
        } else {
            // Обычное удаление с подтверждением
            this.showConfirmDialog(
                'Удалить компонент?',
                'Вы действительно хотите удалить этот компонент? Это действие нельзя отменить!',
                'Да, удалить!',
                'Отмена'
            ).then((result) => {
                if (result.isConfirmed) {
                    this.performComponentDeletion(compId, false);
                }
            });
        }
    },

    // Метод для выполнения удаления (обновлен для новой структуры)
    performComponentDeletion: function(compId, isQuickDelete = false) {
        if (!this.currentContext) {
            console.error('Контекст не установлен');
            return;
        }

        // Проверяем, не удаляется ли уже этот компонент
        if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.isElementBeingDeleted) {
            if (DeviceDetailManager.isElementBeingDeleted(compId, 'comp')) {
                console.log('Компонент уже удаляется, игнорируем повторный запрос');
                return;
            }
        }

        // Помечаем элемент как "в процессе удаления"
        if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.markElementForDeletion) {
            DeviceDetailManager.markElementForDeletion(compId, 'comp');
        }

        // Формируем URL в зависимости от контекста
        let url;
        if (this.currentContext.type === 'modification') {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/modifications/${this.currentContext.modId}/components/${compId}/remove/`;
        } else {
            url = `/devices/catalog/devices_relay_terminals/${this.currentContext.deviceId}/components/${compId}/remove/`;
        }

        let $componentElement = null;
        let $componentGroup = null;
        let backupHtml = null;
        let backupPosition = -1;
        let wasGroupVisible = true;

        // Для быстрого удаления сразу удаляем элемент из DOM
        if (isQuickDelete) {
            $componentElement = $(`.device-component-item[data-comp-id="${compId}"]`);
            if ($componentElement.length) {
                $componentGroup = $componentElement.closest('.device-component-group');

                // Запоминаем позицию элемента для точного восстановления
                backupPosition = $componentElement.index();
                wasGroupVisible = $componentGroup.is(':visible');

                // Сохраняем элемент для возможного восстановления
                backupHtml = $componentElement[0].outerHTML;

                // Очистка tooltips
                if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.aggressiveTooltipCleanup) {
                    DeviceDetailManager.aggressiveTooltipCleanup();
                }

                // Удаляем элемент
                if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.safeElementRemoval) {
                    DeviceDetailManager.safeElementRemoval($componentElement, () => {
                        // Если в группе не осталось компонентов, скрываем группу
                        const remainingItems = $componentGroup.find('.device-component-item').length;
                        if (remainingItems === 0) {
                            $componentGroup.fadeOut(150);
                        }
                    });
                } else {
                    // Fallback если метод недоступен
                    $componentElement.fadeOut(150, function() {
                        $(this).remove();

                        // Если в группе не осталось компонентов, скрываем группу
                        const remainingItems = $componentGroup.find('.device-component-item').length;
                        if (remainingItems === 0) {
                            $componentGroup.fadeOut(150);
                        }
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
                DeviceDetailManager.unmarkElementForDeletion(compId, 'comp');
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
                if (isQuickDelete && backupHtml && $componentGroup && $componentGroup.length) {
                    // Показываем группу если она была скрыта
                    if (wasGroupVisible) {
                        $componentGroup.show();
                    }

                    // Восстанавливаем элемент в правильной позиции
                    const $groupItems = $componentGroup.find('.device-component-item');
                    if (backupPosition >= 0 && backupPosition < $groupItems.length) {
                        $groupItems.eq(backupPosition).before(backupHtml);
                    } else {
                        // Если позиция больше количества элементов или группа пуста, добавляем после заголовка
                        const $groupTitle = $componentGroup.find('.device-component-group__title');
                        if ($groupTitle.length) {
                            $groupTitle.after(backupHtml);
                        } else {
                            $componentGroup.append(backupHtml);
                        }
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
            console.error('Ошибка удаления компонента:', error);

            // Всегда снимаем блокировку
            if (typeof DeviceDetailManager !== 'undefined' && DeviceDetailManager.unmarkElementForDeletion) {
                DeviceDetailManager.unmarkElementForDeletion(compId, 'comp');
            }

            // При ошибке восстанавливаем элемент для быстрого удаления
            if (isQuickDelete && backupHtml && $componentGroup && $componentGroup.length) {
                // Показываем группу если она была скрыта
                if (wasGroupVisible) {
                    $componentGroup.show();
                }

                // Восстанавливаем элемент в правильной позиции
                const $groupItems = $componentGroup.find('.device-component-item');
                if (backupPosition >= 0 && backupPosition < $groupItems.length) {
                    $groupItems.eq(backupPosition).before(backupHtml);
                } else {
                    // Если позиция больше количества элементов или группа пуста, добавляем после заголовка
                    const $groupTitle = $componentGroup.find('.device-component-group__title');
                    if ($groupTitle.length) {
                        $groupTitle.after(backupHtml);
                    } else {
                        $componentGroup.append(backupHtml);
                    }
                }
            }

            // Показываем ошибку
            this.showNotification('error', 'Ошибка!', 'Произошла ошибка при удалении компонента');

            // Для обычного удаления перезагружаем данные при ошибке
            if (!isQuickDelete && this.onDataChanged) {
                this.onDataChanged();
            }
        });
    },

    // =========================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // =========================================================================

    updateSelectedComponentsCount: function() {
        const count = $('.component-checkbox:checked').length;
        $('#selectedComponentsCount').text(`Выбрано: ${count}`);
        $('#saveSelectedComponents').prop('disabled', count === 0);
    },

    searchComponents: function() {
        const search = $('#componentSearch').val();
        const componentType = $('#componentTypeFilter').val();
        this.loadAvailableComponents(1, search, componentType);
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
