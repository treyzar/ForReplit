/**
 * parameter_core.js - Ядро системы параметров с публичным API
 * Координирует все остальные модули и предоставляет единый интерфейс
 */

TerminalSystem.Parameter = {

    // =================================================================
    // КОНФИГУРАЦИЯ И СОСТОЯНИЕ
    // =================================================================

    /**
     * Константы и настройки модуля
     */
    CONFIG: {
        MAX_RECURSION_DEPTH: 10,
        MAX_FIELD_NAME_LENGTH: 20,
        ANIMATION_DURATION: 200,
        SAFE_ID_PATTERN: /[^a-zA-Z0-9_-]/g,
        REQUIRED_MODULES: [
            'ParameterUI',
            'ParameterRenderer',
            'CompositeParameters',
            'ParameterDataModel',
            'ParameterEventHandlers',
            'ParameterDiagnostics'
        ]
    },

    /**
     * Состояние ядра модуля
     */
    state: {
        isInitialized: false,
        processingCount: 0,
        loadedModules: [],
        initializationOrder: [],
        initializationStartTime: null,
        initializationEndTime: null,
        lastError: null
    },

    /**
     * Конфигурация системы параметров
     */
    config: {
        enableDiagnostics: false,           // модуль диагностики отключен (нужно доработать)
        enablePerformanceTracking: true,
        autoSetupHandlers: true,
        logInitialization: false
    },

    // =================================================================
    // ИНИЦИАЛИЗАЦИЯ И УПРАВЛЕНИЕ МОДУЛЯМИ
    // =================================================================

    /**
     * Главная функция инициализации всей системы параметров
     */
    init: function() {
        if (this.state.isInitialized) {
            console.warn('Parameter уже инициализирован');
            return false;
        }

        this.state.initializationStartTime = performance.now();

        try {
            if (this.config.logInitialization) {
                console.group('🚀 Инициализация модульной системы параметров');
            }

            // Проверяем наличие всех необходимых модулей
            this.validateDependencies();

            // Инициализируем модули в правильном порядке
            this.initializeModules();

            // Ждем завершения инициализации всех модулей
            this.waitForSystemReady()
                .then(() => {
                    this.onSystemReady();
                })
                .catch((error) => {
                    this.handleInitializationError(error);
                });

            return true;

        } catch (error) {
            this.handleInitializationError(error);
            return false;
        }
    },

    /**
     * Валидация наличия всех необходимых модулей
     */
    validateDependencies: function() {
        const missingModules = [];
        const loadedModules = [];

        this.CONFIG.REQUIRED_MODULES.forEach(moduleName => {
            if (TerminalSystem[moduleName] && typeof TerminalSystem[moduleName] === 'object') {
                loadedModules.push(moduleName);
            } else {
                missingModules.push(moduleName);
            }
        });

        this.state.loadedModules = loadedModules;

        if (missingModules.length > 0) {
            throw new Error(`Отсутствуют обязательные модули: ${missingModules.join(', ')}`);
        }

        // Проверяем, что у каждого модуля есть метод init
        loadedModules.forEach(moduleName => {
            const module = TerminalSystem[moduleName];
            if (!module.init || typeof module.init !== 'function') {
                throw new Error(`Модуль ${moduleName} не имеет метода init()`);
            }
        });

        if (this.config.logInitialization) {
            console.log('✅ Валидация зависимостей прошла успешно');
        }
    },

    /**
     * Инициализация модулей в правильном порядке
     */
    initializeModules: function() {
        // Порядок инициализации критичен!
        const initOrder = [
            'ParameterUI',           // UI элементы (независимые)
            'ParameterRenderer',     // Рендеринг (зависит от UI)
            'CompositeParameters',   // Составные параметры (зависит от UI и Renderer)
            'ParameterDataModel',    // Модель данных (зависит от всех выше)
            'ParameterEventHandlers', // События (зависит от всех)
            'ParameterDiagnostics'   // Диагностика (последняя)
        ];

        initOrder.forEach(moduleName => {
            if (this.state.loadedModules.includes(moduleName)) {

                try {
                    const result = TerminalSystem[moduleName].init();
                    this.state.initializationOrder.push(moduleName);

                    if (result === false) {
                        console.warn(`⚠️ Модуль ${moduleName} вернул false при инициализации`);
                    }
                } catch (error) {
                    console.error(`❌ Ошибка при инициализации модуля ${moduleName}:`, error);
                    throw error;
                }
            }
        });
    },

    /**
     * Ожидание готовности системы
     */
    waitForSystemReady: function() {
        return new Promise((resolve, reject) => {
            const checkReady = () => {
                try {
                    // Разрешаем, как только все модули проинициализировались
                    if (this.state.initializationOrder.length === this.state.loadedModules.length) {
                        resolve();
                    } else {
                        // Проверяем еще раз через небольшой интервал
                        setTimeout(checkReady, 50);
                    }
                } catch (error) {
                    reject(error);
                }
            };

            // Таймаут для предотвращения бесконечного ожидания
            setTimeout(() => {
                reject(new Error('Превышено время ожидания готовности системы (5 секунд)'));
            }, 5000);

            checkReady();
        });
    },

    /**
     * Обработка успешной инициализации системы
     */
    onSystemReady: function() {
        try {
            this.state.initializationEndTime = performance.now();
            const initTime = this.state.initializationEndTime - this.state.initializationStartTime;

            this.state.isInitialized = true;

            // Автоматически настраиваем обработчики событий
            if (this.config.autoSetupHandlers) {
                this.setupParameterHandlers();
            }

            // Запускаем диагностику если включена
            if (this.config.enableDiagnostics && TerminalSystem.ParameterDiagnostics) {
                // Небольшая задержка для завершения всех инициализаций
                setTimeout(() => {
                    TerminalSystem.ParameterDiagnostics.quickHealthCheck();
                }, 100);
            }

            if (this.config.logInitialization) {
                console.log(`✅ Система параметров готова к работе! Время инициализации: ${initTime.toFixed(2)}мс`);
                console.groupEnd();
            }

            // Уведомляем другие системы о готовности
            this.notifySystemReady();

        } catch (error) {
            this.handleInitializationError(error);
        }
    },

    /**
     * Уведомление о готовности системы
     */
    notifySystemReady: function() {
        // Создаем кастомное событие для уведомления других систем
        const readyEvent = new CustomEvent('parameterSystemReady', {
            detail: {
                initTime: this.state.initializationEndTime - this.state.initializationStartTime,
                modules: this.getSystemInfo()
            }
        });

        document.dispatchEvent(readyEvent);
    },

    /**
     * Обработка ошибок инициализации
     */
    handleInitializationError: function(error) {
        this.state.lastError = error;

        console.error('❌ Ошибка инициализации системы параметров:', error);

        if (this.config.logInitialization) {
            console.groupEnd();
        }

        // Попытка диагностики проблемы
        if (TerminalSystem.ParameterDiagnostics && TerminalSystem.ParameterDiagnostics.state?.isInitialized) {
            try {
                TerminalSystem.ParameterDiagnostics.quickHealthCheck();
            } catch (diagError) {
                console.error('Не удалось запустить диагностику:', diagError);
            }
        }

        // Уведомляем пользователя
        if (TerminalSystem.utils && TerminalSystem.utils.showToast) {
            TerminalSystem.utils.showToast('Ошибка при инициализации системы параметров', false);
        }
    },

    /**
     * Проверка готовности системы
     */
    isReady: function() {
        return this.state.isInitialized &&
               this.state.initializationOrder.length === this.state.loadedModules.length;
    },

    // =================================================================
    // ОСНОВНЫЕ ФУНКЦИИ API (публичный интерфейс)
    // =================================================================

    /**
     * Создание группы параметров
     */
    createParameterGroup: function(param, level = 0, rootParam = null, visited = new Set()) {
        this.ensureSystemReady();
        return TerminalSystem.ParameterRenderer.createParameterGroup(param, level, rootParam, visited);
    },

    /**
     * Настройка обработчиков событий параметров
     */
    setupParameterHandlers: function() {
        this.ensureSystemReady();

        try {
            const result = TerminalSystem.ParameterEventHandlers.setup();

            if (this.config.logInitialization) {
                console.log('🔧 Обработчики событий параметров настроены');
            }

            return result;
        } catch (error) {
            console.error('Ошибка при настройке обработчиков параметров:', error);
            return false;
        }
    },

    /**
     * Запуск диагностики системы
     */
    diagnose: function() {
        this.ensureSystemReady();

        if (TerminalSystem.ParameterDiagnostics) {
            return TerminalSystem.ParameterDiagnostics.diagnose();
        } else {
            console.warn('Модуль диагностики недоступен');
            return null;
        }
    },

    /**
     * Быстрая проверка здоровья системы
     */
    quickHealthCheck: function() {
        this.ensureSystemReady();

        if (TerminalSystem.ParameterDiagnostics) {
            return TerminalSystem.ParameterDiagnostics.quickHealthCheck();
        } else {
            console.warn('Модуль диагностики недоступен');
            return { status: 'unknown', message: 'Диагностика недоступна' };
        }
    },

    /**
     * Валидация всей системы
     */
    validate: function() {
        this.ensureSystemReady();

        if (TerminalSystem.ParameterDiagnostics) {
            return TerminalSystem.ParameterDiagnostics.validate();
        } else {
            // Базовая валидация без диагностического модуля
            const issues = [];

            this.CONFIG.REQUIRED_MODULES.forEach(moduleName => {
                const module = TerminalSystem[moduleName];
                if (!module) {
                    issues.push(`Модуль ${moduleName} не найден`);
                } else if (!module.state?.isInitialized) {
                    issues.push(`Модуль ${moduleName} не инициализирован`);
                }
            });

            return { totalIssues: issues.length, issues };
        }
    },

    // =================================================================
    // УТИЛИТЫ И ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
    // =================================================================

    /**
     * Проверка готовности системы (с выбросом ошибки если не готова)
     */
    ensureSystemReady: function() {
        if (!this.state.isInitialized) {
            throw new Error('Система параметров не инициализирована. Вызовите Parameter.init() сначала.');
        }

        if (!this.isReady()) {
            throw new Error('Ядро системы параметров не готово к работе.');
        }
    },

    /**
    * Увеличить внутренний счётчик обрабатываемых групп параметров
    */
    incrementProcessing: function() {
       this.state.processingCount = (this.state.processingCount || 0) + 1;
    },

    /**
    * Уменьшить внутренний счётчик обрабатываемых групп параметров
    */
    decrementProcessing: function() {
       if (this.state.processingCount > 0) {
           this.state.processingCount--;
       }
    },

    /**
    * Возвращает «контекст» параметра для генерации ID и data-атрибутов
    * @param {jQuery} container — контейнер, куда рендерится параметр
    * @param {number|string} paramId — ID параметра
    * @returns {string}
    */
    getParameterContext: function(container, paramId) {
        // Можно читать контекст из data-атрибута, если он там задан,
        // иначе возвращаем пустую строку
        const ctx = container.data('context');
        return ctx != null ? String(ctx) : '';
    },

    /**
    * Проверяет, что у параметра есть только пользовательские опции
    * (все values имеют флаг is_custom_value = true)
    * @param {Object} param — объект параметра с полем values=[]
    * @returns {boolean}
    */
    hasOnlyCustomValue: function(param) {
        return Array.isArray(param.values)
            && param.values.length > 0
            && param.values.every(v => v.is_custom_value === true);
    },

    /**
     * Получение данных терминала из модального окна
     */
    getTerminalData: function() {
        return TerminalSystem.Modal?.terminalData || { parameters: {}, compositeParameters: {} };
    },

    /**
     * Получение данных конкретного параметра
     */
    getParameterData: function(paramId) {
        const terminalData = this.getTerminalData();
        return terminalData.parameters[paramId] || null;
    },

    /**
     * Получение текста для отображения опции параметра
     * @param {string} value - Значение опции
     * @param {boolean} isCustomOption - Является ли опция пользовательской
     * @returns {string} - Текст для отображения
     */
    getCustomOptionText: function(value, isCustomOption) {
        if (isCustomOption) {
            return value || 'Ввести своё значение';
        }
        return value || 'Без значения';
    },

    /**
     * Создание безопасного ID для DOM элементов
     */
    createSafeId: function(baseString, fallbackPrefix = 'element') {
        if (!baseString) {
            return `${fallbackPrefix}_${Date.now()}`;
        }

        const safe = String(baseString).replace(this.CONFIG.SAFE_ID_PATTERN, '_');
        return safe || `${fallbackPrefix}_${Date.now()}`;
    },

    /**
     * Создание уникального ID для радиокнопки
     */
    createRadioId: function(groupName, paramId, value, context = '') {
        const safeValue = this.createSafeId(value, 'value');
        const contextPart = context ? `-${context}` : '';

        // Используем детерминированный подход
        const hash = this.createDeterministicHash(groupName, paramId, value, context);
        return `${groupName}-${paramId}${contextPart}-${safeValue}-${hash}`;
    },

    /**
     * Создание детерминированного хэша для уникальности ID
     */
    createDeterministicHash: function(groupName, paramId, value, context) {
        const input = `${groupName}-${paramId}-${value}-${context}`;
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
            const char = input.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Преобразуем в 32-битное число
        }
        return Math.abs(hash).toString(36).substring(0, 6);
    },

    /**
     * Проверка, выбрано ли значение параметра
     */
    isParameterValueSelected: function(paramId, value, isCustomOption = false) {
        const paramData = this.getParameterData(paramId);
        if (!paramData) return false;

        if (isCustomOption && paramData.isCustom) {
            return true;
        }

        if (!isCustomOption && !paramData.isCustom && paramData.value === value) {
            return true;
        }

        return false;
    },

    /**
     * Определение типа контента для параметра
     */
    determineContentType: function(param, level) {
        const hasChildren = param.children && param.children.length > 0;
        const hasValues = param.values && param.values.length > 0;
        const isComposite = param.parameter_type === 'composite';

        // Корневой параметр с подпараметрами - вкладки
        if (level === 0 && hasChildren) {
            return 'tabs';
        }

        // Составной параметр на уровне 0 без подпараметров
        if (level === 0 && isComposite && !hasChildren) {
            return 'composite';
        }

        // Корневой параметр только со значениями
        if (level === 0 && hasValues && !hasChildren) {
            return 'values';
        }

        // Не-корневые параметры со значениями
        if (hasValues) {
            return 'values';
        }

        // Параметры с дочерними элементами
        if (hasChildren) {
            return 'children';
        }

        // Составные параметры
        if (isComposite) {
            return 'composite';
        }

        return 'unknown';
    },

    /**
     * Создание элемента ошибки
     */
    createErrorElement: function(param, message) {
        const errorId = param?.id || 'unknown';
        const errorText = `${message} (ID: ${errorId})`;

        return $('<div>')
            .addClass('alert alert-danger parameter-error')
            .attr('data-param-id', errorId)
            .html(`
                <i class="fas fa-exclamation-triangle me-2"></i>
                ${errorText}
            `);
    },

    /**
     * Проверка на безопасность рекурсии:
     * - нет циклов (параметр не встречался ранее)
     * - глубина не превышает MAX_RECURSION_DEPTH
     */
    validateRecursionSafety: function(param, level, visited) {
        // если уже посещали этот параметр — это цикл
        if (visited.has(param.id)) {
            console.warn(`Циклическая ссылка параметра ${param.id}`);
            return false;
        }
        // если глубина слишком большая — выходим
        if (level > this.CONFIG.MAX_RECURSION_DEPTH) {
            console.warn(`Превышена максимальная глубина рекурсии (${level} > ${this.CONFIG.MAX_RECURSION_DEPTH})`);
            return false;
        }
        return true;
    },

    // =================================================================
    // УПРАВЛЕНИЕ СОСТОЯНИЕМ И СТАТИСТИКА
    // =================================================================

    /**
     * Получение информации о состоянии системы
     */
    getSystemInfo: function() {
        const info = {
            isInitialized: this.state.isInitialized,
            isReady: this.isReady(),
            config: { ...this.config },
            initializationTime: this.state.initializationEndTime ?
                (this.state.initializationEndTime - this.state.initializationStartTime) : null,
            lastError: this.state.lastError ? this.state.lastError.message : null,
            loadedModules: [...this.state.loadedModules],
            initializationOrder: [...this.state.initializationOrder],
            processingCount: this.state.processingCount
        };

        return info;
    },

    /**
     * Получение статистики всех модулей
     */
    getAllStats: function() {
        const stats = {
            system: this.getSystemInfo(),
            modules: {}
        };

        if (!this.state.isInitialized) {
            return stats;
        }

        // Собираем статистику от всех модулей
        const modules = [
            'ParameterUI',
            'ParameterRenderer',
            'CompositeParameters',
            'ParameterDataModel',
            'ParameterEventHandlers',
            'ParameterDiagnostics'
        ];

        modules.forEach(moduleName => {
            const module = TerminalSystem[moduleName];
            if (module && typeof module.getStats === 'function') {
                try {
                    stats.modules[moduleName] = module.getStats();
                } catch (error) {
                    stats.modules[moduleName] = { error: error.message };
                }
            } else {
                stats.modules[moduleName] = { available: false };
            }
        });

        return stats;
    },

    /**
     * Обновление конфигурации системы
     */
    updateConfig: function(newConfig) {
        const oldConfig = { ...this.config };
        Object.assign(this.config, newConfig);

        // Уведомляем модули об изменении конфигурации если необходимо
        if (newConfig.enableDiagnostics !== oldConfig.enableDiagnostics && TerminalSystem.ParameterDiagnostics) {
            TerminalSystem.ParameterDiagnostics.updateConfig({
                monitoringEnabled: newConfig.enableDiagnostics
            });
        }
    },

    /**
     * Сброс всей системы параметров
     */
    reset: function() {
        try {
            // Сбрасываем все загруженные модули в обратном порядке
            this.state.initializationOrder.reverse().forEach(moduleName => {
                if (TerminalSystem[moduleName] && TerminalSystem[moduleName].reset) {
                    try {
                        TerminalSystem[moduleName].reset();
                    } catch (error) {
                        console.error(`Ошибка при сбросе модуля ${moduleName}:`, error);
                    }
                }
            });

            // Сбрасываем состояние ядра
            this.state = {
                isInitialized: false,
                processingCount: 0,
                loadedModules: [],
                initializationOrder: [],
                initializationStartTime: null,
                initializationEndTime: null,
                lastError: null
            };

            return true;

        } catch (error) {
            console.error('❌ Ошибка при сбросе системы параметров:', error);
            return false;
        }
    },

    // =================================================================
    // ОБРАТНАЯ СОВМЕСТИМОСТЬ
    // =================================================================

    /**
     * Рендеринг параметров (для обратной совместимости)
     */
    renderParameters: function(parameters) {
        console.warn('renderParameters() устарела. Параметры рендерятся автоматически через ParameterRenderer.');

        if (!this.isReady()) {
            console.error('Система параметров не готова');
            return false;
        }

        // Для совместимости попытаемся обработать через новую систему
        try {
            const container = $('#parameters-container');
            container.empty();

            parameters.forEach(param => {
                const groupElement = this.createParameterGroup(param);
                container.append(groupElement);
            });

            return true;
        } catch (error) {
            console.error('Ошибка при рендеринге параметров:', error);
            return false;
        }
    }
};

