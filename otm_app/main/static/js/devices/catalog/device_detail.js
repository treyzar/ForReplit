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

            // Привязываем обработчики событий
            this.bindEvents();

            // Инициализируем тултипы
            this.initTooltips();

            // Устанавливаем начальное состояние (серия)
            this.currentSelection = null;

            // Инициализируем модуль управления модификациями
            DeviceModificationsManager.init({
                seriesName: this.config.seriesName,
                deviceId: this.config.deviceId
            });

            // console.log('✅ DeviceDetailManager инициализирован');
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceDetailManager:', error);
            return false;
        }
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
                    delay: { show: 500, hide: 100 }
                });
            });
        }
    },

    reinitTooltips: function() {
        // Удаляем старые тултипы
        const existingTooltips = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        existingTooltips.forEach(el => {
            const tooltip = bootstrap.Tooltip.getInstance(el);
            if (tooltip) {
                tooltip.dispose();
            }
        });

        // Инициализируем заново
        this.initTooltips();
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // Клики по модификациям (только если не кликнули по кнопкам действий)
        $(document).on('click', '.device-modification', (e) => {
            // Проверяем, что клик не по кнопкам действий или их элементам
            if ($(e.target).closest('.device-modification__actions').length > 0) {
                return; // Игнорируем клик
            }

            const $modification = $(e.currentTarget);
            const modId = $modification.data('mod-id');
            const modCode = $modification.data('mod-code');
            const modName = $modification.data('mod-name');

            this.handleModificationClick(modId, modCode, modName, $modification);
        });
    },

    // =========================================================================
    // ОБРАБОТКА КЛИКОВ
    // =========================================================================

    handleModificationClick: function(modId, modCode, modName, $modElement) {
        // Проверяем, кликнули ли мы по уже активной модификации
        if (this.currentSelection && this.currentSelection.modId === modId) {
            // Возвращаемся к серии
            this.loadSeriesData();
            this.currentSelection = null;
            this.updateModificationStates();
        } else {
            // Загружаем данные модификации
            this.loadModificationData(modId, modCode, modName);
            this.currentSelection = { modId, modCode, modName };
            this.updateModificationStates($modElement);
        }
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
                if (data.success) {
                    this.updateContentWithAnimation(data.data);
                    this.updateBadges('series', data.data);
                } else {
                    this.showError('Ошибка загрузки данных серии');
                }
            })
            .catch(error => {
                console.error('Ошибка загрузки данных серии:', error);
                this.showError('Ошибка загрузки данных');
            });
    },

    loadModificationData: function(modId, modCode, modName) {
        this.showLoadingState();

        const url = `${this.config.modDataUrl}${modId}/`;

        fetch(url)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    this.updateContentWithAnimation(data.data);
                    this.updateBadges('modification', data.data);
                } else {
                    this.showError('Ошибка загрузки данных модификации');
                }
            })
            .catch(error => {
                console.error('Ошибка загрузки данных модификации:', error);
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

        // Обновляем контент с задержкой для плавного перехода
        setTimeout(() => {
            this.updateParameters(data.parameters);
            this.updateComponents(data.components_by_type);

            // Переинициализируем тултипы
            this.reinitTooltips();

            // Fade in новый контент
            $parametersContent.removeClass('content-fade-out').addClass('content-fade-in');
            $componentsContent.removeClass('content-fade-out').addClass('content-fade-in');

            // Убираем классы анимации через некоторое время
            setTimeout(() => {
                $parametersContent.removeClass('content-fade-in');
                $componentsContent.removeClass('content-fade-in');
            }, 400);
        }, 200);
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
                html += `
                    <div class="parameter-item">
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
                html += `
                    <div class="device-component-group">
                        <h5 class="device-component-group__title">
                            <i class="fas fa-layer-group"></i> ${compType}
                        </h5>
                `;

                components.forEach(compData => {
                    html += `
                        <div class="device-component-item">
                            <div class="device-component-item__name">${compData.component.component_name}</div>
                            ${!compData.is_active ? '<span class="device-status-badge">Неактивный</span>' : ''}
                        </div>
                    `;
                });

                html += '</div>';
            });
        }

        $container.html(html);
    },

    updateBadges: function(type, data) {
        const $parametersBadge = $('#parameters-badge');
        const $componentsBadge = $('#components-badge');

        if (type === 'series') {
            // Для серии показываем базовый код
            const seriesCode = this.config.seriesName; // "Бреслер-0107.200"

            $parametersBadge
                .text(seriesCode)
                .removeClass('device-code-badge--modification');

            $componentsBadge
                .text(seriesCode)
                .removeClass('device-code-badge--modification');

        } else if (type === 'modification') {
            // Для модификации добавляем код модификации
            const modificationCode = data.full_code; // "Бреслер-0107.200.01"

            $parametersBadge
                .text(modificationCode)
                .addClass('device-code-badge--modification');

            $componentsBadge
                .text(modificationCode)
                .addClass('device-code-badge--modification');
        }
    },

    updateModificationStates: function($activeElement = null) {
        // Убираем активное состояние со всех модификаций
        $('.device-modification').removeClass('device-modification--active');

        // Добавляем активное состояние к выбранной модификации
        if ($activeElement) {
            $activeElement.addClass('device-modification--active');
        }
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
    }
};

// =============================================================================
// АВТОЗАПУСК
// =============================================================================

$(document).ready(function() {
    DeviceDetailManager.init();
});
