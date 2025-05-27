/**
 * ParameterDataModel.js - Модель данных параметров
 * Отвечает за управление данными параметров, их обновление и синхронизацию с UI
 */

TerminalSystem.ParameterDataModel = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модели данных
     */
    state: {
        isInitialized: false,
        updateQueue: [],        // Очередь обновлений
        isProcessingQueue: false,
        changeHistory: [],      // История изменений
        maxHistorySize: 100
    },

    /**
     * Инициализация модели данных
     */
    init: function() {
        if (this.state.isInitialized) {
            return false;
        }

        try {
            // Проверяем наличие зависимостей
            this.validateDependencies();

            // Запускаем процессор очереди обновлений
            this.startQueueProcessor();

            this.state.isInitialized = true;
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации ParameterDataModel:', error);
            return false;
        }
    },

    /**
     * Проверка зависимостей
     */
    validateDependencies: function() {
        if (!TerminalSystem.Parameter) {
            throw new Error('Parameter не найден');
        }
        if (!TerminalSystem.Modal) {
            throw new Error('Modal не найден');
        }
    },

    /**
     * Получение ссылок на зависимости (для удобства)
     */
    get core() {
        return TerminalSystem.Parameter;
    },

    get modal() {
        return TerminalSystem.Modal;
    },

    // =================================================================
    // ОСНОВНЫЕ МЕТОДЫ УПРАВЛЕНИЯ ДАННЫМИ
    // =================================================================

    /**
     * Обновление значения параметра
     * @param {number|string} paramId - ID параметра
     * @param {string} selectedValue - Выбранное значение (для обычных параметров)
     * @param {boolean} isCustom - Является ли значение пользовательским
     * @param {string} customValue - Пользовательское значение
     * @param {number} valueId - ID значения параметра
     * @param {boolean} markAsModified - Пометить как измененное
     */
    updateParameterValue: function(paramId, selectedValue, isCustom = false, customValue = '', valueId = null, markAsModified = true) {
        try {
            // Валидация входных данных
            if (!this.validateUpdateParameters(paramId, selectedValue, isCustom, customValue)) {
                return false;
            }

            // Получаем данные терминала
            const terminalData = this.modal.terminalData;
            if (!terminalData) {
                console.error('Данные терминала недоступны');
                return false;
            }

            // Инициализируем структуру параметров если необходимо
            this.initializeParametersStructure(terminalData);

            // При обновлении параметра очищаем все другие значения этого же корневого параметра
            this.clearOtherParameterValuesInGroup(paramId);

            // Обновляем значение параметра
            const updateResult = this.performParameterUpdate(
                terminalData,
                paramId,
                selectedValue,
                isCustom,
                customValue,
                valueId,
                markAsModified
            );

            if (updateResult.success) {
                // Добавляем в историю изменений
                this.addToChangeHistory(paramId, updateResult.oldValue, updateResult.newValue);

                // Помечаем как измененное если требуется
                if (markAsModified) {
                    TerminalSystem.data.hasUnsavedChanges = true;
                }

                // Запускаем обновление UI
                this.queueUIUpdate(paramId, updateResult.newValue);

                return true;
            }

            return false;

        } catch (error) {
            console.error('Ошибка при обновлении параметра:', error, {
                paramId, selectedValue, isCustom, customValue, valueId
            });
            return false;
        }
    },

    /**
     * Очистка других значений параметров в той же группе (корневом параметре)
     */
    clearOtherParameterValuesInGroup: function(currentParamId) {
        try {
            const terminalData = this.modal.terminalData;
            if (!terminalData || !terminalData.parameters) return;

            // Находим корневой параметр для текущего параметра
            const rootParamId = this.findRootParameterIdForParam(currentParamId);
            if (!rootParamId) return;

            // Получаем все параметры, принадлежащие к этой группе (корневому параметру)
            const parametersInGroup = this.getAllParametersInGroup(rootParamId);

            // Очищаем все параметры этой группы, кроме текущего
            Object.keys(terminalData.parameters).forEach(paramIdStr => {
                const paramId = parseInt(paramIdStr, 10);
                if (paramId === currentParamId) return; // Пропускаем текущий параметр

                if (parametersInGroup.includes(paramId)) {
                    // Очищаем значение этого параметра
                    delete terminalData.parameters[paramIdStr];
                }
            });

        } catch (error) {
            console.error('Ошибка при очистке других значений параметров в группе:', error);
        }
    },

    /**
     * Поиск корневого параметра для заданного параметра
     */
    findRootParameterIdForParam: function(paramId) {
        try {
            // Сначала пытаемся найти прямой элемент с data-param-id
            let $paramElement = $(`.parameter-group[data-param-id="${paramId}"]`).first();

            // Если не нашли, ищем радиокнопку с этим параметром
            if (!$paramElement.length) {
                const $radioButton = $(`.parameter-radio[data-param-id="${paramId}"]`).first();
                if ($radioButton.length) {
                    // Получаем root-param-id из радиокнопки
                    const rootParamId = $radioButton.data('root-param-id');
                    if (rootParamId) {
                        return rootParamId;
                    }

                    // Если нет root-param-id, ищем ближайший parameter-group
                    $paramElement = $radioButton.closest('.parameter-group');
                }
            }

            if ($paramElement.length) {
                // Получаем root-param-id из атрибута
                const rootParamId = $paramElement.data('root-param-id');
                return rootParamId || paramId; // Если root-param-id не найден, сам параметр является корневым
            }

            console.warn(`Не найден DOM элемент для параметра ${paramId}`);
            return null;

        } catch (error) {
            console.error('Ошибка при поиске корневого параметра:', error);
            return null;
        }
    },

    /**
     * Получение всех параметров в группе (включая подпараметры)
     */
    getAllParametersInGroup: function(rootParamId) {
        try {
            const parametersInGroup = [];

            // 1. Находим все элементы параметров с данным root-param-id
            $(`.parameter-group[data-root-param-id="${rootParamId}"]`).each(function() {
                const paramId = parseInt($(this).data('param-id'), 10);
                if (!isNaN(paramId)) {
                    parametersInGroup.push(paramId);
                }
            });

            // 2. Находим все радиокнопки с данным root-param-id (для подпараметров во вкладках)
            $(`.parameter-radio[data-root-param-id="${rootParamId}"]`).each(function() {
                const paramId = parseInt($(this).data('param-id'), 10);
                if (!isNaN(paramId)) {
                    parametersInGroup.push(paramId);
                }
            });

            // 3. Добавляем сам корневой параметр
            parametersInGroup.push(rootParamId);

            const uniqueParams = [...new Set(parametersInGroup)]; // Убираем дубликаты

            return uniqueParams;

        } catch (error) {
            console.error('Ошибка при получении параметров группы:', error);
            return [];
        }
    },

    /**
     * Валидация параметров обновления
     */
    validateUpdateParameters: function(paramId, selectedValue, isCustom, customValue) {
        if (!paramId) {
            console.error('paramId обязателен для обновления параметра');
            return false;
        }

        // Для пользовательских параметров проверяем наличие значения
        if (isCustom && (!customValue || customValue.trim() === '')) {
            console.warn('Пустое пользовательское значение для параметра:', paramId);
            // Не возвращаем false, так как пустое значение может быть валидным
        }

        return true;
    },

    /**
     * Инициализация структуры параметров
     */
    initializeParametersStructure: function(terminalData) {
        if (!terminalData.parameters) {
            terminalData.parameters = {};
        }
        if (!terminalData.compositeParameters) {
            terminalData.compositeParameters = {};
        }
    },

    /**
     * Выполнение обновления параметра
     */
    performParameterUpdate: function(terminalData, paramId, selectedValue, isCustom, customValue, valueId, markAsModified) {
        const paramIdStr = String(paramId);
        const oldValue = terminalData.parameters[paramIdStr] ? { ...terminalData.parameters[paramIdStr] } : null;

        // Создаем или обновляем данные параметра
        if (!terminalData.parameters[paramIdStr]) {
            terminalData.parameters[paramIdStr] = {
                value: null,
                isCustom: false,
                valueId: null,
                originalValue: null,
                modified: false
            };
        }

        const paramData = terminalData.parameters[paramIdStr];

        // Определяем новое значение
        const finalValue = isCustom ? customValue : selectedValue;

        // Обновляем данные
        paramData.value = finalValue;
        paramData.isCustom = isCustom;
        paramData.valueId = valueId;
        paramData.modified = markAsModified || paramData.modified;

        // Устанавливаем оригинальное значение если это первое обновление
        if (paramData.originalValue === null) {
            paramData.originalValue = finalValue;
        }

        // Определяем tabId для группировки параметров
        paramData.tabId = this.determineParameterTabId(paramId);

        return {
            success: true,
            oldValue: oldValue,
            newValue: { ...paramData }
        };
    },

    /**
     * Определение ID вкладки для параметра
     */
    determineParameterTabId: function(paramId) {
        // Находим элемент параметра в DOM
        const paramElement = $(`[data-param-id="${paramId}"]`).first();
        if (!paramElement.length) {
            return null;
        }

        // Ищем активную вкладку
        const tabPane = paramElement.closest('.tab-pane');
        if (tabPane.length) {
            return tabPane.attr('id');
        }

        return null;
    },

    // =================================================================
    // РАБОТА С СОСТАВНЫМИ ПАРАМЕТРАМИ
    // =================================================================

    /**
     * Обновление составного параметра
     * @param {number|string} paramId - ID составного параметра
     * @param {string} groupId - ID группы
     * @param {Object} fieldValues - Значения полей
     * @param {boolean} isNew - Является ли группа новой
     */
    updateCompositeParameter: function(paramId, groupId, fieldValues, isNew = false) {
        try {
            const terminalData = this.modal.terminalData;
            if (!terminalData) {
                console.error('Данные терминала недоступны');
                return false;
            }

            this.initializeParametersStructure(terminalData);

            // Инициализируем структуру составных параметров
            if (!terminalData.compositeParameters[paramId]) {
                terminalData.compositeParameters[paramId] = {};
            }

            // Сохраняем старое значение для истории
            const oldValue = terminalData.compositeParameters[paramId][groupId] ?
                { ...terminalData.compositeParameters[paramId][groupId] } : null;

            // Обновляем данные группы
            terminalData.compositeParameters[paramId][groupId] = {
                field_values: { ...fieldValues },
                is_new: isNew,
                modified: true
            };

            // Добавляем в историю изменений
            this.addToChangeHistory(
                `composite_${paramId}_${groupId}`,
                oldValue,
                terminalData.compositeParameters[paramId][groupId]
            );

            // Помечаем как измененное
            TerminalSystem.data.hasUnsavedChanges = true;

            return true;

        } catch (error) {
            console.error('Ошибка при обновлении составного параметра:', error);
            return false;
        }
    },

    /**
     * Удаление группы составного параметра
     */
    deleteCompositeParameterGroup: function(paramId, groupId) {
        try {
            const terminalData = this.modal.terminalData;
            if (!terminalData?.compositeParameters?.[paramId]?.[groupId]) {
                console.warn(`Группа ${groupId} параметра ${paramId} не найдена`);
                return false;
            }

            const groupData = terminalData.compositeParameters[paramId][groupId];

            // Сохраняем старое значение для истории
            const oldValue = { ...groupData };

            // Помечаем как удаленную
            groupData.is_deleted = true;
            groupData.modified = true;

            // Добавляем в историю изменений
            this.addToChangeHistory(`composite_${paramId}_${groupId}`, oldValue, groupData);

            // Помечаем как измененное
            TerminalSystem.data.hasUnsavedChanges = true;

            return true;

        } catch (error) {
            console.error('Ошибка при удалении группы составного параметра:', error);
            return false;
        }
    },

    // =================================================================
    // ИСТОРИЯ ИЗМЕНЕНИЙ
    // =================================================================

    /**
     * Добавление записи в историю изменений
     */
    addToChangeHistory: function(paramId, oldValue, newValue) {
        try {
            const historyEntry = {
                paramId: paramId,
                oldValue: this.cloneValue(oldValue),
                newValue: this.cloneValue(newValue),
                timestamp: Date.now(),
                changeType: this.determineChangeType(oldValue, newValue)
            };

            this.state.changeHistory.push(historyEntry);

            // Ограничиваем размер истории
            if (this.state.changeHistory.length > this.state.maxHistorySize) {
                this.state.changeHistory.shift();
            }

        } catch (error) {
            console.error('Ошибка при добавлении записи в историю:', error);
        }
    },

    /**
     * Глубокое клонирование значения
     */
    cloneValue: function(value) {
        if (value === null || value === undefined) {
            return value;
        }

        try {
            return JSON.parse(JSON.stringify(value));
        } catch (error) {
            console.warn('Не удалось клонировать значение:', value);
            return value;
        }
    },

    /**
     * Определение типа изменения
     */
    determineChangeType: function(oldValue, newValue) {
        if (!oldValue && newValue) return 'create';
        if (oldValue && !newValue) return 'delete';
        if (oldValue && newValue) return 'update';
        return 'unknown';
    },

    /**
     * Получение истории изменений
     */
    getChangeHistory: function(paramId = null) {
        if (paramId) {
            return this.state.changeHistory.filter(entry => entry.paramId === paramId);
        }
        return [...this.state.changeHistory];
    },

    /**
     * Очистка истории изменений
     */
    clearChangeHistory: function() {
        this.state.changeHistory = [];
    },

    // =================================================================
    // ОЧЕРЕДЬ ОБНОВЛЕНИЙ UI
    // =================================================================

    /**
     * Добавление обновления в очередь
     */
    queueUIUpdate: function(paramId, newValue) {
        this.state.updateQueue.push({
            paramId: paramId,
            newValue: newValue,
            timestamp: Date.now()
        });
    },

    /**
     * Запуск процессора очереди обновлений
     */
    startQueueProcessor: function() {
        const self = this;

        setInterval(function() {
            if (!self.state.isProcessingQueue && self.state.updateQueue.length > 0) {
                self.processUpdateQueue();
            }
        }, 100); // Обрабатываем очередь каждые 100мс
    },

    /**
     * Обработка очереди обновлений UI
     */
    processUpdateQueue: function() {
        if (this.state.isProcessingQueue || this.state.updateQueue.length === 0) {
            return;
        }

        this.state.isProcessingQueue = true;

        try {
            // Группируем обновления по paramId для оптимизации
            const groupedUpdates = this.groupUpdatesByParamId();

            // Обрабатываем каждую группу
            Object.entries(groupedUpdates).forEach(([paramId, updates]) => {
                this.processParameterUpdates(paramId, updates);
            });

            // Очищаем очередь
            this.state.updateQueue = [];

        } catch (error) {
            console.error('Ошибка при обработке очереди обновлений:', error);
        } finally {
            this.state.isProcessingQueue = false;
        }
    },

    /**
     * Группировка обновлений по ID параметра
     */
    groupUpdatesByParamId: function() {
        const grouped = {};

        this.state.updateQueue.forEach(update => {
            if (!grouped[update.paramId]) {
                grouped[update.paramId] = [];
            }
            grouped[update.paramId].push(update);
        });

        return grouped;
    },

    /**
     * Обработка обновлений для конкретного параметра
     */
    processParameterUpdates: function(paramId, updates) {
        try {
            // Берем последнее обновление (самое актуальное)
            const latestUpdate = updates[updates.length - 1];

            // Обновляем UI элементы
            this.updateParameterUI(paramId, latestUpdate.newValue);

        } catch (error) {
            console.error(`Ошибка при обновлении UI для параметра ${paramId}:`, error);
        }
    },

    /**
     * Обновление UI элементов параметра
     */
    updateParameterUI: function(paramId, newValue) {
        try {
            // Обновляем радиокнопки
            this.updateRadioButtonsState(paramId, newValue);

            // Обновляем поля ввода
            this.updateInputFieldsState(paramId, newValue);

            // Обновляем стили групп радиокнопок если UI модуль доступен
            if (TerminalSystem.ParameterUI && TerminalSystem.ParameterUI.updateRadioGroupStyles) {
                const groupName = `param-root-${this.getParameterRootId(paramId)}`;
                TerminalSystem.ParameterUI.updateRadioGroupStyles(groupName);
            }

        } catch (error) {
            console.error(`Ошибка при обновлении UI параметра ${paramId}:`, error);
        }
    },

    /**
     * Обновление состояния радиокнопок
     */
    updateRadioButtonsState: function(paramId, newValue) {
        const radioButtons = $(`input[data-param-id="${paramId}"]`);

        radioButtons.each(function() {
            const $radio = $(this);
            const radioValue = $radio.val();
            const isCustomOption = $radio.data('is-custom-option') === true;

            // Определяем, должна ли быть выбрана эта радиокнопка
            const shouldBeChecked = (newValue.isCustom && isCustomOption) ||
                                  (!newValue.isCustom && radioValue === newValue.value);

            $radio.prop('checked', shouldBeChecked);

            // Обновляем стили лейбла
            const $label = $radio.closest('label');
            $label.toggleClass('active', shouldBeChecked);
        });
    },

    /**
     * Обновление состояния полей ввода
     */
    updateInputFieldsState: function(paramId, newValue) {
        const inputFields = $(`.custom-value-input[data-param-id="${paramId}"]`);

        inputFields.each(function() {
            const $input = $(this);

            // Обновляем значение если это пользовательский параметр
            if (newValue.isCustom) {
                $input.val(newValue.value || '');
                $input.closest('.custom-value-input').show();
            } else {
                $input.closest('.custom-value-input').hide();
            }
        });
    },

    /**
     * Получение корневого ID параметра для группировки
     */
    getParameterRootId: function(paramId) {
        const paramElement = $(`[data-param-id="${paramId}"]`).first();
        return paramElement.closest('.parameter-group').data('root-param-id') || paramId;
    },

    // =================================================================
    // ВАЛИДАЦИЯ И ПРОВЕРКИ ЦЕЛОСТНОСТИ
    // =================================================================

    /**
     * Проверка целостности данных параметров
     */
    validateDataIntegrity: function() {
        const issues = [];
        const terminalData = this.modal.terminalData;

        if (!terminalData) {
            issues.push('Данные терминала недоступны');
            return issues;
        }

        // Проверяем обычные параметры
        if (terminalData.parameters) {
            Object.entries(terminalData.parameters).forEach(([paramId, paramData]) => {
                const paramIssues = this.validateParameterData(paramId, paramData);
                issues.push(...paramIssues);
            });
        }

        // Проверяем составные параметры
        if (terminalData.compositeParameters) {
            Object.entries(terminalData.compositeParameters).forEach(([paramId, groups]) => {
                const groupIssues = this.validateCompositeParameterData(paramId, groups);
                issues.push(...groupIssues);
            });
        }

        return issues;
    },

    /**
     * Валидация данных обычного параметра
     */
    validateParameterData: function(paramId, paramData) {
        const issues = [];

        if (!paramData || typeof paramData !== 'object') {
            issues.push(`Параметр ${paramId}: некорректная структура данных`);
            return issues;
        }

        const requiredFields = ['value', 'isCustom', 'modified'];
        requiredFields.forEach(field => {
            if (paramData[field] === undefined) {
                issues.push(`Параметр ${paramId}: отсутствует поле "${field}"`);
            }
        });

        // Проверяем соответствие значения и флага isCustom
        if (paramData.isCustom && (!paramData.value || paramData.value.trim() === '')) {
            issues.push(`Параметр ${paramId}: пустое пользовательское значение`);
        }

        return issues;
    },

    /**
     * Валидация данных составного параметра
     */
    validateCompositeParameterData: function(paramId, groups) {
        const issues = [];

        if (!groups || typeof groups !== 'object') {
            issues.push(`Составной параметр ${paramId}: некорректная структура групп`);
            return issues;
        }

        Object.entries(groups).forEach(([groupId, groupData]) => {
            if (!groupData || typeof groupData !== 'object') {
                issues.push(`Составной параметр ${paramId}, группа ${groupId}: некорректная структура данных`);
                return;
            }

            if (!groupData.field_values || typeof groupData.field_values !== 'object') {
                issues.push(`Составной параметр ${paramId}, группа ${groupId}: отсутствуют field_values`);
            }
        });

        return issues;
    },

    // =================================================================
    // УТИЛИТЫ И ДИАГНОСТИКА
    // =================================================================

    /**
     * Получение статистики модели данных
     */
    getStats: function() {
        const terminalData = this.modal.terminalData || {};

        return {
            isInitialized: this.state.isInitialized,
            parametersCount: Object.keys(terminalData.parameters || {}).length,
            compositeParametersCount: Object.keys(terminalData.compositeParameters || {}).length,
            changeHistorySize: this.state.changeHistory.length,
            updateQueueSize: this.state.updateQueue.length,
            isProcessingQueue: this.state.isProcessingQueue
        };
    },

    /**
     * Получение сводки изменений
     */
    getChangesSummary: function() {
        const terminalData = this.modal.terminalData || {};
        const summary = {
            modifiedParameters: 0,
            modifiedCompositeGroups: 0,
            newCompositeGroups: 0,
            deletedCompositeGroups: 0
        };

        // Считаем измененные обычные параметры
        Object.values(terminalData.parameters || {}).forEach(paramData => {
            if (paramData.modified) {
                summary.modifiedParameters++;
            }
        });

        // Считаем изменения в составных параметрах
        Object.values(terminalData.compositeParameters || {}).forEach(groups => {
            Object.values(groups).forEach(groupData => {
                if (groupData.is_new) {
                    summary.newCompositeGroups++;
                } else if (groupData.is_deleted) {
                    summary.deletedCompositeGroups++;
                } else if (groupData.modified) {
                    summary.modifiedCompositeGroups++;
                }
            });
        });

        return summary;
    },

    /**
     * Сброс модуля
     */
    reset: function() {
        try {
            // Очищаем очереди и историю
            this.state.updateQueue = [];
            this.state.changeHistory = [];
            this.state.isProcessingQueue = false;

            // Сбрасываем состояние
            this.state.isInitialized = false;

            console.log('✅ ParameterDataModel модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе ParameterDataModel:', error);
        }
    },

    /**
     * Валидация состояния модуля
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('ParameterDataModel модуль не инициализирован');
        }

        try {
            this.validateDependencies();
        } catch (error) {
            issues.push(`Проблема с зависимостями: ${error.message}`);
        }

        // Проверяем целостность данных
        const dataIssues = this.validateDataIntegrity();
        issues.push(...dataIssues);

        // Проверяем размер очереди обновлений
        if (this.state.updateQueue.length > 100) {
            issues.push(`Очередь обновлений слишком большая: ${this.state.updateQueue.length} элементов`);
        }

        return issues;
    }
};