// =================================================================
// АВТОМАТИЧЕСКАЯ ИНИЦИАЛИЗАЦИЯ
// =================================================================

/**
 * Автоматическая инициализация при готовности DOM
 * (если система не была инициализирована вручную)
 */
// $(document).ready(function() {
//     // Даем время другим системам для загрузки
//     setTimeout(() => {
//         if (!TerminalSystem.Parameter.state.isInitialized) {
//             console.log('🔄 Автоматическая инициализация системы параметров...');
//             TerminalSystem.Parameter.init();
//         }
//     }, 100);
// });

// =================================================================
// ГЛОБАЛЬНЫЕ ОБРАБОТЧИКИ ДЛЯ ОТЛАДКИ
// =================================================================

/**
 * Добавляем глобальные функции для отладки в консоли
 */
// if (typeof window !== 'undefined' && window.console) {
//     // Функции для быстрого доступа из консоли браузера
//     window.debugParameters = {
//         diagnose: () => TerminalSystem.Parameter.diagnose(),
//         healthCheck: () => TerminalSystem.Parameter.quickHealthCheck(),
//         validate: () => TerminalSystem.Parameter.validate(),
//         getStats: () => TerminalSystem.Parameter.getAllStats(),
//         reset: () => TerminalSystem.Parameter.reset(),
//         getSystemInfo: () => TerminalSystem.Parameter.getSystemInfo()
//     };
// }
//
// console.log('📦 Parameter модуль загружен (с интегрированным API)');
