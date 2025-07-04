/**
 * Управление детальной страницей устройства РЗА
 * Динамическое переключение между параметрами и компонентами серии/модификации
 */
const DeviceDetailManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    currentSelection: null, // Текущая выбранная модификация (null = серия)

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function() {
        try {
            // Загружаем конфигурацию
            this.config = this.loadConfig();

            // Инициализируем флаг загрузки
            this.isLoading = false;

            // Привязываем обработчики событий
            this.bindEvents();

            // Инициализируем тултипы
            this.initTooltips();

            // Инициализируем отслеживание Shift
            this.initShiftDetection();

            // Устанавливаем начальное состояние (серия)
            this.currentSelection = null;

            // Инициализируем модуль управления модификациями
            DeviceModificationsManager.init({
                seriesName: this.config.seriesName,
                deviceId: this.config.deviceId
            });

            this.initSubModules();

            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceDetailManager:', error);
            return false;
        }
    },

    initSubModules: function() {
        // Инициализируем менеджер параметров
        DeviceParametersManager.init({
            deviceCode: this.config.seriesName
        });

        // Инициализируем менеджер компонентов
        DeviceComponentsManager.init({
            deviceCode: this.config.seriesName
        });

        // Инициализируем менеджер внешнего вида
        DeviceAppearanceManager.init({
            deviceId: this.config.deviceId,
            seriesName: this.config.seriesName
        });

        // Инициализируем менеджер фильтров (если есть)
        // if (typeof DeviceFiltersManager !== 'undefined') {
        //     DeviceFiltersManager.init({
        //         deviceId: this.config.deviceId,
        //         seriesName: this.config.seriesName
        //     });
        // }

        // Создаем debounced версию reloadCurrentData для предотвращения частых вызовов
        this.debouncedReload = this.debounce(() => {
            this.reloadCurrentData();
        }, 300);

        // Устанавливаем callback для обновления данных
        DeviceParametersManager.setDataChangedCallback(() => {
            this.debouncedReload();
        });

        DeviceComponentsManager.setDataChangedCallback(() => {
            this.debouncedReload();
        });

        // Устанавливаем начальный контекст (серия)
        this.updateModulesContext();
    },

    debounce: function(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func.apply(this, args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    // =========================================================================
    // КОНФИГУРАЦИЯ
    // =========================================================================

    loadConfig: function() {
        const configElement = document.getElementById('device-detail-config');
        if (!configElement) {
            throw new Error('Элемент конфигурации не найден');
        }
        return configElement.dataset;
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ ТУЛТИПОВ
    // =========================================================================

    initTooltips: function() {
        // Инициализируем Bootstrap tooltips
        if (typeof bootstrap !== 'undefined') {
            const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
            tooltipTriggerList.map(function (tooltipTriggerEl) {
                return new bootstrap.Tooltip(tooltipTriggerEl, {
                    trigger: 'hover focus',
                    delay: { show: 500, hide: 100 },
                    container: 'body'
                });
            });
        }
    },

    reinitTooltips: function() {
        // Уничтожаем старые tooltips
        $('[data-bs-toggle="tooltip"]').each(function() {
            const tooltip = bootstrap.Tooltip.getInstance(this);
            if (tooltip) {
                tooltip.dispose();
            }
        });

        // Инициализируем только стандартные tooltips (не для кнопок удаления)
        if (typeof bootstrap !== 'undefined') {
            const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]:not(.parameter-remove-btn):not(.component-remove-btn)'));
            tooltipTriggerList.map(function (tooltipTriggerEl) {
                return new bootstrap.Tooltip(tooltipTriggerEl, {
                    trigger: 'hover focus',
                    delay: { show: 500, hide: 100 },
                    container: 'body'
                });
            });
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // Клики по модификациям в sidebar (обновленные селекторы)
        $(document).on('click', '.device-modification-item:not(.device-modification-item--series)', (e) => {
            // Проверяем, что клик не по кнопкам действий
            if ($(e.target).closest('.device-mod-actions').length > 0) {
                return; // Игнорируем клик
            }

            const $modificationItem = $(e.currentTarget);
            const modId = $modificationItem.data('mod-id');
            const modCode = $modificationItem.data('mod-code');
            const modName = $modificationItem.data('mod-name');

            this.handleModificationClick(modId, modCode, modName, $modificationItem);
        });

        // Клик по серии устройства
        $(document).on('click', '.device-modification-item--series', (e) => {
            this.handleSeriesClick();
        });

        // Глобальная очистка фокуса при закрытии модальных окон
        $(document).on('hidden.bs.modal', '.modal', function () {
            // Убираем фокус с любых элементов внутри закрытого модального окна
            $(this).find('*').blur();

            // Убираем фокус с активного элемента если он внутри модального окна
            if (document.activeElement && $(document.activeElement).closest('.modal').length) {
                document.activeElement.blur();
            }

            // Возвращаем фокус на body
            setTimeout(() => {
                if (document.activeElement && document.activeElement.tagName === 'BODY') {
                    // Все в порядке
                } else {
                    document.body.focus();
                    document.body.blur();
                }
            }, 50);
        });
    },

    // =========================================================================
    // ОБРАБОТКА КЛИКОВ ПО МОДИФИКАЦИЯМ И СЕРИИ
    // =========================================================================

    handleModificationClick: function(modId, modCode, modName, $modElement) {

        // Проверяем, кликнули ли мы по уже активной модификации
        if (this.currentSelection && this.currentSelection.modId === modId) {
            // Возвращаемся к серии
            this.handleSeriesClick();
            return;
        }

        // Загружаем данные модификации
        this.loadModificationData(modId, modCode, modName);
        this.currentSelection = { modId, modCode, modName };
        this.updateModificationStates($modElement);
        this.updateModulesContext();
        this.updateContentHeader(modCode, modName, 'modification');

        // Показываем карточку внешнего вида для модификации
        DeviceAppearanceManager.showAppearanceCard({
            modId: modId,
            modCode: modCode,
            modName: modName
        });
    },

    handleSeriesClick: function() {
        // Загружаем данные серии
        this.loadSeriesData();
        this.currentSelection = null;
        this.updateModificationStates();
        this.updateModulesContext();
        this.updateContentHeader(this.config.seriesName, 'Серия устройства', 'series');

        // Скрываем карточку внешнего вида для серии
        DeviceAppearanceManager.hideAppearanceCard();
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadSeriesData: function() {
        this.showLoadingState();

        const url = this.config.modDataUrl;

        fetch(url)
            .then(response => response.json())
            .then(data => {
                this.isLoading = false;

                if (data.success) {
                    this.updateContentWithAnimation(data.data);
                    this.updateBadges('series', data.data);
                } else {
                    console.error('📥 loadSeriesData: ОШИБКА -', data);
                    this.showError('Ошибка загрузки данных серии');
                }
            })
            .catch(error => {
                this.isLoading = false;
                console.error('📥 loadSeriesData: ИСКЛЮЧЕНИЕ -', error);
                this.showError('Ошибка загрузки данных');
            });
    },

    loadModificationData: function(modId, modCode, modName) {
        this.showLoadingState();

        const url = `${this.config.modDataUrl}${modId}/`;

        fetch(url)
            .then(response => response.json())
            .then(data => {
                this.isLoading = false;
                if (data.success) {
                    this.updateContentWithAnimation(data.data);
                    this.updateBadges('modification', data.data);
                } else {
                    this.isLoading = false;
                    console.error('📥 loadModificationData: ОШИБКА -', data);
                    this.showError('Ошибка загрузки данных модификации');
                }
            })
            .catch(error => {
                console.error('📥 loadModificationData: ИСКЛЮЧЕНИЕ -', error);
                this.showError('Ошибка загрузки данных');
            });
    },

    // =========================================================================
    // ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
    // =========================================================================

    updateContentWithAnimation: function(data) {
        // Скрываем состояние загрузки
        this.hideLoadingState();

        // Fade out текущий контент
        const $parametersContent = $('#parameters-content');
        const $componentsContent = $('#components-content');

        $parametersContent.addClass('content-fade-out');
        $componentsContent.addClass('content-fade-out');

        // Сокращенные задержки для более быстрой анимации
        setTimeout(() => {
            this.updateParameters(data.parameters);
            this.updateComponents(data.components_by_type);

            // Переинициализируем тултипы
            this.reinitTooltips();

            // Fade in новый контент
            $parametersContent.removeClass('content-fade-out').addClass('content-fade-in');
            $componentsContent.removeClass('content-fade-out').addClass('content-fade-in');

            // Убираем классы анимации
            setTimeout(() => {
                $parametersContent.removeClass('content-fade-in');
                $componentsContent.removeClass('content-fade-in');
            }, 200);
        }, 100);
    },

    updateParameters: function(parameters) {
        const $container = $('#parameters-content');

        let html = '';

        if (!parameters || parameters.length === 0) {
            html = `
                <div class="device-empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Параметры не найдены</p>
                </div>
            `;
        } else {
            html = '<div class="parameters-simple-list">';

            parameters.forEach(param => {
                // Всегда делаем параметры управляемыми (с кнопкой удаления)
                const itemClass = 'parameter-item parameter-item--manageable';

                html += `
                    <div class="${itemClass}" ${param.id ? `data-param-id="${param.id}"` : ''}>
                        <div class="parameter-item__header">
                            <div class="parameter-item__content">
                                <h6 class="parameter-item__name">${param.name}</h6>
                            </div>
                        </div>
                        ${param.comment ? `
                            <div class="parameter-item__comment">
                                <i class="fas fa-info-circle"></i>
                                ${param.comment}
                            </div>
                        ` : ''}
                        
                        ${param.id ? `
                            <!-- Кнопка удаления параметра -->
                            <button type="button"
                                    class="device-remove-btn parameter-remove-btn"
                                    data-param-id="${param.id}"
                                    title="Удалить параметр">
                                <i class="fas fa-times"></i>
                            </button>
                        ` : ''}
                    </div>
                `;
            });

            html += '</div>';
        }

        $container.html(html);
    },

    updateComponents: function(componentsByType) {
        const $container = $('#components-content');

        let html = '';

        if (!componentsByType || Object.keys(componentsByType).length === 0) {
            html = `
                <div class="device-empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Компоненты не найдены</p>
                </div>
            `;
        } else {
            Object.entries(componentsByType).forEach(([compType, components]) => {
                // Всегда делаем компоненты управляемыми (с кнопкой удаления)
                const groupClass = 'device-component-group device-component-group--manageable';

                html += `
                    <div class="${groupClass}">
                        <h5 class="device-component-group__title">
                            <i class="fas fa-layer-group"></i> ${compType}
                        </h5>
                `;

                components.forEach(compData => {
                    // Всегда делаем элементы управляемыми
                    const itemClass = 'device-component-item device-component-item--manageable';

                    // Получаем ID компонента (может быть в разных местах в зависимости от структуры данных)
                    const compId = compData.component?.id || compData.id;
                    const compName = compData.component?.component_name || compData.component_name;
                    const isActive = compData.is_active !== false; // по умолчанию true

                    html += `
                        <div class="${itemClass}" ${compId ? `data-comp-id="${compId}"` : ''}>
                            <div class="device-component-item__name">${compName}</div>
                            ${!isActive ? '<span class="device-status-badge">Неактивный</span>' : ''}
                            
                            ${compId ? `
                                <!-- Кнопка удаления компонента -->
                                <button type="button"
                                        class="device-remove-btn component-remove-btn"
                                        data-comp-id="${compId}"
                                        title="Удалить компонент">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : ''}
                        </div>
                    `;
                });

                html += '</div>';
            });
        }

        $container.html(html);
    },

    updateBadges: function(type, data) {
        const $parametersBadge = $('#params-badge');
        const $componentsBadge = $('#components-badge');

        if (type === 'series') {
            // Для серии показываем базовый код
            const seriesCode = this.config.seriesName; // "Бреслер-0107.200"

            $parametersBadge
                .text(seriesCode)
                .removeClass('device-code-badge--modification')
                .addClass('device-context-badge--series');

            $componentsBadge
                .text(seriesCode)
                .removeClass('device-code-badge--modification')
                .addClass('device-context-badge--series');

        } else if (type === 'modification') {
            // Для модификации добавляем код модификации
            const modificationCode = data.full_code; // "Бреслер-0107.200.01"

            $parametersBadge
                .text(modificationCode)
                .removeClass('device-context-badge--series')
                .addClass('device-context-badge--modification');

            $componentsBadge
                .text(modificationCode)
                .removeClass('device-context-badge--series')
                .addClass('device-context-badge--modification');
        }
    },

    updateContentHeader: function(title, subtitle, type) {
        const $title = $('#device-title');
        const $subtitle = $('#device-subtitle');

        if ($title.length) {
            if (type === 'series') {
                $title.text(title);
            } else {
                $title.text(`${this.config.seriesName}.${title}`);
            }
        }

        if ($subtitle.length) {
            $subtitle.text(subtitle);
        }
    },

    updateModificationStates: function($activeElement = null) {
        // Убираем активное состояние со всех модификаций
        $('.device-modification-item').removeClass('active');

        // Добавляем активное состояние к выбранной модификации или серии
        if ($activeElement) {
            $activeElement.addClass('active');
        } else {
            // Если нет активного элемента, активируем серию
            $('.device-modification-item--series').addClass('active');
        }
    },

    updateModulesContext: function() {
        const context = {
            deviceId: this.config.deviceId
        };

        if (this.currentSelection) {
            // Модификация выбрана
            context.type = 'modification';
            context.modId = this.currentSelection.modId;
            context.modCode = this.currentSelection.modCode;
        } else {
            // Работаем с серией
            context.type = 'series';
        }

        DeviceParametersManager.setContext(context);
        DeviceComponentsManager.setContext(context);
    },

    // =========================================================================
    // СОСТОЯНИЯ ЗАГРУЗКИ И ОШИБОК
    // =========================================================================

    showLoadingState: function() {
        const loadingHtml = `
            <div class="device-loading-state">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
                <p>Загрузка данных...</p>
            </div>
        `;

        // Создаем overlay поверх существующего контента
        const $parametersContent = $('#parameters-content');
        const $componentsContent = $('#components-content');

        if (!$parametersContent.find('.device-loading-state').length) {
            $parametersContent.css('position', 'relative').append(loadingHtml);
        }

        if (!$componentsContent.find('.device-loading-state').length) {
            $componentsContent.css('position', 'relative').append(loadingHtml);
        }
    },

    hideLoadingState: function() {
        $('.device-loading-state').fadeOut(200, function() {
            $(this).remove();
        });
    },

    showError: function(message) {
        this.hideLoadingState();

        const errorHtml = `
            <div class="device-error-state">
                <i class="fas fa-exclamation-triangle text-warning"></i>
                <p>${message}</p>
            </div>
        `;

        $('#parameters-content').html(errorHtml);
        $('#components-content').html(errorHtml);
    },

    reloadCurrentData: function() {
        if (this.isLoading) {
            return;
        }

        this.isLoading = true;
        if (this.currentSelection) {
            // Перезагружаем данные модификации
            this.loadModificationData(
                this.currentSelection.modId,
                this.currentSelection.modCode,
                this.currentSelection.modName
            );
        } else {
            // Перезагружаем данные серии
            this.loadSeriesData();
        }
    },

    // =========================================================================
    // ВИЗУАЛЬНАЯ ИНДИКАЦИЯ SHIFT
    // =========================================================================

    initShiftDetection: function() {
        let isShiftPressed = false;

        // Отслеживание нажатия Shift
        $(document).on('keydown', (e) => {
            if (e.shiftKey && !isShiftPressed) {
                isShiftPressed = true;
                this.updateShiftState(true);
            }
        });

        // Отслеживание отпускания Shift
        $(document).on('keyup', (e) => {
            if (!e.shiftKey && isShiftPressed) {
                isShiftPressed = false;
                this.updateShiftState(false);
            }
        });

        // Отслеживание потери фокуса окна
        $(window).on('blur', () => {
            if (isShiftPressed) {
                isShiftPressed = false;
                this.updateShiftState(false);
            }
        });
    },

    updateShiftState: function(isPressed) {
        const $removeButtons = $('.parameter-remove-btn, .component-remove-btn');

        if (isPressed) {
            // Добавляем визуальные индикаторы
            $removeButtons.addClass('shift-pressed');
            $('body').addClass('quick-delete-cursor');

            // Показываем общее уведомление о режиме быстрого удаления
            this.showQuickDeleteNotification(true);

        } else {
            // Убираем визуальные индикаторы
            $removeButtons.removeClass('shift-pressed');
            $('body').removeClass('quick-delete-cursor');

            // Скрываем уведомление
            this.showQuickDeleteNotification(false);
        }
    },

    showQuickDeleteNotification: function(show) {
        if (show) {
            // Создаем или показываем уведомление о режиме быстрого удаления
            let $notification = $('#quick-delete-notification');
            if ($notification.length === 0) {
                $notification = $('<div id="quick-delete-notification" class="quick-delete-notification">' +
                    '<i class="fas fa-bolt"></i> ' +
                    '<span>Режим быстрого удаления активен</span>' +
                    '</div>');
                $('body').append($notification);
            }
            $notification.addClass('quick-delete-notification--show');
        } else {
            // Скрываем уведомление
            $('#quick-delete-notification').removeClass('quick-delete-notification--show');
        }
    },

    // =========================================================================
    // ЗАЩИТА ОТ ДВОЙНОГО УДАЛЕНИЯ
    // =========================================================================

    deletionInProgress: new Set(), // Хранит ID элементов, которые сейчас удаляются

    isElementBeingDeleted: function(elementId, type) {
        const key = `${type}_${elementId}`;
        return this.deletionInProgress.has(key);
    },

    markElementForDeletion: function(elementId, type) {
        const key = `${type}_${elementId}`;
        this.deletionInProgress.add(key);
        console.debug(`Элемент ${key} помечен для удаления`);
    },

    unmarkElementForDeletion: function(elementId, type) {
        const key = `${type}_${elementId}`;
        this.deletionInProgress.delete(key);
        console.debug(`Элемент ${key} разблокирован`);
    },

    // Упрощаем очистку tooltips
    aggressiveTooltipCleanup: function() {
        // Просто удаляем все висячие tooltip элементы
        $('.tooltip').remove();
    },

    safeElementRemoval: function($element, callback) {
        if (!$element || !$element.length) {
            if (callback) callback();
            return;
        }

        // Простая очистка - удаляем висячие tooltips
        $('.tooltip').remove();

        // Немедленно удаляем элемент
        $element.fadeOut(150, function() {
            $(this).remove();
            if (callback) callback();
        });
    },

    // =========================================================================
    // МЕТОДЫ ДЛЯ ФИЛЬТРОВ (вызываются из HTML)
    // =========================================================================

    toggleFilters: function() {
        if (typeof DeviceFiltersManager !== 'undefined') {
            DeviceFiltersManager.toggleFiltersSection();
        }
    },

    toggleDropdown: function(dropdownId) {
        if (typeof DeviceFiltersManager !== 'undefined') {
            DeviceFiltersManager.toggleDropdown(dropdownId);
        }
    },

    applyFilters: function() {
        if (typeof DeviceFiltersManager !== 'undefined') {
            DeviceFiltersManager.applyFilters();
        }
    },

    resetFilters: function() {
        if (typeof DeviceFiltersManager !== 'undefined') {
            DeviceFiltersManager.resetFilters();
        }
    },

    // =========================================================================
    // ПУБЛИЧНЫЕ МЕТОДЫ ДЛЯ ИНТЕГРАЦИИ
    // =========================================================================

    // Метод для получения текущего состояния (для отладки)
    getCurrentState: function() {
        return {
            currentSelection: this.currentSelection,
            isLoading: this.isLoading,
            config: this.config
        };
    },
};

// =============================================================================
// АВТОЗАПУСК
// =============================================================================

$(document).ready(function() {
    DeviceDetailManager.init();
});
