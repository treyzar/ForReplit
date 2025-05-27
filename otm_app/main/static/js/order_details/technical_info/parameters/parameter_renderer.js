/**
 * ParameterRenderer.js - Рендеринг групп параметров
 * Отвечает за создание групп параметров, вкладок и рендеринг различных типов параметров
 */

TerminalSystem.ParameterRenderer = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модуля рендеринга
     */
    state: {
        isInitialized: false,
        renderedGroupsCount: 0,
        renderingStack: []
    },

    /**
     * Инициализация модуля рендеринга
     */
    init: function() {
        if (this.state.isInitialized) {
            return false;
        }

        try {
            // Проверяем наличие зависимостей
            this.validateDependencies();

            this.state.isInitialized = true;
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации ParameterRenderer:', error);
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
        if (!TerminalSystem.ParameterUI) {
            throw new Error('ParameterUI не найден');
        }
    },

    /**
     * Получение ссылок на зависимости (для удобства)
     */
    get core() {
        return TerminalSystem.Parameter;
    },

    get ui() {
        return TerminalSystem.ParameterUI;
    },

    // =================================================================
    // СОЗДАНИЕ ГРУПП ПАРАМЕТРОВ
    // =================================================================

    /**
     * Создание группы параметров с защитой от рекурсии
     * @param {Object} param - Параметр для отображения
     * @param {number} level - Уровень вложенности (0 - корневой)
     * @param {Object} rootParam - Корневой параметр для группировки
     * @param {Set} visited - Множество посещенных параметров для защиты от циклов
     * @returns {jQuery} - DOM-элемент группы параметров
     */
    createParameterGroup: function(param, level = 0, rootParam = null, visited = new Set()) {
        // Защита от бесконечной рекурсии
        if (!this.core.validateRecursionSafety(param, level, visited)) {
            return this.core.createErrorElement(param, 'Ошибка: превышена глубина рекурсии или обнаружена циклическая ссылка');
        }

        // Добавляем в стек рендеринга для отслеживания
        this.state.renderingStack.push({ paramId: param.id, level, timestamp: Date.now() });

        // Инкремент счетчика обработки
        this.core.incrementProcessing();

        try {
            // Добавляем текущий параметр в посещенные
            const currentVisited = new Set(visited);
            currentVisited.add(param.id);

            // Создаем элемент группы
            const groupElement = this.buildParameterGroupElement(param, level, rootParam, currentVisited);

            // Увеличиваем счетчик отрендеренных групп
            this.state.renderedGroupsCount++;

            return groupElement;

        } catch (error) {
            console.error('Ошибка при создании группы параметров:', error, param);
            return this.core.createErrorElement(param, 'Ошибка создания параметра');
        } finally {
            // Убираем из стека рендеринга
            this.state.renderingStack.pop();
            // Декремент счетчика обработки
            this.core.decrementProcessing();
        }
    },

    /**
     * Основная функция построения элемента группы параметров
     */
    buildParameterGroupElement: function(param, level, rootParam, visited) {
        // Запоминаем корневой параметр для группировки
        const currentRootParam = level === 0 ? param : rootParam;
        const groupName = `param-root-${currentRootParam.id}`;

        // Создаем базовую структуру
        const groupDiv = this.createBaseGroupStructure(param, level, currentRootParam);
        const { headerDiv, contentDiv } = this.createGroupHeader(param, level);

        groupDiv.append(headerDiv);

        // Определяем тип контента для отображения
        const contentType = this.core.determineContentType(param, level);

        try {
            switch (contentType) {
                case 'tabs':
                    this.addTabsContent(param, currentRootParam, contentDiv, groupName);
                    break;
                case 'composite':
                    this.addCompositeContent(param, contentDiv);
                    break;
                case 'values':
                    this.addValuesContent(param, level, currentRootParam, contentDiv, groupName);
                    break;
                case 'children':
                    this.addChildrenContent(param, level, currentRootParam, contentDiv, visited);
                    break;
                default:
                    console.warn('Неизвестный тип контента для параметра:', param.id);
                    contentDiv.append(
                        $('<div>').addClass('alert alert-warning').text(`Неизвестный тип контента: ${contentType}`)
                    );
            }
        } catch (error) {
            console.error(`Ошибка при добавлении контента типа ${contentType}:`, error);
            contentDiv.append(
                this.core.createErrorElement(param, `Ошибка рендеринга контента: ${contentType}`)
            );
        }

        groupDiv.append(contentDiv);
        this.setupGroupToggleHandler(headerDiv, contentDiv);

        return groupDiv;
    },

    /**
     * Создание базовой структуры группы
     */
    createBaseGroupStructure: function(param, level, currentRootParam) {
        return $('<div>')
            .addClass(`parameter-group level-${level} mb-3`)
            .attr({
                'data-param-id': param.id,
                'data-level': level,
                'data-root-param-id': currentRootParam.id,
                'data-param-type': param.parameter_type || 'unknown'
            });
    },

    /**
     * Создание заголовка группы
     */
    createGroupHeader: function(param, level) {
        const { headerDiv, toggleIcon } = this.ui.createParameterGroupHeader(param, level);
        const contentDiv = this.ui.createParameterContentContainer(level);

        return { headerDiv, contentDiv, toggleIcon };
    },

    /**
     * Настройка обработчика сворачивания/разворачивания группы
     */
    setupGroupToggleHandler: function(headerDiv, contentDiv) {
        const self = this;

        headerDiv.on('click', function (e) {
            e.stopPropagation();

            try {
                const toggleIcon = $(this).find('.fas');
                toggleIcon.toggleClass('fa-chevron-right fa-chevron-down');

                // Используем анимацию из UI модуля
                self.ui.animateToggle(contentDiv, contentDiv.is(':hidden'));

            } catch (error) {
                console.error('Ошибка при переключении группы:', error);
            }
        });
    },

    // =================================================================
    // ДОБАВЛЕНИЕ КОНТЕНТА В ГРУППЫ
    // =================================================================

    /**
     * Добавление контента с вкладками
     */
    addTabsContent: function(param, currentRootParam, contentDiv, groupName) {
        try {
            const tabsNav = this.createTabsNavigation(param);
            const tabsContent = this.createTabsContent(param, currentRootParam, groupName);

            contentDiv.append(tabsNav, tabsContent);
        } catch (error) {
            console.error('Ошибка при создании вкладок:', error, param);
            contentDiv.append(this.core.createErrorElement(param, 'Ошибка создания вкладок'));
        }
    },

    /**
     * Добавление составного контента
     */
    addCompositeContent: function(param, contentDiv) {
        try {
            // Проверяем, что модуль CompositeParameters загружен
            if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.createContent) {
                const compositeContent = TerminalSystem.CompositeParameters.createContent(param);
                contentDiv.append(compositeContent);
            } else {
                // Fallback если модуль еще не загружен
                contentDiv.append(
                    $('<div>')
                        .addClass('alert alert-info')
                        .html('<i class="fas fa-info-circle me-2"></i>Составные параметры будут загружены позже')
                );
            }
        } catch (error) {
            console.error('Ошибка при создании составного контента:', error, param);
            contentDiv.append(this.core.createErrorElement(param, 'Ошибка создания составного параметра'));
        }
    },

    /**
     * Добавление контента со значениями
     */
    addValuesContent: function(param, level, currentRootParam, contentDiv, groupName) {
        try {
            this.renderParameterValues(param, level, currentRootParam, contentDiv, groupName);
        } catch (error) {
            console.error('Ошибка при рендеринге значений параметра:', error, param);
            contentDiv.append(this.core.createErrorElement(param, 'Ошибка рендеринга значений'));
        }
    },

    /**
     * Добавление дочернего контента с защитой от рекурсии
     */
    addChildrenContent: function(param, level, currentRootParam, contentDiv, visited) {
        if (!param.children || param.children.length === 0) {
            return;
        }

        const childrenContainer = $('<div>').addClass('mt-3');

        // Обрабатываем дочерние элементы с передачей visited
        param.children.forEach((child, index) => {
            try {
                const childElement = this.createParameterGroup(child, level + 1, currentRootParam, visited);
                childrenContainer.append(childElement);
            } catch (error) {
                console.error(`Ошибка при создании дочернего параметра ${index}:`, error, child);
                const errorElement = this.core.createErrorElement(child, 'Ошибка создания дочернего параметра');
                childrenContainer.append(errorElement);
            }
        });

        contentDiv.append(childrenContainer);
    },

    // =================================================================
    // СОЗДАНИЕ НАВИГАЦИИ И КОНТЕНТА ВКЛАДОК
    // =================================================================

    /**
     * Создание навигации по вкладкам
     */
    createTabsNavigation: function(param) {
        const tabsId = `tabs-${param.id}`;
        const hasValues = param.values && param.values.length > 0;
        const hasChildren = param.children && param.children.length > 0;
        const activeTab = param.active_tab || 'base';

        // Создаем навигацию
        let navTabs = $('<ul>')
            .addClass('nav nav-tabs')
            .attr('id', tabsId)
            .attr('role', 'tablist');

        // Добавляем вкладку "Базовое", если у параметра есть значения И подпараметры
        if (hasValues && hasChildren) {
            navTabs.append(this.createBaseTab(param, activeTab));
        }

        // Добавляем вкладки для подпараметров
        if (param.children && param.children.length > 0) {
            param.children.forEach(child => {
                const childTab = this.createChildTab(param, child, hasValues, activeTab);
                if (childTab) {
                    navTabs.append(childTab);
                }
            });
        }

        return navTabs;
    },

    /**
     * Создание базовой вкладки "Базовое"
     */
    createBaseTab: function(param, activeTab) {
        const isActive = activeTab === 'base';
        const valuesTab = $('<li>').addClass('nav-item').attr('role', 'presentation');

        const valuesButton = $('<button>')
            .addClass('nav-link' + (isActive ? ' active fw-semibold' : ''))
            .attr({
                'id': `values-tab-${param.id}`,
                'data-bs-toggle': 'tab',
                'data-bs-target': `#values-content-${param.id}`,
                'type': 'button',
                'role': 'tab',
                'aria-controls': `values-content-${param.id}`,
                'aria-selected': isActive ? 'true' : 'false'
            })
            .text('Базовое');

        return valuesTab.append(valuesButton);
    },

    /**
     * Создание вкладки для дочернего параметра
     */
    createChildTab: function(param, child, hasValues, activeTab) {
        // Проверяем, есть ли у основного параметра значение, соответствующее этому подпараметру
        const childAlreadyHasTab = hasValues && param.values.some(v => v.value === child.name);

        // Если подпараметр уже представлен как значение, не создаем для него вкладку
        if (childAlreadyHasTab) {
            return null;
        }

        const isActive = activeTab === `child-${child.id}`;
        const childTab = $('<li>').addClass('nav-item').attr('role', 'presentation');

        const childButton = $('<button>')
            .addClass('nav-link' + (isActive ? ' active fw-semibold' : ''))
            .attr({
                'id': `child-tab-${child.id}`,
                'data-bs-toggle': 'tab',
                'data-bs-target': `#child-content-${child.id}`,
                'type': 'button',
                'role': 'tab',
                'aria-controls': `child-content-${child.id}`,
                'aria-selected': isActive ? 'true' : 'false'
            })
            .text(child.name);

        return childTab.append(childButton);
    },

    /**
     * Создание содержимого вкладок
     */
    createTabsContent: function(param, rootParam, groupName) {
        const hasValues = param.values && param.values.length > 0;
        const hasChildren = param.children && param.children.length > 0;
        const activeTab = param.active_tab || 'base';

        // Создаем контейнер для содержимого вкладок
        let tabsContent = $('<div>')
            .addClass('tab-content')
            .attr('id', `tabs-content-${param.id}`)
            .css({
                'background-color': '#f8f9fa',
                'padding': '1rem',
                'border-radius': '0 0 0.25rem 0.25rem'
            });

        // Добавляем содержимое вкладки "Значения"
        if (hasValues && hasChildren) {
            const valuesPane = this.createBaseTabContent(param, rootParam, `${groupName}-base`, activeTab);
            tabsContent.append(valuesPane);
        }

        // Добавляем содержимое вкладок для подпараметров
        if (param.children && param.children.length > 0) {
            param.children.forEach(child => {
                const childPane = this.createChildTabContent(param, child, rootParam, `${groupName}-child-${child.id}`, hasValues, activeTab);
                if (childPane) {
                    tabsContent.append(childPane);
                }
            });
        }

        return tabsContent;
    },

    /**
     * Получение единого имени группы для всех радиокнопок корневого параметра
     */
    getUnifiedGroupName: function(rootParam) {
        // Все радиокнопки одного корневого параметра должны иметь одинаковый name
        return `param-root-${rootParam.id}`;
    },

    /**
     * Создание содержимого базовой вкладки
     */
    createBaseTabContent: function(param, rootParam, groupName, activeTab) {
        const isActive = activeTab === 'base';

        let valuesPane = $('<div>')
            .addClass('tab-pane fade' + (isActive ? ' show active' : ''))
            .attr({
                'id': `values-content-${param.id}`,
                'role': 'tabpanel',
                'aria-labelledby': `values-tab-${param.id}`
            });

        // Определяем, какие значения параметра имеют соответствующие подпараметры
        const childrenNames = param.children ? param.children.map(c => c.name) : [];

        // Используем единое имя группы
        const unifiedGroupName = this.getUnifiedGroupName(rootParam);

        // Проверяем тип параметра и рендерим содержимое
        if (param.parameter_type === 'custom') {
            const customContent = this.renderCustomParameterInTab(param, rootParam, unifiedGroupName, childrenNames);
            valuesPane.append(customContent);
        } else {
            const selectContent = this.renderSelectParameterInTab(param, rootParam, unifiedGroupName, childrenNames);
            valuesPane.append(selectContent);
        }

        return valuesPane;
    },

    /**
     * Создание содержимого вкладки дочернего параметра
     */
    createChildTabContent: function(param, child, rootParam, groupName, hasValues, activeTab) {
        // Проверяем, есть ли у основного параметра значение, соответствующее этому подпараметру
        const childAlreadyHasTab = hasValues && param.values.some(v => v.value === child.name);
        if (childAlreadyHasTab) {
            return null;
        }

        const isActive = activeTab === `child-${child.id}`;

        let childPane = $('<div>')
            .addClass('tab-pane fade' + (isActive ? ' show active' : ''))
            .attr({
                'id': `child-content-${child.id}`,
                'role': 'tabpanel',
                'aria-labelledby': `child-tab-${child.id}`
            });

        // Используем единое имя группы
        const unifiedGroupName = this.getUnifiedGroupName(rootParam);

        try {
            // Рендерим содержимое в зависимости от типа дочернего параметра
            if (child.parameter_type === 'composite') {
                // Для составных параметров
                this.addCompositeContent(child, childPane);
            } else if (child.values && child.values.length > 0) {
                // Для параметров со значениями
                let valuesContainer = $('<div>').addClass('mt-3');
                this.renderParameterValues(child, 1, rootParam, valuesContainer, unifiedGroupName);
                childPane.append(valuesContainer);
            }

            // Добавляем дочерние параметры, если они есть
            if (child.children && child.children.length > 0) {
                let childrenContainer = $('<div>').addClass('mt-3');
                child.children.forEach(grandchild => {
                    const grandchildElement = this.createParameterGroup(grandchild, 1, rootParam);
                    childrenContainer.append(grandchildElement);
                });
                childPane.append(childrenContainer);
            }

        } catch (error) {
            console.error('Ошибка при создании содержимого дочерней вкладки:', error, child);
            childPane.append(this.core.createErrorElement(child, 'Ошибка рендеринга дочерней вкладки'));
        }

        return childPane;
    },

    // =================================================================
    // РЕНДЕРИНГ ПАРАМЕТРОВ
    // =================================================================

    /**
     * Отрисовка значений параметра
     */
    renderParameterValues: function(param, level, currentRootParam, contentDiv, groupName) {
        if (!param.values || param.values.length === 0) {
            return;
        }

        try {
            const paramData = this.core.getParameterData(param.id);

            // Всегда используем единое имя группы для корневого параметра
            const unifiedGroupName = this.getUnifiedGroupName(currentRootParam);

            switch (param.parameter_type) {
                case 'custom':
                    this.renderCustomParameter(param, level, currentRootParam, contentDiv, unifiedGroupName, paramData);
                    break;
                case 'select':
                case 'composite':
                default:
                    this.renderSelectParameter(param, contentDiv, unifiedGroupName, currentRootParam, level, paramData);
                    break;
            }
        } catch (error) {
            console.error('Ошибка при рендеринге значений параметра:', error, param);
            contentDiv.append(this.core.createErrorElement(param, 'Ошибка рендеринга значений'));
        }
    },

    /**
     * Рендеринг custom параметра во вкладке
     */
    renderCustomParameterInTab: function(param, rootParam, groupName, childrenNames) {
        const context = `tab-${param.id}`;
        const paramData = this.core.getParameterData(param.id);
        const hasOnlyCustomValue = this.core.hasOnlyCustomValue(param);

        try {
            if (hasOnlyCustomValue && !param.children.length) {
                return this.renderSimpleCustomParameterInTab(param, rootParam, context, paramData);
            } else {
                return this.renderComplexCustomParameterInTab(param, rootParam, groupName, childrenNames, context, paramData);
            }
        } catch (error) {
            console.error('Ошибка при рендеринге custom параметра во вкладке:', error, param);
            return this.core.createErrorElement(param, 'Ошибка рендеринга custom параметра');
        }
    },

    /**
     * Рендеринг select параметра во вкладке
     */
    renderSelectParameterInTab: function(param, rootParam, groupName, childrenNames) {
        try {
            let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mt-3');

            param.values.forEach(item => {
                const value = item.value || '';

                // Пропускаем значения, для которых есть соответствующие подпараметры
                if (childrenNames.includes(value)) {
                    return;
                }

                const isCustomOption = item.is_custom_value === true;
                const isSelected = this.core.isParameterValueSelected(param.id, value, isCustomOption);

                const radioButton = this.ui.createRadioButton({
                    groupName,
                    paramId: param.id,
                    rootParamId: rootParam.id,
                    value: value,
                    valueId: item.id,
                    text: value,
                    isSelected,
                    paramType: 'select'
                });

                radioGroup.append(radioButton);
            });

            return radioGroup;

        } catch (error) {
            console.error('Ошибка при рендеринге select параметра во вкладке:', error, param);
            return this.core.createErrorElement(param, 'Ошибка рендеринга select параметра');
        }
    },

    /**
     * Рендеринг простого custom параметра во вкладке
     */
    renderSimpleCustomParameterInTab: function(param, rootParam, context, paramData) {
        const container = $('<div>');

        const customInputGroup = this.ui.createCustomInputField({
            paramId: param.id,
            rootParamId: rootParam?.id,
            level: 0,
            context,
            valueId: param.values[0].id,
            initialValue: (paramData && paramData.isCustom && paramData.value) ? paramData.value : ''
        });

        container.append(customInputGroup);
        return container;
    },

    /**
     * Рендеринг сложного custom параметра во вкладке
     */
    renderComplexCustomParameterInTab: function(param, rootParam, groupName, childrenNames, context, paramData) {
        const container = $('<div>').addClass('mt-3');
        const radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mb-2');

        // Определяем состояние выбора для поля ввода
        const isCustomValueSelected = paramData && paramData.isCustom;
        const selectedValue = paramData ? paramData.value : null;
        const uniqueInputGroupId = `custom-input-${param.id}-${rootParam.id}-0-${context}`;

        // Создаем радиокнопки для опций, которые не имеют соответствующих подпараметров
        param.values.forEach(item => {
            const value = item.value || '';
            if (childrenNames.includes(value)) {
                return; // Пропускаем значения с соответствующими подпараметрами
            }

            const isCustomOption = item.is_custom_value === true;
            const optionText = this.core.getCustomOptionText(value, isCustomOption);
            const isSelected = this.core.isParameterValueSelected(param.id, value, isCustomOption);

            const radioButton = this.ui.createRadioButton({
                groupName,
                paramId: param.id,
                rootParamId: rootParam.id,
                value: value || (isCustomOption ? 'custom_empty_value' : 'default_empty_value'),
                valueId: item.id,
                text: optionText,
                isSelected,
                isCustomOption,
                paramType: 'custom',
                context,
                additionalData: {
                    'input-group-id': uniqueInputGroupId
                }
            });

            radioGroup.append(radioButton);
        });

        container.append(radioGroup);

        // Добавляем поле ввода если есть пользовательские опции
        if (param.values.some(item => item.is_custom_value === true)) {
            const customValueOption = param.values.find(v => v.is_custom_value === true);
            const customValueId = customValueOption ? customValueOption.id : null;

            const customInputGroup = this.ui.createCustomInputField({
                paramId: param.id,
                rootParamId: rootParam.id,
                level: 0,
                context,
                valueId: customValueId,
                initialValue: (isCustomValueSelected && selectedValue) ? selectedValue : ''
            });

            customInputGroup.attr('id', uniqueInputGroupId);

            // Показываем/скрываем поле в зависимости от выбора
            if (isCustomValueSelected && selectedValue) {
                customInputGroup.show();
            } else {
                customInputGroup.hide();
            }

            container.append(customInputGroup);
        }

        return container;
    },

    /**
     * Рендеринг обычного custom параметра
     */
    renderCustomParameter: function(param, level, currentRootParam, contentDiv, groupName, paramData) {
        const context = this.core.getParameterContext(contentDiv, param.id);
        const hasOnlyCustomValue = this.core.hasOnlyCustomValue(param);

        if (hasOnlyCustomValue && level === 0 && (!param.children || param.children.length === 0)) {
            const customInputGroup = this.ui.createCustomInputField({
                paramId: param.id,
                rootParamId: currentRootParam?.id,
                level: 0,
                context: context,
                valueId: param.values[0].id,
                initialValue: (paramData && paramData.isCustom) ? paramData.value : ''
            });

            contentDiv.append(customInputGroup);
        } else {
            // Для сложных custom параметров создаем радиокнопки + поле ввода
            const radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mb-2');

            param.values.forEach(item => {
                const value = item.value || '';
                const isCustomOption = item.is_custom_value === true;
                const optionText = this.core.getCustomOptionText(value, isCustomOption);
                const isSelected = this.core.isParameterValueSelected(param.id, value, isCustomOption);

                const radioButton = this.ui.createRadioButton({
                    groupName,
                    paramId: param.id,
                    rootParamId: currentRootParam.id,
                    value: value || (isCustomOption ? 'custom_empty_value' : 'default_empty_value'),
                    valueId: item.id,
                    text: optionText,
                    isSelected,
                    isCustomOption,
                    paramType: 'custom',
                    context
                });

                radioGroup.append(radioButton);
            });

            contentDiv.append(radioGroup);

            // Добавляем поле ввода если есть опция для пользовательского ввода
            if (param.values.some(item => item.is_custom_value === true)) {
                const customValueOption = param.values.find(v => v.is_custom_value === true);
                const customValueId = customValueOption ? customValueOption.id : null;
                const uniqueInputGroupId = `custom-input-${param.id}-${currentRootParam.id}-${level}-${context || 'default'}`;

                const customInputGroup = this.ui.createCustomInputField({
                    paramId: param.id,
                    rootParamId: currentRootParam.id,
                    level: level,
                    context: context,
                    valueId: customValueId,
                    initialValue: (paramData && paramData.isCustom) ? paramData.value : ''
                });

                customInputGroup.attr('id', uniqueInputGroupId);

                // Обновляем радиокнопки чтобы добавить data-input-group-id
                radioGroup.find('.parameter-radio').each(function() {
                    $(this).attr('data-input-group-id', uniqueInputGroupId);
                });

                // Показываем/скрываем поле в зависимости от выбора
                if (paramData && paramData.isCustom) {
                    customInputGroup.show();
                } else {
                    customInputGroup.hide();
                }

                contentDiv.append(customInputGroup);
            }
        }
    },

    /**
     * Рендеринг параметра типа 'select'
     */
    renderSelectParameter: function(param, contentDiv, groupName, currentRootParam, level, paramData) {
        const radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2');

        param.values.forEach(item => {
            const valueText = item.value;
            const isSelected = this.core.isParameterValueSelected(param.id, valueText, false);

            const radioButton = this.ui.createRadioButton({
                groupName,
                paramId: param.id,
                rootParamId: currentRootParam.id,
                value: valueText,
                valueId: item.id,
                text: valueText,
                isSelected,
                paramType: 'select',
                additionalData: {
                    level: level
                }
            });

            radioGroup.append(radioButton);
        });

        contentDiv.append(radioGroup);
    },

    // =================================================================
    // УТИЛИТЫ И ДИАГНОСТИКА
    // =================================================================

    /**
     * Получение статистики рендеринга
     */
    getStats: function() {
        return {
            isInitialized: this.state.isInitialized,
            renderedGroupsCount: this.state.renderedGroupsCount,
            currentRenderingStack: this.state.renderingStack.length,
            renderingStackItems: [...this.state.renderingStack]
        };
    },

    /**
     * Сброс модуля
     */
    reset: function() {

        try {
            // Очищаем стек рендеринга
            this.state.renderingStack = [];

            // Сбрасываем состояние
            this.state = {
                isInitialized: false,
                renderedGroupsCount: 0,
                renderingStack: []
            };

            console.log('✅ ParameterRenderer модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе ParameterRenderer:', error);
        }
    },

    /**
     * Валидация состояния модуля
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('ParameterRenderer модуль не инициализирован');
        }

        try {
            this.validateDependencies();
        } catch (error) {
            issues.push(`Проблема с зависимостями: ${error.message}`);
        }

        // Проверяем наличие зависших элементов в стеке рендеринга
        const now = Date.now();
        const staleItems = this.state.renderingStack.filter(item =>
            now - item.timestamp > 30000 // 30 секунд
        );

        if (staleItems.length > 0) {
            issues.push(`Обнаружены зависшие элементы в стеке рендеринга: ${staleItems.length}`);
        }

        return issues;
    }
};
