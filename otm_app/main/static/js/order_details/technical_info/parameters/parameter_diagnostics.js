/**
 * ParameterDiagnostics.js - Диагностика и отладка системы параметров
 * Отвечает за мониторинг, валидацию и диагностику всей системы параметров
 */

TerminalSystem.ParameterDiagnostics = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модуля диагностики
     */
    state: {
        isInitialized: false,
        diagnosticHistory: [],       // История диагностик
        performanceMetrics: {        // Метрики производительности
            initTime: null,
            renderTime: null,
            updateTime: null,
            memoryUsage: {}
        },
        healthChecks: {              // Проверки здоровья системы
            lastCheck: null,
            status: 'unknown',
            issues: []
        },
        monitoringInterval: null     // Интервал мониторинга
    },

    /**
     * Конфигурация диагностики
     */
    config: {
        monitoringEnabled: true,        // Включен ли мониторинг
        monitoringInterval: 30000,      // Интервал мониторинга (30 сек)
        maxHistorySize: 50,             // Максимальный размер истории
        performanceTracking: true,      // Отслеживание производительности
        autoHealthCheck: true,          // Автоматические проверки здоровья
        logLevel: 'info'               // Уровень логирования
    },

    /**
     * Инициализация модуля диагностики
     */
    init: function() {
        if (this.state.isInitialized) {
            console.warn('ParameterDiagnostics уже инициализирован');
            return false;
        }

        try {
            // Проверяем наличие зависимостей
            this.validateDependencies();

            // Записываем время инициализации
            this.state.performanceMetrics.initTime = Date.now();

            // Запускаем мониторинг если включен
            if (this.config.monitoringEnabled) {
                this.startMonitoring();
            }

            this.state.isInitialized = true;
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации ParameterDiagnostics:', error);
            return false;
        }
    },

    /**
     * Проверка зависимостей
     */
    validateDependencies: function() {
        const requiredModules = [
            'Parameter',
            'ParameterUI',
            'ParameterRenderer',
            'CompositeParameters',
            'ParameterDataModel',
            'ParameterEventHandlers'
        ];

        const missingModules = [];
        requiredModules.forEach(moduleName => {
            if (!TerminalSystem[moduleName]) {
                missingModules.push(moduleName);
            }
        });

        if (missingModules.length > 0) {
            throw new Error(`Отсутствуют модули: ${missingModules.join(', ')}`);
        }
    },

    // =================================================================
    // ОСНОВНЫЕ ДИАГНОСТИЧЕСКИЕ ФУНКЦИИ
    // =================================================================

    /**
     * Полная диагностика системы параметров
     */
    diagnose: function() {
        const startTime = performance.now();

        console.log('🔍 Запуск полной диагностики системы параметров...');

        const diagnosticReport = {
            timestamp: Date.now(),
            systemInfo: this.getSystemInfo(),
            moduleStatus: this.checkAllModules(),
            dataIntegrity: this.checkDataIntegrity(),
            uiConsistency: this.checkUIConsistency(),
            performance: this.analyzePerformance(),
            memoryUsage: this.checkMemoryUsage(),
            eventHandlers: this.checkEventHandlers(),
            issues: [],
            recommendations: []
        };

        // Собираем все проблемы
        diagnosticReport.issues = this.collectAllIssues(diagnosticReport);

        // Генерируем рекомендации
        diagnosticReport.recommendations = this.generateRecommendations(diagnosticReport);

        // Определяем общий статус системы
        diagnosticReport.overallStatus = this.determineOverallStatus(diagnosticReport);

        // Записываем время выполнения диагностики
        diagnosticReport.executionTime = performance.now() - startTime;

        // Сохраняем в историю
        this.addToHistory(diagnosticReport);

        // Выводим отчет
        this.logDiagnosticReport(diagnosticReport);

        return diagnosticReport;
    },

    /**
     * Быстрая проверка здоровья системы
     */
    quickHealthCheck: function() {
        const healthStatus = {
            timestamp: Date.now(),
            status: 'healthy',
            criticalIssues: [],
            warnings: []
        };

        try {
            // Проверяем основные модули
            const coreModules = ['Parameter', 'ParameterDataModel', 'ParameterEventHandlers'];
            coreModules.forEach(moduleName => {
                const module = TerminalSystem[moduleName];
                if (!module || !module.state?.isInitialized) {
                    healthStatus.criticalIssues.push(`Модуль ${moduleName} не инициализирован`);
                }
            });

            // Проверяем данные терминала
            if (!TerminalSystem.Modal?.terminalData) {
                healthStatus.warnings.push('Данные терминала недоступны');
            }

            // Проверяем DOM элементы
            if ($('#parameters-container').length === 0) {
                healthStatus.criticalIssues.push('Контейнер параметров не найден');
            }

            // Определяем статус
            if (healthStatus.criticalIssues.length > 0) {
                healthStatus.status = 'critical';
            } else if (healthStatus.warnings.length > 0) {
                healthStatus.status = 'warning';
            }

            this.state.healthChecks = healthStatus;
            return healthStatus;

        } catch (error) {
            healthStatus.status = 'error';
            healthStatus.criticalIssues.push(`Ошибка при проверке здоровья: ${error.message}`);
            return healthStatus;
        }
    },

    /**
     * Валидация всей системы
     */
    validate: function() {
        const validationReport = {
            timestamp: Date.now(),
            modules: {},
            globalIssues: [],
            totalIssues: 0
        };

        try {
            // Валидируем каждый модуль
            const modules = [
                'Parameter',
                'ParameterUI',
                'ParameterRenderer',
                'CompositeParameters',
                'ParameterDataModel',
                'ParameterEventHandlers'
            ];

            modules.forEach(moduleName => {
                const module = TerminalSystem[moduleName];
                if (module && typeof module.validate === 'function') {
                    try {
                        validationReport.modules[moduleName] = module.validate();
                    } catch (error) {
                        validationReport.modules[moduleName] = [`Ошибка валидации: ${error.message}`];
                    }
                } else {
                    validationReport.modules[moduleName] = ['Модуль недоступен или не имеет метода validate()'];
                }
            });

            // Подсчитываем общее количество проблем
            validationReport.totalIssues = Object.values(validationReport.modules)
                .reduce((sum, issues) => sum + issues.length, 0);

            console.log(`🔍 Валидация завершена. Найдено проблем: ${validationReport.totalIssues}`);
            return validationReport;

        } catch (error) {
            console.error('Ошибка при валидации системы:', error);
            validationReport.globalIssues.push(`Критическая ошибка валидации: ${error.message}`);
            return validationReport;
        }
    },

    // =================================================================
    // ПРОВЕРКИ КОМПОНЕНТОВ СИСТЕМЫ
    // =================================================================

    /**
     * Получение информации о системе
     */
    getSystemInfo: function() {
        try {
            return {
                timestamp: Date.now(),
                userAgent: navigator.userAgent,
                url: window.location.href,
                jQuery: typeof $ !== 'undefined' ? $.fn.jquery : 'не найден',
                bootstrap: typeof bootstrap !== 'undefined' ? 'найден' : 'не найден',
                terminalData: !!TerminalSystem.Modal?.terminalData,
                parametersContainer: $('#parameters-container').length > 0,
                modalOpen: $('#editTerminalModal').hasClass('show')
            };
        } catch (error) {
            return { error: error.message };
        }
    },

    /**
     * Проверка всех модулей
     */
    checkAllModules: function() {
        const moduleStatus = {};
        const modules = [
            'Parameter',
            'ParameterUI',
            'ParameterRenderer',
            'CompositeParameters',
            'ParameterDataModel',
            'ParameterEventHandlers'
        ];

        modules.forEach(moduleName => {
            const module = TerminalSystem[moduleName];
            moduleStatus[moduleName] = {
                exists: !!module,
                initialized: !!(module?.state?.isInitialized),
                hasValidateMethod: !!(module?.validate),
                hasResetMethod: !!(module?.reset),
                stats: module?.getStats ? module.getStats() : null
            };
        });

        return moduleStatus;
    },

    /**
     * Проверка целостности данных
     */
    checkDataIntegrity: function() {
        const dataReport = {
            terminalDataExists: false,
            parametersStructure: 'unknown',
            compositeParametersStructure: 'unknown',
            dataConsistency: [],
            orphanedElements: []
        };

        try {
            const terminalData = TerminalSystem.Modal?.terminalData;

            if (terminalData) {
                dataReport.terminalDataExists = true;
                dataReport.parametersStructure = typeof terminalData.parameters === 'object' ? 'valid' : 'invalid';
                dataReport.compositeParametersStructure = typeof terminalData.compositeParameters === 'object' ? 'valid' : 'invalid';

                // Проверяем консистентность данных
                if (terminalData.parameters) {
                    Object.entries(terminalData.parameters).forEach(([paramId, paramData]) => {
                        if (!paramData || typeof paramData.value === 'undefined') {
                            dataReport.dataConsistency.push(`Параметр ${paramId} имеет некорректную структуру`);
                        }
                    });
                }

                // Ищем элементы DOM без соответствующих данных
                $('.parameter-radio').each((index, element) => {
                    const $element = $(element);
                    const paramId = $element.data('param-id');
                    if (paramId && !terminalData.parameters[paramId]) {
                        dataReport.orphanedElements.push(`Радиокнопка для параметра ${paramId} без данных`);
                    }
                });
            }

        } catch (error) {
            dataReport.error = error.message;
        }

        return dataReport;
    },

    /**
     * Проверка консистентности UI
     */
    checkUIConsistency: function() {
        const uiReport = {
            parameterGroups: 0,
            radioButtons: 0,
            inputFields: 0,
            compositeGroups: 0,
            inconsistencies: [],
            missingElements: []
        };

        try {
            // Подсчитываем элементы UI
            uiReport.parameterGroups = $('.parameter-group').length;
            uiReport.radioButtons = $('.parameter-radio').length;
            uiReport.inputFields = $('.custom-value-input').length;
            uiReport.compositeGroups = $('.composite-parameter-group').length;

            // Проверяем соответствие радиокнопок их лейблам
            $('.parameter-radio').each((index, element) => {
                const $radio = $(element);
                const radioId = $radio.attr('id');
                const $label = $radio.closest('label');

                if (radioId && $label.attr('for') !== radioId) {
                    uiReport.inconsistencies.push(`Радиокнопка ${radioId} не связана с лейблом`);
                }
            });

            // Проверяем наличие обязательных контейнеров
            const requiredElements = ['#parameters-container', '#editTerminalModal'];
            requiredElements.forEach(selector => {
                if ($(selector).length === 0) {
                    uiReport.missingElements.push(`Отсутствует элемент: ${selector}`);
                }
            });

        } catch (error) {
            uiReport.error = error.message;
        }

        return uiReport;
    },

    /**
     * Анализ производительности
     */
    analyzePerformance: function() {
        const performanceReport = {
            ...this.state.performanceMetrics,
            currentTime: Date.now(),
            renderingTime: null,
            memorySnapshot: this.getMemorySnapshot()
        };

        try {
            // Измеряем время рендеринга
            const renderStart = performance.now();
            const parameterGroups = $('.parameter-group').length;
            const renderEnd = performance.now();
            performanceReport.renderingTime = renderEnd - renderStart;

            // Анализ времени инициализации
            if (performanceReport.initTime) {
                performanceReport.timeSinceInit = Date.now() - performanceReport.initTime;
            }

            // Подсчет элементов для анализа нагрузки
            performanceReport.elementCount = {
                total: $('*').length,
                parameters: $('.parameter-group').length,
                radioButtons: $('.parameter-radio').length,
                inputFields: $('input').length
            };

        } catch (error) {
            performanceReport.error = error.message;
        }

        return performanceReport;
    },

    /**
     * Проверка использования памяти
     */
    checkMemoryUsage: function() {
        const memoryReport = {
            timestamp: Date.now(),
            available: false
        };

        try {
            if (performance.memory) {
                memoryReport.available = true;
                memoryReport.used = Math.round(performance.memory.usedJSHeapSize / 1024 / 1024);
                memoryReport.total = Math.round(performance.memory.totalJSHeapSize / 1024 / 1024);
                memoryReport.limit = Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024);
                memoryReport.usage = Math.round((memoryReport.used / memoryReport.total) * 100);
            } else {
                memoryReport.message = 'Информация о памяти недоступна в этом браузере';
            }
        } catch (error) {
            memoryReport.error = error.message;
        }

        return memoryReport;
    },

    /**
     * Проверка обработчиков событий
     */
    checkEventHandlers: function() {
        const handlersReport = {
            moduleStatus: 'unknown',
            activeHandlers: [],
            eventStats: null,
            issues: []
        };

        try {
            const eventModule = TerminalSystem.ParameterEventHandlers;

            if (eventModule && eventModule.state) {
                handlersReport.moduleStatus = eventModule.state.isInitialized ? 'initialized' : 'not_initialized';
                handlersReport.activeHandlers = Array.from(eventModule.state.activeHandlers || []);
                handlersReport.eventStats = eventModule.getEventStats ? eventModule.getEventStats() : null;

                // Проверяем наличие обработчиков jQuery
                const jqueryEvents = $._data(document, 'events');
                if (jqueryEvents && jqueryEvents.parameterHandlers) {
                    handlersReport.jqueryHandlersCount = Object.keys(jqueryEvents.parameterHandlers).length;
                }
            } else {
                handlersReport.issues.push('Модуль ParameterEventHandlers недоступен');
            }

        } catch (error) {
            handlersReport.error = error.message;
        }

        return handlersReport;
    },

    // =================================================================
    // АНАЛИЗ И РЕКОМЕНДАЦИИ
    // =================================================================

    /**
     * Сбор всех проблем из отчета
     */
    collectAllIssues: function(diagnosticReport) {
        const allIssues = [];

        // Проблемы модулей
        Object.entries(diagnosticReport.moduleStatus).forEach(([moduleName, status]) => {
            if (!status.exists) {
                allIssues.push(`Критическая: Модуль ${moduleName} не найден`);
            } else if (!status.initialized) {
                allIssues.push(`Критическая: Модуль ${moduleName} не инициализирован`);
            }
        });

        // Проблемы данных
        if (diagnosticReport.dataIntegrity.error) {
            allIssues.push(`Критическая: Ошибка целостности данных - ${diagnosticReport.dataIntegrity.error}`);
        }
        allIssues.push(...diagnosticReport.dataIntegrity.dataConsistency.map(issue => `Данные: ${issue}`));
        allIssues.push(...diagnosticReport.dataIntegrity.orphanedElements.map(issue => `UI: ${issue}`));

        // Проблемы UI
        if (diagnosticReport.uiConsistency.error) {
            allIssues.push(`Критическая: Ошибка UI - ${diagnosticReport.uiConsistency.error}`);
        }
        allIssues.push(...diagnosticReport.uiConsistency.inconsistencies.map(issue => `UI: ${issue}`));
        allIssues.push(...diagnosticReport.uiConsistency.missingElements.map(issue => `UI: ${issue}`));

        // Проблемы обработчиков событий
        allIssues.push(...diagnosticReport.eventHandlers.issues.map(issue => `События: ${issue}`));

        return allIssues;
    },

    /**
     * Генерация рекомендаций
     */
    generateRecommendations: function(diagnosticReport) {
        const recommendations = [];

        // Рекомендации по производительности
        if (diagnosticReport.performance.elementCount?.total > 5000) {
            recommendations.push('Рассмотрите оптимизацию DOM - слишком много элементов на странице');
        }

        if (diagnosticReport.memoryUsage.available && diagnosticReport.memoryUsage.usage > 80) {
            recommendations.push('Высокое использование памяти - рассмотрите очистку неиспользуемых объектов');
        }

        // Рекомендации по модулям
        Object.entries(diagnosticReport.moduleStatus).forEach(([moduleName, status]) => {
            if (!status.hasValidateMethod) {
                recommendations.push(`Добавьте метод validate() в модуль ${moduleName}`);
            }
            if (!status.hasResetMethod) {
                recommendations.push(`Добавьте метод reset() в модуль ${moduleName}`);
            }
        });

        // Рекомендации по UI
        if (diagnosticReport.uiConsistency.inconsistencies.length > 0) {
            recommendations.push('Исправьте несоответствия в UI элементах');
        }

        return recommendations;
    },

    /**
     * Определение общего статуса системы
     */
    determineOverallStatus: function(diagnosticReport) {
        const criticalIssues = diagnosticReport.issues.filter(issue => issue.includes('Критическая'));
        const warnings = diagnosticReport.issues.filter(issue => !issue.includes('Критическая'));

        if (criticalIssues.length > 0) {
            return 'critical';
        } else if (warnings.length > 5) {
            return 'warning';
        } else if (warnings.length > 0) {
            return 'minor_issues';
        } else {
            return 'healthy';
        }
    },

    // =================================================================
    // МОНИТОРИНГ И ИСТОРИЯ
    // =================================================================

    /**
     * Запуск автоматического мониторинга
     */
    startMonitoring: function() {
        if (this.state.monitoringInterval) {
            clearInterval(this.state.monitoringInterval);
        }

        this.state.monitoringInterval = setInterval(() => {
            if (this.config.autoHealthCheck) {
                this.quickHealthCheck();
            }
        }, this.config.monitoringInterval);

        // console.log('📊 Автоматический мониторинг запущен');
    },

    /**
     * Остановка мониторинга
     */
    stopMonitoring: function() {
        if (this.state.monitoringInterval) {
            clearInterval(this.state.monitoringInterval);
            this.state.monitoringInterval = null;
            console.log('📊 Автоматический мониторинг остановлен');
        }
    },

    /**
     * Добавление отчета в историю
     */
    addToHistory: function(report) {
        this.state.diagnosticHistory.push({
            ...report,
            id: Date.now()
        });

        // Ограничиваем размер истории
        if (this.state.diagnosticHistory.length > this.config.maxHistorySize) {
            this.state.diagnosticHistory.shift();
        }
    },

    /**
     * Получение истории диагностик
     */
    getHistory: function(limit = null) {
        const history = [...this.state.diagnosticHistory];
        return limit ? history.slice(-limit) : history;
    },

    /**
     * Очистка истории
     */
    clearHistory: function() {
        this.state.diagnosticHistory = [];
    },

    // =================================================================
    // ЛОГИРОВАНИЕ И ВЫВОД
    // =================================================================

    /**
     * Логирование диагностического отчета
     */
    logDiagnosticReport: function(report) {
        const statusEmoji = {
            'healthy': '✅',
            'minor_issues': '⚠️',
            'warning': '🔶',
            'critical': '🔴'
        };

        console.group(`${statusEmoji[report.overallStatus] || '❓'} Диагностический отчет системы параметров`);

        console.log('📊 Общая информация:', {
            статус: report.overallStatus,
            времяВыполнения: `${report.executionTime.toFixed(2)}мс`,
            общиеПроблемы: report.issues.length,
            рекомендации: report.recommendations.length
        });

        if (report.issues.length > 0) {
            console.group('🔍 Обнаруженные проблемы:');
            report.issues.forEach(issue => console.warn(`• ${issue}`));
            console.groupEnd();
        }

        if (report.recommendations.length > 0) {
            console.group('💡 Рекомендации:');
            report.recommendations.forEach(rec => console.info(`• ${rec}`));
            console.groupEnd();
        }

        if (this.config.logLevel === 'debug') {
            console.log('🔧 Детальный отчет:', report);
        }

        console.groupEnd();
    },

    /**
     * Получение снимка памяти
     */
    getMemorySnapshot: function() {
        const snapshot = {
            timestamp: Date.now(),
            domElements: document.querySelectorAll('*').length,
            jqueryObjects: $('.parameter-group, .parameter-radio, .custom-value-input').length
        };

        if (performance.memory) {
            snapshot.heapUsed = performance.memory.usedJSHeapSize;
            snapshot.heapTotal = performance.memory.totalJSHeapSize;
        }

        return snapshot;
    },

    // =================================================================
    // УТИЛИТЫ И УПРАВЛЕНИЕ
    // =================================================================

    /**
     * Получение статистики модуля
     */
    getStats: function() {
        return {
            isInitialized: this.state.isInitialized,
            monitoringEnabled: this.config.monitoringEnabled,
            historySize: this.state.diagnosticHistory.length,
            lastHealthCheck: this.state.healthChecks.lastCheck,
            healthStatus: this.state.healthChecks.status,
            performanceMetrics: { ...this.state.performanceMetrics },
            config: { ...this.config }
        };
    },

    /**
     * Обновление конфигурации
     */
    updateConfig: function(newConfig) {
        const oldConfig = { ...this.config };
        Object.assign(this.config, newConfig);

        // Перезапускаем мониторинг если изменились настройки
        if (oldConfig.monitoringEnabled !== this.config.monitoringEnabled ||
            oldConfig.monitoringInterval !== this.config.monitoringInterval) {

            if (this.config.monitoringEnabled) {
                this.startMonitoring();
            } else {
                this.stopMonitoring();
            }
        }

        console.log('⚙️ Конфигурация диагностики обновлена');
    },

    /**
     * Сброс модуля
     */
    reset: function() {
        console.log('🔄 Сброс ParameterDiagnostics модуля...');

        try {
            // Останавливаем мониторинг
            this.stopMonitoring();

            // Очищаем историю
            this.clearHistory();

            // Сбрасываем состояние
            this.state = {
                isInitialized: false,
                diagnosticHistory: [],
                performanceMetrics: {
                    initTime: null,
                    renderTime: null,
                    updateTime: null,
                    memoryUsage: {}
                },
                healthChecks: {
                    lastCheck: null,
                    status: 'unknown',
                    issues: []
                },
                monitoringInterval: null
            };

            console.log('✅ ParameterDiagnostics модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе ParameterDiagnostics:', error);
        }
    },

    /**
     * Валидация состояния модуля
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('ParameterDiagnostics модуль не инициализирован');
        }

        try {
            this.validateDependencies();
        } catch (error) {
            issues.push(`Проблема с зависимостями: ${error.message}`);
        }

        // Проверяем размер истории
        if (this.state.diagnosticHistory.length > this.config.maxHistorySize) {
            issues.push('История диагностик превышает максимальный размер');
        }

        // Проверяем мониторинг
        if (this.config.monitoringEnabled && !this.state.monitoringInterval) {
            issues.push('Мониторинг должен быть активен, но интервал не установлен');
        }

        return issues;
    }
};

