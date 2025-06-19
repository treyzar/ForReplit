/**
 * Модуль управления фильтрами и отображением модификаций устройства РЗА
 * Отвечает за боковую панель фильтров и поиск (без функционала сворачивания)
 */
const DeviceFiltersManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    isInitialized: false,

    // Состояние фильтров
    filtersState: {
        search: '',
        selectedParameters: new Set(),
        selectedComponents: new Set(),
        isFiltersApplied: false
    },

    // Callbacks для связи с другими модулями
    callbacks: {
        onFiltersChanged: null
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            // Проверяем повторную инициализацию
            if (this.isInitialized) {
                console.warn('DeviceFiltersManager уже инициализирован');
                return false;
            }

            this.config = config || {};

            // Инициализируем компоненты
            this.bindEvents();

            this.isInitialized = true;

            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceFiltersManager:', error);
            return false;
        }
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // =============================================================
        // ПОИСК ПО МОДИФИКАЦИЯМ
        // =============================================================

        // Поиск в основной области (по коду/названию модификации)
        $(document).on('input', '#modificationsSearch', () => {
            this.handleModificationsSearch();
        });

        // =============================================================
        // ПОИСКОВЫЕ ПОЛЯ В ФИЛЬТРАХ (пока заглушки)
        // =============================================================

        // Поиск параметров
        $(document).on('focus', '#parametersSearch', () => {
            this.handleParametersSearchFocus();
        });

        $(document).on('input', '#parametersSearch', () => {
            this.handleParametersSearch();
        });

        // Поиск компонентов
        $(document).on('focus', '#componentsSearch', () => {
            this.handleComponentsSearchFocus();
        });

        $(document).on('input', '#componentsSearch', () => {
            this.handleComponentsSearch();
        });

        // =============================================================
        // КНОПКИ УПРАВЛЕНИЯ ФИЛЬТРАМИ (пока заглушки)
        // =============================================================

        // Применить фильтры
        $(document).on('click', '#applyFilters', () => {
            this.applyFilters();
        });

        // Сбросить фильтры
        $(document).on('click', '#resetFilters', () => {
            this.resetFilters();
        });
    },

    // =========================================================================
    // ОБРАБОТКА ПОИСКА ПО МОДИФИКАЦИЯМ
    // =========================================================================

    handleModificationsSearch: function() {
        const searchTerm = $('#modificationsSearch').val().toLowerCase().trim();
        this.filtersState.search = searchTerm;

        if (searchTerm === '') {
            // Показываем все модификации
            $('.modification-card').show();
            this.updateModificationsInfo();
            return;
        }

        // Фильтруем модификации по поисковому запросу
        let visibleCount = 0;
        $('.modification-card').each(function() {
            const $card = $(this);
            const modCode = ($card.data('mod-code') || '').toLowerCase();
            const modName = ($card.data('mod-name') || '').toLowerCase();
            const alterCode = ($card.data('alter-mod-code') || '').toLowerCase();

            const isVisible = modCode.includes(searchTerm) ||
                            modName.includes(searchTerm) ||
                            alterCode.includes(searchTerm);

            if (isVisible) {
                $card.show();
                visibleCount++;
            } else {
                $card.hide();
            }
        });

        this.updateModificationsInfo(visibleCount);
    },

    updateModificationsInfo: function(visibleCount = null) {
        const $info = $('#modificationsInfo');
        const totalCount = $('.modification-card').length;

        if (visibleCount === null) {
            visibleCount = totalCount;
        }

        if (visibleCount === totalCount) {
            $info.text(`Показано: ${totalCount} модификаций`);
        } else {
            $info.text(`Найдено: ${visibleCount} из ${totalCount} модификаций`);
        }
    },

    // =========================================================================
    // УПРАВЛЕНИЕ ФИЛЬТРАМИ (заглушки для будущей реализации)
    // =========================================================================

    handleParametersSearchFocus: function() {
        this.showParametersPlaceholder();
    },

    handleParametersSearch: function() {
        const searchTerm = $('#parametersSearch').val().toLowerCase().trim();
    },

    handleComponentsSearchFocus: function() {
        this.showComponentsPlaceholder();
    },

    handleComponentsSearch: function() {
        const searchTerm = $('#componentsSearch').val().toLowerCase().trim();
    },

    applyFilters: function() {
        console.log('✅ Применение фильтров:', {
            parameters: Array.from(this.filtersState.selectedParameters),
            components: Array.from(this.filtersState.selectedComponents)
        });

        this.showNotification('info', 'Фильтры', 'Функция фильтрации будет реализована позже');
    },

    resetFilters: function() {

        // Очищаем состояние фильтров
        this.filtersState.selectedParameters.clear();
        this.filtersState.selectedComponents.clear();
        this.filtersState.search = '';
        this.filtersState.isFiltersApplied = false;

        // Очищаем поисковые поля
        $('#modificationsSearch').val('');
        $('#parametersSearch').val('');
        $('#componentsSearch').val('');

        // Сбрасываем счетчики
        this.updateCounters();

        // Показываем все модификации
        $('.modification-card').show();
        this.updateModificationsInfo();

        this.resetFilterLists();
    },

    // =========================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // =========================================================================

    showParametersPlaceholder: function() {
        const $list = $('#parametersList');
        if ($list.find('.filter-list-placeholder').length > 0) {
            $list.html(`
                <div class="filter-list-placeholder">
                    <i class="fas fa-spinner fa-spin"></i>
                    <span>Загрузка параметров...</span>
                </div>
            `);
        }
    },

    showComponentsPlaceholder: function() {
        const $list = $('#componentsList');
        if ($list.find('.filter-list-placeholder').length > 0) {
            $list.html(`
                <div class="filter-list-placeholder">
                    <i class="fas fa-spinner fa-spin"></i>
                    <span>Загрузка компонентов...</span>
                </div>
            `);
        }
    },

    updateCounters: function() {
        $('#parametersCounter').text(`(${this.filtersState.selectedParameters.size})`);
        $('#componentsCounter').text(`(${this.filtersState.selectedComponents.size})`);
    },

    resetFilterLists: function() {
        // Возвращаем placeholder'ы в списки фильтров
        $('#parametersList').html(`
            <div class="filter-list-placeholder">
                <i class="fas fa-info-circle"></i>
                <span>Кликните для поиска параметров</span>
            </div>
        `);

        $('#componentsList').html(`
            <div class="filter-list-placeholder">
                <i class="fas fa-info-circle"></i>
                <span>Кликните для поиска компонентов</span>
            </div>
        `);
    },

    // =========================================================================
    // CALLBACKS И ИНТЕГРАЦИЯ
    // =========================================================================

    setFiltersChangedCallback: function(callback) {
        this.callbacks.onFiltersChanged = callback;
    },

    // Метод для обновления списка модификаций извне
    updateModificationsList: function(modificationsHtml) {
        const $list = $('#modificationsList');

        if (modificationsHtml) {
            $list.html(modificationsHtml);
        }

        this.updateModificationsInfo();

        // Применяем текущий поисковый фильтр если есть
        if (this.filtersState.search) {
            $('#modificationsSearch').val(this.filtersState.search);
            this.handleModificationsSearch();
        }
    },

    // =========================================================================
    // УТИЛИТЫ
    // =========================================================================

    showNotification: function(type, title, text) {
        if (typeof Swal !== 'undefined') {
            Swal.fire(title, text, type);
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
                isFiltersApplied: this.filtersState.isFiltersApplied
            },
            isInitialized: this.isInitialized
        };
    }
};
