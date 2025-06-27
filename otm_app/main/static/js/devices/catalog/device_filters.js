/**
 * Модуль управления фильтрами и отображением модификаций устройства РЗА
 * Полная реализация с API интеграцией
 */
const DeviceFiltersManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    isInitialized: false,
    isLoading: false,

    // Кэш данных
    cache: {
        filterData: null,
        lastUpdate: null,
        ttl: 5 * 60 * 1000 // 5 минут
    },

    // Состояние фильтров
    filtersState: {
        search: '',
        selectedParameters: new Set(),
        selectedComponents: new Set(),
        isFiltersApplied: false,
        isCollapsed: false,
        activeDropdown: null
    },

    // Callbacks для связи с другими модулями
    callbacks: {
        onFiltersChanged: null,
        onModificationsFiltered: null
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            console.group('🚀 Инициализация DeviceFiltersManager');

            // Проверяем повторную инициализацию
            if (this.isInitialized) {
                console.warn('DeviceFiltersManager уже инициализирован');
                console.groupEnd();
                return false;
            }

            this.config = config || {};
            console.log('Config:', this.config);

            // Проверяем обязательные параметры
            if (!this.config.deviceId) {
                console.error('❌ DeviceFiltersManager: не указан deviceId');
                console.groupEnd();
                return false;
            }

            // Проверяем существование необходимых элементов DOM
            const requiredElements = {
                '#filters-section': 'Секция фильтров',
                '#filters-content': 'Контент фильтров',
                '#params-dropdown': 'Dropdown параметров',
                '#components-dropdown': 'Dropdown компонентов'
            };

            let allElementsExist = true;
            for (const [selector, description] of Object.entries(requiredElements)) {
                const exists = $(selector).length > 0;
                console.log(`${selector} (${description}):`, exists ? '✅ найден' : '❌ НЕ НАЙДЕН');
                if (!exists) {
                    allElementsExist = false;
                }
            }

            if (!allElementsExist) {
                console.error('❌ Не все необходимые элементы DOM найдены!');
                console.groupEnd();
                return false;
            }

            // Инициализируем компоненты
            console.log('📋 Привязка обработчиков событий...');
            this.bindEvents();

            console.log('💾 Восстановление состояния фильтров...');
            this.restoreFiltersState();

            // Загружаем данные для фильтров с защитой от ошибок
            console.log('📥 Загрузка данных фильтров...');
            this.loadFilterDataSafely();

            this.isInitialized = true;
            console.log('✅ DeviceFiltersManager успешно инициализирован');
            console.groupEnd();

            return true;

        } catch (error) {
            console.error('❌ Критическая ошибка инициализации DeviceFiltersManager:', error);
            console.groupEnd();

            // Пытаемся показать ошибку в UI
            try {
                this.showError('Ошибка инициализации фильтров');
            } catch (e) {
                console.error('Не удалось показать ошибку в UI:', e);
            }

            return false;
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // =============================================================
        // УПРАВЛЕНИЕ СЕКЦИЕЙ ФИЛЬТРОВ
        // =============================================================

        // Сворачивание/разворачивание фильтров
        $(document).on('click', '.device-filters-header', (e) => {
            e.preventDefault();
            this.toggleFiltersSection();
        });

        // =============================================================
        // ПОИСК ПО МОДИФИКАЦИЯМ В SIDEBAR
        // =============================================================

        // Поиск в списке модификаций
        $(document).on('input', '#modificationsSearch', () => {
            this.handleModificationsSearch();
        });

        // =============================================================
        // УПРАВЛЕНИЕ DROPDOWN ФИЛЬТРАМИ
        // =============================================================

        // Открытие/закрытие dropdown
        $(document).on('click', '.device-filter-select-toggle', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const dropdownId = $(e.currentTarget).siblings('.device-filter-dropdown').attr('id');
            this.toggleDropdown(dropdownId);
        });

        // Клики вне dropdown для их закрытия
        $(document).on('click', (e) => {
            if (!$(e.target).closest('.device-filter-select').length) {
                this.closeAllDropdowns();
            }
        });

        // Предотвращаем закрытие dropdown при клике внутри
        $(document).on('click', '.device-filter-dropdown', (e) => {
            e.stopPropagation();
        });

        // =============================================================
        // ПОИСК В ФИЛЬТРАХ
        // =============================================================

        // Поиск параметров
        $(document).on('input', '#params-search', (e) => {
            this.handleFilterSearch('parameters', $(e.target).val());
        });

        // Поиск компонентов
        $(document).on('input', '#components-search', (e) => {
            this.handleFilterSearch('components', $(e.target).val());
        });

        // =============================================================
        // ВЫБОР ФИЛЬТРОВ
        // =============================================================

        // Выбор параметров
        $(document).on('change', '.parameter-filter-checkbox', (e) => {
            const paramId = parseInt($(e.target).val());
            const isChecked = $(e.target).is(':checked');
            this.handleParameterToggle(paramId, isChecked);
        });

        // Выбор компонентов
        $(document).on('change', '.component-filter-checkbox', (e) => {
            const compId = parseInt($(e.target).val());
            const isChecked = $(e.target).is(':checked');
            this.handleComponentToggle(compId, isChecked);
        });

        // =============================================================
        // КНОПКИ ДЕЙСТВИЙ
        // =============================================================

        // Применение фильтров
        $(document).on('click', '#apply-filters', (e) => {
            e.preventDefault();
            this.applyFilters();
        });

        // Сброс фильтров
        $(document).on('click', '.device-btn-reset', (e) => {
            e.preventDefault();
            this.resetFilters();
        });

        // Быстрые действия
        $(document).on('click', '.filter-select-all', (e) => {
            e.preventDefault();
            const filterType = $(e.target).data('type');
            this.selectAllFilters(filterType);
        });

        $(document).on('click', '.filter-clear-all', (e) => {
            e.preventDefault();
            const filterType = $(e.target).data('type');
            this.clearAllFilters(filterType);
        });
    },

    // =========================================================================
    // БЕЗОПАСНАЯ ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadFilterDataSafely: function() {
        console.group('🔄 Безопасная загрузка данных фильтров');

        try {
            // Сначала показываем состояние загрузки
            console.log('Показываем индикатор загрузки...');
            this.showLoadingState();

            // Загружаем данные
            this.loadFilterData()
                .then(() => {
                    console.log('✅ Данные фильтров успешно загружены');
                    console.groupEnd();
                })
                .catch(error => {
                    console.error('❌ Ошибка загрузки данных фильтров:', error);
                    console.log('Показываем пустые фильтры как fallback...');

                    // Показываем минимальный интерфейс фильтров вместо постоянной загрузки
                    this.renderEmptyFilters();
                    console.groupEnd();
                });
        } catch (error) {
            console.error('❌ Критическая ошибка при загрузке фильтров:', error);
            console.log('Показываем пустые фильтры как fallback...');
            this.renderEmptyFilters();
            console.groupEnd();
        }
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadFilterData: function(forceReload = false) {
        // Проверяем, не выполняется ли уже загрузка
        if (this.isLoading) {
            console.warn('Загрузка фильтров уже выполняется');
            return Promise.reject('Загрузка уже выполняется');
        }

        // Проверяем кэш
        if (!forceReload && this.cache.filterData && this.isCacheValid()) {
            this.renderFilterData(this.cache.filterData);
            return Promise.resolve(this.cache.filterData);
        }

        this.isLoading = true;
        this.showLoadingState();

        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/filter/data/`;

        // Добавляем timeout для запроса
        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('Timeout: запрос занял слишком много времени')), 10000);
        });

        const fetchPromise = fetch(url, {
            method: 'GET',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        });

        return Promise.race([fetchPromise, timeoutPromise])
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                this.isLoading = false;
                this.hideLoadingState();

                if (data && data.success) {
                    // Обновляем кэш
                    this.cache.filterData = data.data;
                    this.cache.lastUpdate = Date.now();

                    // Отрисовываем данные
                    this.renderFilterData(data.data);
                    return data.data;
                } else {
                    throw new Error(data?.error || 'Некорректный ответ сервера');
                }
            })
            .catch(error => {
                this.isLoading = false;
                this.hideLoadingState();

                console.error('Ошибка загрузки данных фильтров:', error);

                // Показываем ошибку только если это не timeout и не сетевая ошибка
                if (error.message.includes('Timeout')) {
                    this.showError('Превышено время ожидания. Попробуйте позже.');
                } else if (error.message.includes('Failed to fetch')) {
                    this.showError('Ошибка сети. Проверьте подключение.');
                } else {
                    this.showError('Не удалось загрузить данные для фильтрации');
                }

                // В любом случае показываем минимальный интерфейс
                this.renderEmptyFilters();

                throw error;
            });
    },

    handleFilterSearch: function(filterType, searchQuery) {
        const params = new URLSearchParams();

        if (filterType === 'parameters') {
            params.append('params_search', searchQuery);
        } else if (filterType === 'components') {
            params.append('components_search', searchQuery);
        }

        // Дебаунс для поиска
        clearTimeout(this.searchTimeout);
        this.searchTimeout = setTimeout(() => {
            this.loadFilterDataWithSearch(params);
        }, 300);
    },

    loadFilterDataWithSearch: function(searchParams) {
        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/filter/data/?${searchParams}`;

        fetch(url, {
            method: 'GET',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                this.renderFilterData(data.data, true); // true = это результат поиска
            } else {
                console.error('Ошибка поиска в фильтрах:', data.error);
            }
        })
        .catch(error => {
            console.error('Ошибка поиска в фильтрах:', error);
        });
    },

    // =========================================================================
    // РЕЗЕРВНЫЙ РЕНДЕРИНГ ПУСТЫХ ФИЛЬТРОВ
    // =========================================================================

    renderEmptyFilters: function() {
        console.log('📝 Отрисовка пустых фильтров');

        const $content = $('#filters-content');
        if ($content.length === 0) {
            console.error('❌ Элемент #filters-content не найден для renderEmptyFilters');
            return;
        }

        const emptyHtml = `
            <div class="device-filter-group">
                <div class="device-filter-label">
                    <span><i class="fas fa-list-ul"></i> Параметры</span>
                    <span class="device-filter-counter empty" id="params-counter">0</span>
                </div>
                <div class="device-filter-select">
                    <div class="device-filter-select-toggle">
                        <span id="params-selected">Параметры недоступны</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="device-filter-dropdown" id="params-dropdown">
                        <div class="device-filter-empty">
                            <i class="fas fa-info-circle"></i>
                            <p>Параметры не загружены</p>
                        </div>
                    </div>
                </div>
            </div>
    
            <div class="device-filter-group">
                <div class="device-filter-label">
                    <span><i class="fas fa-microchip"></i> Компоненты</span>
                    <span class="device-filter-counter empty" id="components-counter">0</span>
                </div>
                <div class="device-filter-select">
                    <div class="device-filter-select-toggle">
                        <span id="components-selected">Компоненты недоступны</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="device-filter-dropdown" id="components-dropdown">
                        <div class="device-filter-empty">
                            <i class="fas fa-info-circle"></i>
                            <p>Компоненты не загружены</p>
                        </div>
                    </div>
                </div>
            </div>
    
            <div class="device-filters-actions">
                <button class="btn device-btn-apply" id="apply-filters" disabled>
                    <i class="fas fa-check"></i> Применить
                </button>
                <button class="btn device-btn-reset" disabled>
                    <i class="fas fa-times"></i> Сбросить
                </button>
            </div>
        `;

        $content.html(emptyHtml);
    },

    // =========================================================================
    // ОТРИСОВКА ИНТЕРФЕЙСА
    // =========================================================================

    renderFilterData: function(data, isSearchResult = false) {
        try {
            // Отрисовываем параметры
            this.renderParametersFilter(data.parameters || []);

            // Отрисовываем компоненты
            this.renderComponentsFilter(data.components_by_type || {}, data.component_types || []);

            // Обновляем счетчики
            this.updateCounters();

            // Восстанавливаем состояние выбранных элементов, если это не результат поиска
            if (!isSearchResult) {
                this.restoreSelectedState();
            }

        } catch (error) {
            console.error('Ошибка отрисовки данных фильтров:', error);
            this.showError('Ошибка отображения фильтров');
        }
    },

    renderParametersFilter: function(parameters) {
        const $dropdown = $('#params-dropdown');

        if (!parameters || parameters.length === 0) {
            $dropdown.html(this.getEmptyStateHtml('parameters'));
            return;
        }

        let html = `
            <div class="device-filter-search">
                <input type="text" 
                       id="params-search" 
                       placeholder="Поиск параметров..." 
                       class="form-control form-control-sm">
            </div>
            <div class="device-filter-quick-actions">
                <button type="button" class="device-filter-quick-btn filter-select-all" data-type="parameters">
                    Выбрать все
                </button>
                <button type="button" class="device-filter-quick-btn filter-clear-all" data-type="parameters">
                    Очистить
                </button>
            </div>
        `;

        parameters.forEach(param => {
            const isSelected = this.filtersState.selectedParameters.has(param.id);
            html += `
                <div class="device-filter-option ${isSelected ? 'selected' : ''}">
                    <input type="checkbox" 
                           class="parameter-filter-checkbox" 
                           value="${param.id}" 
                           id="param-${param.id}"
                           ${isSelected ? 'checked' : ''}>
                    <label for="param-${param.id}">
                        <div class="filter-option-name">${param.name}</div>
                        ${param.comment ? `<div class="filter-option-comment">${param.comment}</div>` : ''}
                        <div class="filter-option-type">${param.parameter_type_display || param.parameter_type}</div>
                    </label>
                </div>
            `;
        });

        $dropdown.html(html);
    },

    renderComponentsFilter: function(componentsByType, componentTypes) {
        const $dropdown = $('#components-dropdown');

        if (!componentsByType || Object.keys(componentsByType).length === 0) {
            $dropdown.html(this.getEmptyStateHtml('components'));
            return;
        }

        let html = `
            <div class="device-filter-search">
                <input type="text" 
                       id="components-search" 
                       placeholder="Поиск компонентов..." 
                       class="form-control form-control-sm">
            </div>
            <div class="device-filter-quick-actions">
                <button type="button" class="device-filter-quick-btn filter-select-all" data-type="components">
                    Выбрать все
                </button>
                <button type="button" class="device-filter-quick-btn filter-clear-all" data-type="components">
                    Очистить
                </button>
            </div>
        `;

        // Группируем компоненты по типам
        Object.entries(componentsByType).forEach(([typeName, components]) => {
            html += `<div class="device-filter-group-header">${typeName}</div>`;

            components.forEach(comp => {
                const isSelected = this.filtersState.selectedComponents.has(comp.id);
                html += `
                    <div class="device-filter-option ${isSelected ? 'selected' : ''}">
                        <input type="checkbox" 
                               class="component-filter-checkbox" 
                               value="${comp.id}" 
                               id="comp-${comp.id}"
                               ${isSelected ? 'checked' : ''}>
                        <label for="comp-${comp.id}">
                            <div class="filter-option-name">${comp.component_name}</div>
                            <div class="filter-option-type">${comp.component_type_name}</div>
                            ${!comp.is_active ? '<span class="filter-option-inactive">Неактивный</span>' : ''}
                        </label>
                    </div>
                `;
            });
        });

        $dropdown.html(html);
    },

    getEmptyStateHtml: function(type) {
        const messages = {
            parameters: 'Параметры не найдены',
            components: 'Компоненты не найдены'
        };

        return `
            <div class="device-filter-empty">
                <i class="fas fa-info-circle"></i>
                <p>${messages[type]}</p>
            </div>
        `;
    },

    // =========================================================================
    // УПРАВЛЕНИЕ DROPDOWN
    // =========================================================================

    toggleDropdown: function(dropdownId) {
        const $dropdown = $(`#${dropdownId}`);
        const $toggle = $dropdown.siblings('.device-filter-select-toggle');

        // Закрываем все остальные dropdown
        this.closeAllDropdowns(dropdownId);

        // Переключаем текущий dropdown
        const isShowing = $dropdown.hasClass('show');

        if (isShowing) {
            this.closeDropdown(dropdownId);
        } else {
            this.openDropdown(dropdownId);
        }
    },

    openDropdown: function(dropdownId) {
        const $dropdown = $(`#${dropdownId}`);
        const $toggle = $dropdown.siblings('.device-filter-select-toggle');

        // Загружаем данные если dropdown пустой
        if ($dropdown.is(':empty')) {
            this.loadDropdownContent(dropdownId);
        }

        $dropdown.addClass('show');
        $toggle.addClass('active');
        this.filtersState.activeDropdown = dropdownId;

        console.log('🔄 Dropdown', dropdownId, 'открыт');
    },

    closeDropdown: function(dropdownId) {
        const $dropdown = $(`#${dropdownId}`);
        const $toggle = $dropdown.siblings('.device-filter-select-toggle');

        $dropdown.removeClass('show');
        $toggle.removeClass('active');

        if (this.filtersState.activeDropdown === dropdownId) {
            this.filtersState.activeDropdown = null;
        }
    },

    closeAllDropdowns: function(exceptId = null) {
        $('.device-filter-dropdown').each((index, element) => {
            const dropdownId = $(element).attr('id');
            if (dropdownId !== exceptId) {
                this.closeDropdown(dropdownId);
            }
        });
    },

    loadDropdownContent: function(dropdownId) {
        // Содержимое загружается в loadFilterData()
        console.log('📝 Загружено содержимое для', dropdownId);
    },

    // =========================================================================
    // ОБРАБОТКА ВЫБОРА ФИЛЬТРОВ
    // =========================================================================

    handleParameterToggle: function(paramId, isChecked) {
        if (isChecked) {
            this.filtersState.selectedParameters.add(paramId);
        } else {
            this.filtersState.selectedParameters.delete(paramId);
        }

        this.updateCounters();
        this.updateFilterUI();
        this.saveFiltersState();

        console.log('🔄 Параметр', paramId, isChecked ? 'выбран' : 'снят');
    },

    handleComponentToggle: function(compId, isChecked) {
        if (isChecked) {
            this.filtersState.selectedComponents.add(compId);
        } else {
            this.filtersState.selectedComponents.delete(compId);
        }

        this.updateCounters();
        this.updateFilterUI();
        this.saveFiltersState();

        console.log('🔄 Компонент', compId, isChecked ? 'выбран' : 'снят');
    },

    selectAllFilters: function(filterType) {
        if (filterType === 'parameters') {
            $('.parameter-filter-checkbox').each((index, checkbox) => {
                const paramId = parseInt($(checkbox).val());
                this.filtersState.selectedParameters.add(paramId);
                $(checkbox).prop('checked', true);
                $(checkbox).closest('.device-filter-option').addClass('selected');
            });
        } else if (filterType === 'components') {
            $('.component-filter-checkbox').each((index, checkbox) => {
                const compId = parseInt($(checkbox).val());
                this.filtersState.selectedComponents.add(compId);
                $(checkbox).prop('checked', true);
                $(checkbox).closest('.device-filter-option').addClass('selected');
            });
        }

        this.updateCounters();
        this.updateFilterUI();
        this.saveFiltersState();
    },

    clearAllFilters: function(filterType) {
        if (filterType === 'parameters') {
            this.filtersState.selectedParameters.clear();
            $('.parameter-filter-checkbox').prop('checked', false);
            $('.parameter-filter-checkbox').closest('.device-filter-option').removeClass('selected');
        } else if (filterType === 'components') {
            this.filtersState.selectedComponents.clear();
            $('.component-filter-checkbox').prop('checked', false);
            $('.component-filter-checkbox').closest('.device-filter-option').removeClass('selected');
        }

        this.updateCounters();
        this.updateFilterUI();
        this.saveFiltersState();
    },

    // =========================================================================
    // ПРИМЕНЕНИЕ И СБРОС ФИЛЬТРОВ
    // =========================================================================

    applyFilters: function() {
        const filterData = {
            parameter_ids: Array.from(this.filtersState.selectedParameters),
            component_ids: Array.from(this.filtersState.selectedComponents),
            search: this.filtersState.search
        };

        console.log('✅ Применение фильтров:', filterData);

        this.setButtonLoading('#apply-filters', true);

        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/filter/apply/`;

        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': this.getCookie('csrftoken')
            },
            body: JSON.stringify(filterData)
        })
        .then(response => response.json())
        .then(data => {
            this.setButtonLoading('#apply-filters', false);

            if (data.success) {
                this.filtersState.isFiltersApplied = true;
                this.updateFilterUI();
                this.updateModificationsList(data.data.modifications);

                // Уведомляем другие модули
                if (this.callbacks.onModificationsFiltered) {
                    this.callbacks.onModificationsFiltered(data.data);
                }

                this.showNotification('success', 'Фильтры применены',
                    `Найдено модификаций: ${data.data.total_count}`);
            } else {
                this.showNotification('error', 'Ошибка применения фильтров', data.error);
            }
        })
        .catch(error => {
            this.setButtonLoading('#apply-filters', false);
            console.error('Ошибка применения фильтров:', error);
            this.showNotification('error', 'Ошибка', 'Не удалось применить фильтры');
        });
    },

    resetFilters: function() {
        console.log('🔄 Сброс фильтров');

        // Очищаем состояние фильтров
        this.filtersState.selectedParameters.clear();
        this.filtersState.selectedComponents.clear();
        this.filtersState.search = '';
        this.filtersState.isFiltersApplied = false;

        // Очищаем поисковые поля
        $('#modificationsSearch').val('');
        $('#params-search').val('');
        $('#components-search').val('');

        // Снимаем выделение с чекбоксов
        $('.parameter-filter-checkbox, .component-filter-checkbox').prop('checked', false);
        $('.device-filter-option').removeClass('selected');

        // Сбрасываем счетчики
        this.updateCounters();

        // Показываем все модификации
        this.showAllModifications();

        // Обновляем UI
        this.updateFilterUI();

        // Сохраняем состояние
        this.saveFiltersState();

        this.showNotification('info', 'Фильтры сброшены', 'Показаны все модификации');
    },

    showAllModifications: function() {
        $('.device-modification-item').show();
        this.updateModificationsInfo();
    },

    // =========================================================================
    // ОБРАБОТКА ПОИСКА ПО МОДИФИКАЦИЯМ
    // =========================================================================

    handleModificationsSearch: function() {
        const searchTerm = $('#modificationsSearch').val().toLowerCase().trim();
        this.filtersState.search = searchTerm;

        if (searchTerm === '') {
            // Показываем все модификации
            $('.device-modification-item').show();
            this.updateModificationsInfo();
            return;
        }

        // Фильтруем модификации по поисковому запросу
        let visibleCount = 0;
        $('.device-modification-item').each(function() {
            const $item = $(this);

            // Не фильтруем серию устройства
            if ($item.hasClass('device-modification-item--series')) {
                $item.show();
                visibleCount++;
                return;
            }

            const modCode = ($item.data('mod-code') || '').toLowerCase();
            const modName = ($item.data('mod-name') || '').toLowerCase();
            const alterCode = ($item.data('alter-mod-code') || '').toLowerCase();

            const isVisible = modCode.includes(searchTerm) ||
                            modName.includes(searchTerm) ||
                            alterCode.includes(searchTerm);

            if (isVisible) {
                $item.show();
                visibleCount++;
            } else {
                $item.hide();
            }
        });

        this.updateModificationsInfo(visibleCount);
        this.saveFiltersState();
    },

    updateModificationsList: function(modifications) {
        // Скрываем все модификации
        $('.device-modification-item:not(.device-modification-item--series)').hide();

        // Показываем только отфильтрованные
        modifications.forEach(mod => {
            $(`.device-modification-item[data-mod-id="${mod.id}"]`).show();
        });

        this.updateModificationsInfo(modifications.length);
    },

    updateModificationsInfo: function(visibleCount = null) {
        const totalCount = $('.device-modification-item:not(.device-modification-item--series)').length;

        if (visibleCount === null) {
            visibleCount = $('.device-modification-item:not(.device-modification-item--series):visible').length;
        }

        console.log(`Показано модификаций: ${visibleCount} из ${totalCount}`);

        // Обновляем индикатор, если он есть
        const $indicator = $('#modificationsInfo');
        if ($indicator.length) {
            $indicator.text(`Показано: ${visibleCount} модификаций`);
        }
    },

    // =========================================================================
    // УПРАВЛЕНИЕ СОСТОЯНИЕМ UI
    // =========================================================================

    updateCounters: function() {
        $('#params-counter').text(`${this.filtersState.selectedParameters.size}`);
        $('#components-counter').text(`${this.filtersState.selectedComponents.size}`);

        // Обновляем классы счетчиков
        $('#params-counter').toggleClass('empty', this.filtersState.selectedParameters.size === 0);
        $('#components-counter').toggleClass('empty', this.filtersState.selectedComponents.size === 0);
    },

    updateFilterUI: function() {
        // Обновляем кнопку "Применить"
        const hasFilters = this.filtersState.selectedParameters.size > 0 ||
                          this.filtersState.selectedComponents.size > 0;

        $('#apply-filters').prop('disabled', !hasFilters);

        // Обновляем текст выбранных элементов
        this.updateSelectedText();

        // Визуальная индикация примененных фильтров
        const $section = $('.device-filters-section');
        if (this.filtersState.isFiltersApplied && hasFilters) {
            $section.addClass('filters-active');
        } else {
            $section.removeClass('filters-active');
        }
    },

    updateSelectedText: function() {
        // Обновляем текст для параметров
        const paramCount = this.filtersState.selectedParameters.size;
        if (paramCount === 0) {
            $('#params-selected').text('Выберите параметры');
        } else {
            $('#params-selected').text(`Выбрано параметров: ${paramCount}`);
        }

        // Обновляем текст для компонентов
        const compCount = this.filtersState.selectedComponents.size;
        if (compCount === 0) {
            $('#components-selected').text('Выберите компоненты');
        } else {
            $('#components-selected').text(`Выбрано компонентов: ${compCount}`);
        }
    },

    restoreSelectedState: function() {
        // Восстанавливаем состояние чекбоксов
        this.filtersState.selectedParameters.forEach(paramId => {
            $(`#param-${paramId}`).prop('checked', true);
            $(`#param-${paramId}`).closest('.device-filter-option').addClass('selected');
        });

        this.filtersState.selectedComponents.forEach(compId => {
            $(`#comp-${compId}`).prop('checked', true);
            $(`#comp-${compId}`).closest('.device-filter-option').addClass('selected');
        });
    },

    // =========================================================================
    // УПРАВЛЕНИЕ СВОРАЧИВАНИЕМ ФИЛЬТРОВ
    // =========================================================================

    toggleFiltersSection: function(forceCollapse = null) {
        const $section = $('.device-filters-section');
        const $content = $('#filters-content');
        const $toggle = $('#filters-toggle i');

        // Предотвращаем множественные клики во время анимации
        if ($content.hasClass('animating')) {
            return;
        }

        if (forceCollapse !== null) {
            // Принудительное состояние
            this.filtersState.isCollapsed = forceCollapse;
        } else {
            // Переключение состояния
            this.filtersState.isCollapsed = !this.filtersState.isCollapsed;
        }

        // Добавляем класс анимации
        $content.addClass('animating');

        if (this.filtersState.isCollapsed) {
            // Сворачиваем
            $section.addClass('collapsed');
            $toggle.css('transform', 'rotate(-90deg)');

            // Получаем текущую высоту и устанавливаем ее
            const currentHeight = $content.outerHeight();
            $content.css({
                'max-height': currentHeight + 'px',
                'overflow': 'hidden'
            });

            // Принудительный reflow для корректной работы transition
            requestAnimationFrame(() => {
                $content.css('max-height', '0px');
            });

        } else {
            // Разворачиваем
            $section.removeClass('collapsed');
            $toggle.css('transform', 'rotate(0deg)');

            // Временно убираем max-height чтобы получить естественную высоту
            $content.css({
                'max-height': 'none',
                'overflow': 'hidden',
                'position': 'absolute',
                'visibility': 'hidden'
            });

            const naturalHeight = $content.outerHeight();

            // Возвращаем стили и начинаем анимацию
            $content.css({
                'position': '',
                'visibility': '',
                'max-height': '0px'
            });

            // Принудительный reflow
            requestAnimationFrame(() => {
                $content.css('max-height', naturalHeight + 'px');
            });
        }

        // Убираем класс анимации и очищаем стили после завершения
        setTimeout(() => {
            $content.removeClass('animating');

            if (!this.filtersState.isCollapsed) {
                // снимаем max-height, чтобы контент мог занять свою высоту
                $content.css('max-height', '');

                // проверяем, выходит ли контент за рамки контейнера
                const el = $content.get(0);
                if (el && el.scrollHeight > el.clientHeight) {
                    $content.addClass('scrollable');
                } else {
                    $content.removeClass('scrollable');
                }
            }
        }, 300);

        // Сохраняем состояние
        this.saveFiltersState();

        console.log('🔄 Фильтры', this.filtersState.isCollapsed ? 'свернуты' : 'развернуты');
    },

    // =========================================================================
    // СОСТОЯНИЯ ЗАГРУЗКИ И ОШИБОК
    // =========================================================================

    showLoadingState: function() {
        const $content = $('#filters-content');

        // Проверяем, что элемент существует
        if ($content.length === 0) {
            console.error('❌ Элемент #filters-content не найден');
            return;
        }

        const loadingHtml = `
            <div class="device-filter-loading">
                <div class="spinner-border text-primary" role="status" style="width: 1.5rem; height: 1.5rem;">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
                <p class="mt-2 mb-0 text-muted" style="font-size: 0.9rem;">Загрузка фильтров...</p>
            </div>
        `;

        $content.html(loadingHtml);
        console.log('🔄 Показано состояние загрузки фильтров');
    },

    hideLoadingState: function() {
        // Реальная логика скрытия загрузки
        const $loading = $('.device-filter-loading');
        if ($loading.length > 0) {
            $loading.fadeOut(200, function() {
                $(this).remove();
            });
            console.log('✅ Скрыто состояние загрузки фильтров');
        }
    },

    showError: function(message) {
        const $content = $('#filters-content');
        if ($content.length === 0) {
            console.error('❌ Элемент #filters-content не найден для showError');
            return;
        }

        const errorHtml = `
            <div class="device-filter-error">
                <div class="text-center py-3">
                    <i class="fas fa-exclamation-triangle text-warning mb-2" style="font-size: 2rem;"></i>
                    <p class="mb-2 text-muted">${message}</p>
                    <button type="button" 
                            class="btn btn-sm btn-outline-primary" 
                            onclick="DeviceFiltersManager.retryLoadingFilters()">
                        <i class="fas fa-redo"></i> Попробовать снова
                    </button>
                </div>
            </div>
        `;

        $content.html(errorHtml);
    },

    // =========================================================================
    // МЕТОДЫ ДЛЯ ПОВТОРНОЙ ЗАГРУЗКИ
    // =========================================================================

    retryLoadingFilters: function() {
        console.log('🔄 Повторная загрузка фильтров');
        this.clearCache();
        this.loadFilterDataSafely();
    },

    // Метод для принудительной перезагрузки фильтров (для отладки)
    forceReloadFilters: function() {
        console.log('🔄 Принудительная перезагрузка фильтров');
        this.isLoading = false; // Сбрасываем флаг загрузки
        this.clearCache();
        this.loadFilterData(true);
    },

    // =========================================================================
    // УПРАВЛЕНИЕ СОСТОЯНИЕМ ФИЛЬТРОВ
    // =========================================================================

    saveFiltersState: function() {
        try {
            const state = {
                isCollapsed: this.filtersState.isCollapsed,
                search: this.filtersState.search,
                selectedParameters: Array.from(this.filtersState.selectedParameters),
                selectedComponents: Array.from(this.filtersState.selectedComponents),
                isFiltersApplied: this.filtersState.isFiltersApplied
            };

            localStorage.setItem(`device-filters-state-${this.config.deviceId}`, JSON.stringify(state));
        } catch (error) {
            console.warn('Не удалось сохранить состояние фильтров:', error);
        }
    },

    restoreFiltersState: function() {
        try {
            const savedState = localStorage.getItem(`device-filters-state-${this.config.deviceId}`);
            if (savedState) {
                const state = JSON.parse(savedState);

                // Восстанавливаем состояние сворачивания
                if (state.isCollapsed) {
                    this.filtersState.isCollapsed = true;
                    // Применяем состояние после небольшой задержки, чтобы DOM успел загрузиться
                    setTimeout(() => {
                        this.toggleFiltersSection(true);
                    }, 100);
                }

                // Восстанавливаем поисковый запрос
                if (state.search) {
                    this.filtersState.search = state.search;
                    setTimeout(() => {
                        $('#modificationsSearch').val(state.search);
                        this.handleModificationsSearch();
                    }, 100);
                }

                // Восстанавливаем выбранные фильтры
                if (state.selectedParameters) {
                    this.filtersState.selectedParameters = new Set(state.selectedParameters);
                }
                if (state.selectedComponents) {
                    this.filtersState.selectedComponents = new Set(state.selectedComponents);
                }

                this.filtersState.isFiltersApplied = state.isFiltersApplied || false;
            }
        } catch (error) {
            console.warn('Не удалось восстановить состояние фильтров:', error);
        }
    },

    // =========================================================================
    // КЭШИРОВАНИЕ
    // =========================================================================

    isCacheValid: function() {
        return this.cache.lastUpdate &&
               (Date.now() - this.cache.lastUpdate) < this.cache.ttl;
    },

    clearCache: function() {
        this.cache.filterData = null;
        this.cache.lastUpdate = null;
    },

    // =========================================================================
    // CALLBACKS И ИНТЕГРАЦИЯ
    // =========================================================================

    setFiltersChangedCallback: function(callback) {
        this.callbacks.onFiltersChanged = callback;
    },

    setModificationsFilteredCallback: function(callback) {
        this.callbacks.onModificationsFiltered = callback;
    },

    // =========================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // =========================================================================

    setButtonLoading: function(buttonSelector, loading) {
        const $button = $(buttonSelector);

        if (loading) {
            $button.addClass('btn-loading').prop('disabled', true);

            // Добавляем спиннер
            const originalText = $button.html();
            $button.data('original-text', originalText);
            $button.html('<span class="spinner-border spinner-border-sm me-2" role="status"></span>Применение...');
        } else {
            $button.removeClass('btn-loading').prop('disabled', false);

            // Восстанавливаем оригинальный текст
            const originalText = $button.data('original-text');
            if (originalText) {
                $button.html(originalText);
            }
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
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 3000,
                timerProgressBar: true
            });
        } else {
            console.log(`${type.toUpperCase()}: ${title} - ${text}`);
        }
    },

    // Получение состояния для отладки
    getState: function() {
        return {
            filters: {
                search: this.filtersState.search,
                selectedParameters: Array.from(this.filtersState.selectedParameters),
                selectedComponents: Array.from(this.filtersState.selectedComponents),
                isFiltersApplied: this.filtersState.isFiltersApplied,
                isCollapsed: this.filtersState.isCollapsed
            },
            isInitialized: this.isInitialized,
            isLoading: this.isLoading,
            cache: {
                hasData: !!this.cache.filterData,
                lastUpdate: this.cache.lastUpdate,
                isValid: this.isCacheValid()
            }
        };
    }
};
