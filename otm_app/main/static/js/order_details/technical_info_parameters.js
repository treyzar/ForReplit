/**
 * Parameters - модуль для работы с параметрами терминала
 */
TerminalSystem.Parameters = {
    init: function() {
        // Инициализация модуля при загрузке страницы
    },

    /**
     * Создание группы параметров (рекурсивная функция)
     * @param {Object} param - Параметр для отображения
     * @param {number} level - Уровень вложенности (0 - корневой)
     * @param {Object} rootParam - Корневой параметр для группировки (null для корневых)
     * @returns {jQuery} - DOM-элемент группы параметров
     */

    createParameterGroup: function(param, level = 0, rootParam = null) {
        // Запоминаем корневой параметр для группировки
        const currentRootParam = level === 0 ? param : rootParam;

        // Имя группы для радио-кнопок - используем ID корневого параметра
        const groupName = `param-root-${currentRootParam.id}`;

        // Создаем элементы группы параметров
        let groupDiv = $('<div>')
            .addClass(`parameter-group level-${level} mb-3`)
            .attr('data-param-id', param.id)
            .attr('data-level', level)
            .attr('data-root-param-id', currentRootParam.id);

        let headerDiv = $('<div>')
            .addClass('parameter-header d-flex align-items-center cursor-pointer p-2 rounded')
            .addClass(level === 0 ? 'bg-light border-bottom' : '');

        let toggleIcon = $('<i>').addClass('fas fa-chevron-down me-2 text-secondary');

        let headerText = $('<span>')
            .addClass(level === 0 ? 'fw-bold' : '')
            .text(param.name);

        headerDiv.append(toggleIcon).append(headerText);
        groupDiv.append(headerDiv);

        let contentDiv = $('<div>').addClass('parameter-content mt-2 ms-4');

        // Добавляем вертикальную линию для вложенных уровней
        if (level > 0) {
            contentDiv.addClass('border-start border-secondary-subtle ps-3');
        }

        // Все параметры и их подпараметры изначально раскрыты
        contentDiv.show();
        toggleIcon.addClass('fa-chevron-down').removeClass('fa-chevron-right');

        // Проверка, есть ли у параметра подпараметры
        const hasChildren = param.children && param.children.length > 0;
        const hasValues = param.values && param.values.length > 0;

        // Для корневого параметра (уровень 0) с подпараметрами создаем вкладки
        if (level === 0 && hasChildren) {
            // Создаем навигацию по вкладкам
            const tabsNav = this.createTabsNavigation(param);
            contentDiv.append(tabsNav);

            // Создаем содержимое вкладок
            const tabsContent = this.createTabsContent(param, currentRootParam, groupName);
            contentDiv.append(tabsContent);
        }
        // Для составных параметров на уровне 0 без подпараметров используем стандартную обработку
        else if (level === 0 && param.parameter_type === 'composite') {
            contentDiv.append(this.createCompositeParameterContent(param));
        }
        // Для корневых параметров только со значениями (без подпараметров)
        else if (level === 0 && hasValues && !hasChildren) {
            // Стандартный рендеринг значений без вкладок
            this.renderParameterValues(param, level, currentRootParam, contentDiv, groupName);
        }
        // Для не-корневых параметров используем обычный рендеринг
        else {
            // Отображаем значения параметра, если они есть
            if (hasValues) {
                this.renderParameterValues(param, level, currentRootParam, contentDiv, groupName);
            }

            // Рекурсивно добавляем дочерние параметры
            if (hasChildren) {
                let childrenContainer = $('<div>').addClass('mt-3');

                param.children.forEach(child => {
                    childrenContainer.append(this.createParameterGroup(child, level + 1, currentRootParam));
                });

                contentDiv.append(childrenContainer);
            } else if (param.parameter_type === 'composite' && !(hasValues)) {
                // Обработка составных параметров только если они еще не были обработаны выше
                contentDiv.append(this.createCompositeParameterContent(param));
            }
        }

        groupDiv.append(contentDiv);

        // Обработчик для сворачивания/разворачивания группы
        headerDiv.on('click', function (e) {
            e.stopPropagation();
            toggleIcon.toggleClass('fa-chevron-right fa-chevron-down');
            contentDiv.slideToggle();
        });

        return groupDiv;
    },

    // Создание навигации по вкладкам
    createTabsNavigation: function(param) {
        const tabsId = `tabs-${param.id}`;
        const hasValues = param.values && param.values.length > 0;
        const hasChildren = param.children && param.children.length > 0;

        // Получаем информацию об активной вкладке из данных с бэкенда
        const activeTab = param.active_tab || 'base';

        // Создаем навигацию
        let navTabs = $('<ul>')
            .addClass('nav nav-tabs')
            .attr('id', tabsId)
            .attr('role', 'tablist');

        // Добавляем вкладку "Базовое", если у параметра есть значения И подпараметры
        if (hasValues && hasChildren) {
            let valuesTab = $('<li>').addClass('nav-item').attr('role', 'presentation');

            // Определяем, должна ли эта вкладка быть активной
            const isActive = activeTab === 'base';

            let valuesButton = $('<button>')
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
                .css({
                    'background-color': isActive ? '#f8f9fa' : '',
                    'border-bottom-color': isActive ? '#f8f9fa' : ''
                })
                .text('Базовое');

            valuesTab.append(valuesButton);
            navTabs.append(valuesTab);
        }

        // Добавляем вкладки для подпараметров
        if (param.children && param.children.length > 0) {
            param.children.forEach((child, index) => {
                // Проверяем, есть ли у основного параметра значение, соответствующее этому подпараметру
                const childAlreadyHasTab = hasValues && param.values.some(v => v.value === child.name);

                // Определяем, должна ли эта вкладка быть активной
                const isActive = activeTab === `child-${child.id}`;

                // Если подпараметр уже представлен как значение, не создаем для него вкладку
                if (!childAlreadyHasTab) {
                    let childTab = $('<li>').addClass('nav-item').attr('role', 'presentation');
                    let childButton = $('<button>')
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
                        .css({
                            'background-color': isActive ? '#f8f9fa' : '',
                            'border-bottom-color': isActive ? '#f8f9fa' : ''
                        })
                        .text(child.name);

                    childTab.append(childButton);
                    navTabs.append(childTab);
                }
            });
        }

        return navTabs;
    },

    // Создание содержимого вкладок
    createTabsContent: function(param, rootParam, groupName) {
        const hasValues = param.values && param.values.length > 0;
        const hasChildren = param.children && param.children.length > 0;

        // Получаем информацию об активной вкладке из данных с бэкенда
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

        // Добавляем содержимое вкладки "Значения", если у параметра есть значения
        if (hasValues && hasChildren) {
            // Определяем, должна ли эта вкладка быть активной
            const isActive = activeTab === 'base';

            let valuesPane = $('<div>')
                .addClass('tab-pane fade' + (isActive ? ' show active' : ''))
                .attr({
                    'id': `values-content-${param.id}`,
                    'role': 'tabpanel',
                    'aria-labelledby': `values-tab-${param.id}`
                });

            // Отображаем радиокнопки для значений, которые не имеют отдельных вкладок
            let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mt-3');

            // Получаем данные для параметра
            let terminalData = TerminalSystem.Modal.terminalData || { parameters: {} };
            let paramData = terminalData.parameters[param.id] || null;

            // Определяем, какие значения параметра имеют соответствующие подпараметры
            const childrenNames = param.children ? param.children.map(c => c.name) : [];

            // Проверяем тип параметра
            if (param.parameter_type === 'custom') {
                // Для custom параметров используем специализированную функцию
                const customContent = this.renderCustomParameterInTab(param, rootParam, groupName, childrenNames);
                valuesPane.append(customContent);
            } else {
                // Для обычных select параметров используем стандартную логику
                let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mt-3');

                param.values.forEach(item => {
                    // Безопасно получаем значение, предотвращая null
                    const value = item.value || '';

                    // Пропускаем значения, для которых есть соответствующие подпараметры
                    if (childrenNames.includes(value)) {
                        return;
                    }

                    const isCustomOption = item.is_custom_value === true;

                    // Проверяем, выбрано ли это значение
                    let isSelected = false;
                    if (paramData) {
                        if (isCustomOption && paramData.isCustom) {
                            isSelected = true;
                        } else if (!isCustomOption && !paramData.isCustom && paramData.value === value) {
                            isSelected = true;
                        }
                    }

                    // Создаем радиокнопку с безопасным ID
                    let safeValue = value.toString().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
                    if (!safeValue) safeValue = 'value_' + Date.now();
                    let radioId = `${groupName}-${param.id}-${safeValue}`;

                    let label = $('<label>').addClass('btn btn-outline-secondary' + (isSelected ? ' active' : ''));
                    let radio = $('<input>').attr({
                        type: 'radio',
                        name: groupName,
                        value: value,
                        id: radioId,
                        'data-param-id': param.id,
                        'data-root-param-id': rootParam.id,
                        'data-param-type': 'select',
                        'data-value-id': item.id
                    }).addClass('btn-check parameter-radio');

                    if (isSelected) {
                        radio.prop('checked', true);
                    }

                    label.append(radio).append(value);
                    radioGroup.append(label);
                });

                valuesPane.append(radioGroup);
            }

            tabsContent.append(valuesPane);
        }

        // Добавляем содержимое вкладок для подпараметров
        if (param.children && param.children.length > 0) {
            param.children.forEach((child, index) => {
                // Определяем, должна ли эта вкладка быть активной
                const isActive = activeTab === `child-${child.id}`;

                // Проверяем, есть ли у основного параметра значение, соответствующее этому подпараметру
                const childAlreadyHasTab = hasValues && param.values.some(v => v.value === child.name);

                // Если подпараметр уже представлен как значение, не создаем для него содержимое вкладки
                if (!childAlreadyHasTab) {
                    let childPane = $('<div>')
                        .addClass('tab-pane fade' + (isActive ? ' show active' : ''))
                        .attr({
                            'id': `child-content-${child.id}`,
                            'role': 'tabpanel',
                            'aria-labelledby': `child-tab-${child.id}`
                        });

                    // Вместо рекурсивного создания параметра, создаем только его содержимое
                    if (child.parameter_type === 'composite') {
                        // Для составных параметров добавляем специальный контент
                        childPane.append(this.createCompositeParameterContent(child));
                    } else if (child.values && child.values.length > 0) {
                        // Для параметров со значениями создаем только контент со значениями
                        let valuesContainer = $('<div>').addClass('mt-3');
                        // Отрисовываем значения непосредственно в контейнер
                        this.renderParameterValues(child, 1, rootParam, valuesContainer, groupName);
                        childPane.append(valuesContainer);
                    }

                    // Добавляем дочерние параметры, если они есть
                    if (child.children && child.children.length > 0) {
                        let childrenContainer = $('<div>').addClass('mt-3');
                        child.children.forEach(grandchild => {
                            childrenContainer.append(this.createParameterGroup(grandchild, 1, rootParam));
                        });
                        childPane.append(childrenContainer);
                    }

                    tabsContent.append(childPane);
                }
            });
        }

        return tabsContent;
    },

    // Функция для рендеринга custom параметра внутри вкладки
    renderCustomParameterInTab: function(param, rootParam, groupName, childrenNames) {
        const self = this;
        let container = $('<div>');

        // Получаем уникальный контекст для вкладки
        const context = `tab-${param.id}`;

        // Получаем данные для параметра
        let terminalData = TerminalSystem.Modal.terminalData || { parameters: {} };
        let paramData = terminalData.parameters[param.id] || null;

        // Проверяем, есть ли только одно значение с пользовательским вводом
        const hasOnlyCustomValue = param.values.length === 1 && param.values[0].is_custom_value === true;

        if (hasOnlyCustomValue && !param.children.length) {
            // Создаем уникальное поле ввода
            let customInputGroup = this.createCustomInputField(param, rootParam, 0, context,
                param.values[0].id);

            // Устанавливаем значение если оно было
            if (paramData && paramData.isCustom && paramData.value) {
                customInputGroup.find('input').val(paramData.value);
            }

            container.append(customInputGroup);

            // Обновляем данные модели
            if (!(paramData && paramData.isCustom && paramData.value)) {
                this.updateParameterValue(param.id, null, true, '', param.values[0].id, false);
            }
        } else {
            // Для параметров с несколькими вариантами
            let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mb-2');

            // Определяем выбранное значение и его тип
            let isCustomValueSelected = paramData && paramData.isCustom;
            let selectedValue = paramData ? paramData.value : null;
            let selectedValueId = paramData ? paramData.valueId : null;

            // Создание уникального ID для группы ввода
            const uniqueInputGroupId = `custom-input-${param.id}-${rootParam.id}-0-${context}`;

            // Создаем радиокнопки с обновленными атрибутами
            param.values.forEach(item => {
                // Пропускаем значения с соответствующими подпараметрами
                const value = item.value || '';
                if (childrenNames.includes(value)) {
                    return;
                }

                const isCustomOption = item.is_custom_value === true;
                let optionText = isCustomOption ? (value === '' ? 'Другое (по согласованию)' : value) : value;

                // Безопасный ID для радиокнопки
                let safeValue = value || (isCustomOption ? 'custom_empty_value' : 'default_empty_value');
                let safeId = String(safeValue).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
                if (!safeId) safeId = 'radio_' + Date.now();

                let radioId = `${groupName}-${param.id}-${context}-${safeId}`;

                let label = $('<label>').addClass('btn btn-outline-secondary');
                let radio = $('<input>').attr({
                    type: 'radio',
                    name: groupName,
                    value: safeValue,
                    id: radioId,
                    'data-param-id': param.id,
                    'data-root-param-id': rootParam.id,
                    'data-param-type': 'custom',
                    'data-context': context,
                    'data-is-custom-option': isCustomOption,
                    'data-value-id': item.id,
                    'data-input-group-id': uniqueInputGroupId // Связываем с группой ввода
                }).addClass('btn-check parameter-radio');

                // Проверяем, выбрана ли эта опция
                let isSelected = false;
                if (isCustomOption && isCustomValueSelected) {
                    isSelected = true;
                } else if (!isCustomOption && !isCustomValueSelected && selectedValue === value) {
                    isSelected = true;
                }

                if (isSelected) {
                    radio.prop('checked', true);
                    label.addClass('active');
                }

                label.append(radio).append(optionText);
                radioGroup.append(label);
            });

            container.addClass('mt-3').append(radioGroup);

            // Для случаев с пользовательским вводом создаем поле ввода
            if (param.values.some(item => item.is_custom_value === true)) {
                // Находим ID для значения пользовательского ввода
                let customValueOption = param.values.find(v => v.is_custom_value === true);
                let customValueId = customValueOption ? customValueOption.id : null;

                // Создаем поле ввода с уникальным ID
                let customInputGroup = this.createCustomInputField(param, rootParam, 0, context,
                    customValueId);
                customInputGroup.attr('id', uniqueInputGroupId);

                // Устанавливаем значение и видимость
                if (isCustomValueSelected && selectedValue) {
                    customInputGroup.find('input').val(selectedValue);
                    customInputGroup.show();
                } else {
                    customInputGroup.hide();
                }

                container.append(customInputGroup);
            }
        }

        return container;
    },

    /**
     * Отрисовка значений параметра
     */
    renderParameterValues: function(param, level, currentRootParam, contentDiv, groupName) {
        // Получаем сохраненные данные для этого параметра
        let terminalData = TerminalSystem.Modal.terminalData || { parameters: {}, compositeParameters: {} };
        let paramData = terminalData.parameters[param.id] || null;

        if (param.parameter_type === 'custom') {
            this.renderCustomParameter(param, level, currentRootParam, contentDiv, groupName, paramData);
        } else if (param.parameter_type === 'select' || param.parameter_type === 'composite') {
            this.renderSelectParameter(param, contentDiv, groupName, currentRootParam, level, paramData);
        }
    },

    // Функция для создания поля пользовательского ввода с уникальным идентификатором
    createCustomInputField: function(param, rootParam, level, context, valueId) {
        const self = this;

        // Создаем уникальный ID для этого поля ввода на основе параметров и контекста
        const uniqueInputId = `custom-input-${param.id}-${rootParam ? rootParam.id : 'root'}-${level}-${context || 'default'}`;

        let customInputGroup = $('<div>')
            .addClass('custom-value-input input-group mb-2 mt-2')
            .attr('id', uniqueInputId);

        let customInputIcon = $('<span>')
            .addClass('input-group-text bg-light border-end-0')
            .html('<i class="fas fa-keyboard text-secondary"></i>');

        let customInput = $('<input>')
            .attr({
                type: 'text',
                placeholder: 'Введите своё значение',
                'data-param-id': param.id,
                'data-root-param-id': rootParam ? rootParam.id : null,
                'data-level': level,
                'data-context': context,
                'data-value-id': valueId,
                'data-input-group-id': uniqueInputId // Добавляем ссылку на родительскую группу
            })
            .addClass('form-control border-start-0 custom-value-input');

        // Добавляем обработчик события ввода
        customInput.on('input', function() {
            self.updateParameterValue(param.id, null, true, $(this).val(), valueId, true);
        });

        customInputGroup.append(customInputIcon).append(customInput);
        return customInputGroup;
    },

    /**
     * Отрисовка параметра типа 'custom'
     */
    renderCustomParameter: function(param, level, currentRootParam, contentDiv, groupName, paramData) {
        // Получаем контекст для создания уникального ID
        const context = contentDiv.closest('.tab-pane').attr('id') ||
                        contentDiv.closest('.parameter-group').data('param-id') ||
                        'standalone';

        // Проверяем, есть ли только одно значение с пользовательским вводом
        const hasOnlyCustomValue = param.values.length === 1 && param.values[0].is_custom_value === true;

        if (hasOnlyCustomValue && level === 0 && (!param.children || param.children.length === 0)) {
            // Создаем уникальное поле ввода
            let customInputGroup = this.createCustomInputField(param, currentRootParam, level, context, param.values[0].id);

            // Устанавливаем значение если оно было
            if (paramData && paramData.isCustom && paramData.value) {
                customInputGroup.find('input').val(paramData.value);
            }

            contentDiv.append(customInputGroup);

            // Обновляем данные модели
            if (!(paramData && paramData.isCustom && paramData.value)) {
                this.updateParameterValue(param.id, null, true, '', param.values[0].id, false);
            }
        } else {
            // Для параметров с несколькими вариантами
            let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mb-2');

            // Определяем выбранное значение и его тип
            let isCustomValueSelected = paramData && paramData.isCustom;
            let selectedValue = paramData ? paramData.value : null;
            let selectedValueId = paramData ? paramData.valueId : null;

            // Создаем радиокнопки для всех возможных вариантов
            param.values.forEach(item => {
                // Код для создания радиокнопок остается примерно таким же
                let value = item.value;
                let isCustomOption = item.is_custom_value === true;
                let optionText = isCustomOption ? (value === null || value === '' ? 'Другое (по согласованию)' : value) : value;

                // Формируем безопасный ID
                let safeValue = value || (isCustomOption ? 'custom_empty_value' : 'default_empty_value');
                let safeId = String(safeValue).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
                if (!safeId) safeId = 'radio_' + Date.now();

                let radioId = `${groupName}-${param.id}-${level}-${context}-${safeId}`;

                let label = $('<label>').addClass('btn btn-outline-secondary position-relative');
                let radio = $('<input>').attr({
                    type: 'radio',
                    name: groupName,
                    value: safeValue,
                    id: radioId,
                    'data-param-id': param.id,
                    'data-root-param-id': currentRootParam.id,
                    'data-level': level,
                    'data-context': context,
                    'data-param-type': 'custom',
                    'data-is-custom-option': isCustomOption,
                    'data-value-id': item.id,
                    'data-input-group-id': `custom-input-${param.id}-${currentRootParam.id}-${level}-${context}` // Связываем с группой ввода
                }).addClass('btn-check parameter-radio');

                // Определяем, выбрана ли эта опция
                let isSelected = false;

                if (isCustomOption && isCustomValueSelected) {
                    isSelected = true;
                } else if (!isCustomOption && !isCustomValueSelected && selectedValue === value) {
                    isSelected = true;
                }

                if (isSelected) {
                    radio.prop('checked', true);
                    label.addClass('active');
                }

                label.append(radio).append(optionText);
                radioGroup.append(label);
            });

            contentDiv.append(radioGroup);

            // Для случаев с пользовательским вводом
            if (param.values.some(item => item.is_custom_value === true)) {
                // Находим ID для значения пользовательского ввода
                let customValueOption = param.values.find(v => v.is_custom_value === true);
                let customValueId = customValueOption ? customValueOption.id : null;

                // Создаем уникальное поле ввода
                let customInputGroup = this.createCustomInputField(param, currentRootParam, level, context, customValueId);

                // Устанавливаем значение и видимость поля ввода
                if (isCustomValueSelected && selectedValue) {
                    customInputGroup.find('input').val(selectedValue);
                    customInputGroup.show();
                } else {
                    customInputGroup.hide();
                }

                contentDiv.append(customInputGroup);
            }
        }
    },

    /**
     * Отрисовка параметра типа 'select' или 'composite'
     */
    renderSelectParameter: function(param, contentDiv, groupName, currentRootParam, level, paramData) {
        let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2');

        // Определяем выбранное значение
        let selectedValue = paramData ? paramData.value : null;

        param.values.forEach(item => {
            let valueText = item.value;
            let label = $('<label>').addClass('btn btn-outline-secondary');
            let radio = $('<input>').attr({
                type: 'radio',
                name: groupName, // Используем имя группы от корневого параметра
                value: valueText,
                id: `${groupName}-${param.id}-${valueText.replace(/\s+/g, '_')}`,
                'data-param-id': param.id,
                'data-root-param-id': currentRootParam.id, // Добавляем атрибут корневого параметра
                'data-level': level,
                'data-param-type': 'select'
            }).addClass('btn-check parameter-radio');

            // Определяем, выбран ли этот вариант
            let isSelected = selectedValue === valueText;

            if (isSelected) {
                radio.prop('checked', true);
                label.addClass('active');
            }

            label.append(radio).append(valueText);
            radioGroup.append(label);
        });

        contentDiv.append(radioGroup);
    },

    /**
     * Создание содержимого составного параметра в виде таблицы
     */
    createCompositeParameterContent: function(param) {
        const self = this;

        // Получаем существующие группы значений для данного параметра
        let terminalData = TerminalSystem.Modal.terminalData || { parameters: {}, compositeParameters: {} };
        const compositeValues = terminalData.compositeParameters[param.id] || {};

        // Будет ли добавляться пустая строка, если нет данных
        const willAddEmptyRow = (Object.keys(compositeValues).length === 0);

        // Определяем количество элементов с учетом возможного добавления пустой строки
        const elementsCount = willAddEmptyRow ? 1 : Object.keys(compositeValues).length;

        // Контейнер для всего содержимого составного параметра
        let container = $('<div>').addClass('composite-parameter-container');

        // Создаем заголовок с информацией о количестве и кнопкой добавления
        let header = $('<div>').addClass('d-flex justify-content-between align-items-center mb-2');
        let counter = $('<small>').addClass('text-muted composite-counter').text(`Всего элементов: ${elementsCount}`);
        header.append(counter);

        // Кнопка добавления для параметров с множественными значениями
        if (param.can_add_multiple) {
            let addButton = $('<button>')
                .addClass('btn btn-sm btn-outline-secondary')
                .attr('type', 'button')
                .attr('data-param-id', param.id)
                .html('<i class="fas fa-plus me-1"></i>Добавить')
                .on('click', function() {
                    // Создаем новую строку в таблице
                    self.addNewCompositeRow(param, tableBody);

                    // Обновляем счетчик
                    self.updateCompositeCounter(tableBody);
                });

            header.append(addButton);
        }

        container.append(header);

        // Создаем таблицу с использованием только классов Bootstrap 5
        let tableWrapper = $('<div>').addClass('table-responsive');
        let table = $('<table>').addClass('table table-bordered table-sm align-middle');
        let tableHead = $('<thead>').addClass('table-light small');
        let tableBody = $('<tbody>');

        // Создаем заголовки таблицы
        let headerRow = $('<tr>');

        // Добавляем заголовки для всех полей составного параметра
        if (param.composite_fields && param.composite_fields.length > 0) {
            param.composite_fields.forEach(field => {
                // Создаем сокращенное название и полное для всплывающей подсказки
                let shortName = this.shortenFieldName(field.name);

                let th = $('<th>')
                    .addClass('text-center small')
                    .attr('scope', 'col')
                    .attr('data-bs-toggle', 'tooltip')
                    .attr('data-bs-placement', 'top')
                    .attr('title', field.name)
                    .text(shortName);

                headerRow.append(th);
            });
        }

        // Добавляем колонку с действиями в конец
        headerRow.append(
            $('<th>').addClass('text-center small')
                .attr('scope', 'col')
                .css('width', '80px')
                .text('Действия')
        );

        tableHead.append(headerRow);
        table.append(tableHead).append(tableBody);
        tableWrapper.append(table);
        container.append(tableWrapper);

        // Добавляем существующие группы в таблицу
        for (const groupId in compositeValues) {
            this.addCompositeRowWithData(param, tableBody, groupId, compositeValues[groupId]);
        }

        // Если нет существующих групп и нельзя добавлять несколько, создаем одну группу
        if (Object.keys(compositeValues).length === 0) {
            this.addNewCompositeRow(param, tableBody);
        }

        // Инициализируем всплывающие подсказки после добавления элементов в DOM
        setTimeout(() => {
            const tooltips = container.find('[data-bs-toggle="tooltip"]');
            tooltips.each(function() {
                new bootstrap.Tooltip(this);
            });
        }, 100);

        return container;
    },

    /**
     * Функция для сокращения названия поля
     */
    shortenFieldName: function(fieldName) {
        // Словарь сокращений для типичных названий полей
        const abbreviations = {
            'Наименование присоединения': 'Наим. присоед.',
            'Коэффициент трансформации': 'Коэф. трансф.',
            'Фиксация присоединения': 'Фикс. присоед.',
            'Тип измерительного ТН': 'Тип ТН',
            'Номинальная мощность электродвигателя привода реактора (если имеется)': 'Ном. мощн. электродвиг.',
            'Тип управления (плунж., ступ., конденсат.)': 'Тип упр-ия',
            'Номинал резистора заземления нейтрали (если имеется)': 'Ном. резистора ЗН',
            'Тип ДГР, мощность, напряжение, диапазон регулирования.': 'Тип ДГР, мощн., напр-ие, диап. регул.'
        };

        // Если есть в словаре - используем сокращение, иначе оставляем как есть
        return abbreviations[fieldName] || fieldName;
    },

    /**
     * Функция для обновления счетчика элементов
     */
    updateCompositeCounter: function(tableBody) {
        const rowCount = tableBody.children().length;
        tableBody.closest('.composite-parameter-container')
               .find('.composite-counter')
               .text(`Всего элементов: ${rowCount}`);
    },

    /**
     * Функция для добавления новой строки в таблицу
     */
    addNewCompositeRow: function(param, tableBody) {
        // Создаем уникальный временный идентификатор для новой строки
        const tempId = `new_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

        this.addCompositeRowWithData(param, tableBody, tempId, { field_values: {} });
    },

    /**
     * Функция для добавления строки с данными в таблицу
     */
    addCompositeRowWithData: function(param, tableBody, groupId, groupData) {
        const self = this;
        const fieldValues = groupData.field_values || {};

        // Создаем строку таблицы
        let row = $('<tr>')
            .addClass('align-middle')
            .attr('data-param-id', param.id)
            .attr('data-group-id', groupId);

        // Создаем ячейки для всех полей составного параметра
        if (param.composite_fields && param.composite_fields.length > 0) {
            param.composite_fields.forEach(field => {
                let cell = $('<td>');

                // Создаем соответствующий тип элемента управления в зависимости от типа поля
                if (field.field_type === 'text' || field.field_type === 'number') {
                    this.createInputFieldCell(cell, param, groupId, field, fieldValues);
                } else if (field.field_type === 'select') {
                    this.createSelectFieldCell(cell, param, groupId, field, fieldValues);
                }

                row.append(cell);
            });
        }

        // Добавляем ячейку с кнопками действий в конец строки
        this.addActionButtonsCell(row, param, tableBody, groupId, groupData);

        tableBody.append(row);
    },

    /**
     * Создание ячейки с текстовым/числовым полем ввода
     */
    createInputFieldCell: function(cell, param, groupId, field, fieldValues) {
        const self = this;
        let inputType = field.field_type === 'number' ? 'number' : 'text';
        let input = $('<input>')
            .addClass('form-control form-control-sm text-center')
            .attr({
                'type': inputType,
                'data-param-id': param.id,
                'data-group-id': groupId,
                'data-field-id': field.id
            })
            .val(fieldValues[field.id] || '')
            .on('input', function() {
                self.updateCompositeFieldValue(param.id, groupId, field.id, $(this).val());
            });

        cell.append(input);
    },

    /**
     * Создание ячейки с выбором из списка
     */
    createSelectFieldCell: function(cell, param, groupId, field, fieldValues) {
        const self = this;
        if (field.values && field.values.length > 0) {
            let valueContainer = $('<div>').addClass('btn-group btn-group-sm d-flex');

            // Определяем тип выбора: radio или checkbox
            const inputType = field.selection_type === 'checkbox' ? 'checkbox' : 'radio';

            // Используем одно имя для всех радиокнопок/чекбоксов в группе
            const inputName = `composite-${param.id}-${groupId}-${field.id}`;

            field.values.forEach(item => {
                let value = item.value;

                // Безопасный ID для каждой кнопки
                const safeValue = value.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
                const inputId = `composite-input-${param.id}-${groupId}-${field.id}-${safeValue}`;

                let label = $('<label>').addClass('btn btn-outline-secondary btn-sm flex-fill');
                let input = $('<input>').attr({
                    'type': inputType,
                    'name': inputName,
                    'value': value,
                    'id': inputId,
                    'data-param-id': param.id,
                    'data-group-id': groupId,
                    'data-field-id': field.id
                }).addClass('btn-check composite-field-input');

                // Если это значение уже выбрано
                const fieldValuesArray = (fieldValues[field.id] || '').split(',').map(v => v.trim());
                if (fieldValuesArray.includes(value)) {
                    input.prop('checked', true);
                    label.addClass('active');
                }

                // Обработчик события change
                input.on('change', function() {
                    if (inputType === 'radio') {
                        // Для радиокнопок просто обновляем значение
                        self.updateCompositeFieldValue(param.id, groupId, field.id, value);

                        // Обновляем активный класс для всех кнопок с этим именем
                        $(`input[name="${inputName}"]`).each(function() {
                            $(this).closest('label').toggleClass('active', $(this).is(':checked'));
                        });
                    } else {
                        // Для чекбоксов собираем все выбранные значения
                        const selectedValues = [];
                        $(`input[name="${inputName}"]:checked`).each(function() {
                            selectedValues.push($(this).val());
                        });

                        self.updateCompositeFieldValue(param.id, groupId, field.id, selectedValues.join(', '));

                        // Обновляем класс active только для этой кнопки
                        $(this).closest('label').toggleClass('active', $(this).is(':checked'));
                    }
                });

                // Делаем текст кнопки короче
                let shortValue = value.length > 8 ? value.substring(0, 8) : value;
                label.append(input).append(shortValue);
                label.attr('data-bs-toggle', 'tooltip')
                    .attr('data-bs-placement', 'top')
                    .attr('data-bs-trigger', 'hover')
                    .attr('title', value);
                valueContainer.append(label);
            });

            cell.append(valueContainer);
        }
    },

    /**
     * Добавление ячейки с кнопками действий
     */
    addActionButtonsCell: function(row, param, tableBody, groupId, groupData) {
        const self = this;
        let actionsCell = $('<td>').addClass('text-center');

        if (param.can_add_multiple) {
            let deleteButton = $('<button>')
                .addClass('btn btn-sm btn-outline-danger')
                .attr('type', 'button')
                .html('<i class="fas fa-trash-alt"></i>')
                .attr('data-bs-toggle', 'tooltip')
                .attr('data-bs-placement', 'top')
                .attr('title', 'Удалить')
                .on('click', function() {
                    // Убираем tooltip перед удалением
                    const tooltip = bootstrap.Tooltip.getInstance(this);
                    if (tooltip) {
                        tooltip.dispose();
                    }

                    // Проверяем, заполнена ли строка
                    const isRowEmpty = self.isCompositeRowEmpty(row);

                    if (isRowEmpty) {
                        // Для незаполненных строк удаляем без подтверждения
                        self.deleteCompositeRow(row, param.id, groupId, groupData, tableBody);
                    } else {
                        // Для заполненных строк запрашиваем подтверждение
                        self.confirmRowDeletion(row, param.id, groupId, groupData, tableBody);
                    }
                });

            actionsCell.append(deleteButton);
        }

        row.append(actionsCell);
    },

    /**
     * Удаление строки составного параметра
     */
    deleteCompositeRow: function(row, paramId, groupId, groupData, tableBody) {
        row.remove();

        // Удаляем группу из модели данных
        let terminalData = TerminalSystem.Modal.terminalData;
        if (terminalData && terminalData.compositeParameters[paramId]) {
            // Вместо полного удаления, помечаем группу как удаленную
            if (groupId !== 'new') {
                terminalData.compositeParameters[paramId][groupId] = {
                    is_deleted: true,
                    terminal_parameter_id: groupData.terminal_parameter_id,
                    modified: true
                };
            } else {
                // Для новых групп можно просто удалить
                delete terminalData.compositeParameters[paramId][groupId];
            }

            TerminalSystem.data.hasUnsavedChanges = true;
        }

        // Обновляем счетчик элементов
        this.updateCompositeCounter(tableBody);
    },

    /**
     * Запрос подтверждения удаления строки
     */
    confirmRowDeletion: function(row, paramId, groupId, groupData, tableBody) {
        const self = this;

        Swal.fire({
            title: 'Удалить этот элемент?',
            text: 'В элементе есть заполненные значения, вы уверены, что хотите удалить его?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Да, удалить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
                self.deleteCompositeRow(row, paramId, groupId, groupData, tableBody);
            }
        });
    },

    /**
     * Проверка, заполнена ли строка составного параметра
     */
    isCompositeRowEmpty: function(row) {
        let isEmpty = true;

        // Проверяем все текстовые поля и выборы
        row.find('input[type="text"], input[type="number"]').each(function() {
            if ($(this).val().trim() !== '') {
                isEmpty = false;
                return false; // прерываем цикл
            }
        });

        // Если все еще пусто, проверяем чекбоксы и радиокнопки
        if (isEmpty) {
            row.find('input[type="checkbox"]:checked, input[type="radio"]:checked').each(function() {
                isEmpty = false;
                return false; // прерываем цикл
            });
        }

        return isEmpty;
    },

    /**
     * Функция для обновления значения поля составного параметра в модели
     */
    updateCompositeFieldValue: function(paramId, groupId, fieldId, value) {
        // Получаем текущий объект terminalData
        let terminalData = TerminalSystem.Modal.terminalData;
        if (!terminalData) return;

        // Инициализируем объект compositeParameters, если его нет
        if (!terminalData.compositeParameters) {
            terminalData.compositeParameters = {};
        }

        // Инициализируем объект для данного параметра, если его нет
        if (!terminalData.compositeParameters[paramId]) {
            terminalData.compositeParameters[paramId] = {};
        }

        // Инициализируем объект для данной группы, если ее нет
        if (!terminalData.compositeParameters[paramId][groupId]) {
            terminalData.compositeParameters[paramId][groupId] = {
                field_values: {},
                modified: true,
                is_new: groupId.startsWith('new_') // Помечаем группу как новую, если её ID начинается с 'new_'
            };
        }

        // Обновляем значение поля
        terminalData.compositeParameters[paramId][groupId].field_values[fieldId] = value;
        terminalData.compositeParameters[paramId][groupId].modified = true;

        // Устанавливаем флаг несохраненных изменений
        TerminalSystem.data.hasUnsavedChanges = true;
    },

    /**
     * Функция для обновления значения параметра в модели данных
     */
    updateParameterValue: function(paramId, value, isCustom = false, customValue = null, valueId = null, shouldMarkAsModified = true) {
        // Получаем текущий объект terminalData
        let terminalData = TerminalSystem.Modal.terminalData;
        if (!terminalData) return;

        // Определяем итоговое значение
        const finalValue = isCustom ? customValue : value;

        // Проверяем, существует ли параметр уже в модели данных
        const existingParam = terminalData.parameters[paramId];

        // Находим параметр в DOM и его активную вкладку
        const $param = $(`[data-param-id="${paramId}"]`).first();
        const $paramGroup = $param.closest('.parameter-group[data-root-param-id]');
        const rootParamId = $paramGroup.data('root-param-id');

        // Получаем ID активной вкладки для корневого параметра
        const $rootParam = $(`.parameter-group[data-param-id="${rootParamId}"]`);
        const activeTabId = $rootParam.attr('data-active-tab');

        // Определяем, связан ли текущий параметр с активной вкладкой
        let isInActiveTab = false;

        if (activeTabId) {
            // Проверяем, находится ли радио-кнопка или поле ввода в активной вкладке
            const $activeTab = $(`#${activeTabId}`);
            isInActiveTab = $activeTab.find(`[data-param-id="${paramId}"]`).length > 0;

            // Если параметр не в активной вкладке и это корневой параметр,
            // нужно сбросить значения параметров в других вкладках
            if (!isInActiveTab && paramId === rootParamId) {
                // Сбрасываем значения параметров в других вкладках
                const $otherTabs = $rootParam.find('.tab-pane').not(`#${activeTabId}`);
                $otherTabs.find('.parameter-radio').each(function() {
                    const otherParamId = $(this).data('param-id');
                    if (otherParamId !== paramId) {
                        // Удаляем значение из модели данных
                        delete terminalData.parameters[otherParamId];
                    }
                });
            }
        }

        // Определяем, изменилось ли значение
        const valueChanged = !existingParam ||
                             existingParam.value !== finalValue ||
                             existingParam.isCustom !== isCustom ||
                             existingParam.valueId !== valueId;

        // Определяем, нужно ли пометить параметр как измененный
        const modified = (valueChanged && shouldMarkAsModified) || (existingParam && existingParam.modified);

        // Обновляем значение параметра
        terminalData.parameters[paramId] = {
            value: finalValue,
            isCustom: isCustom,
            valueId: valueId,
            originalValue: existingParam?.originalValue || finalValue,
            modified: modified,
            // Добавляем информацию о вкладке, в которой находится параметр
            tabId: activeTabId || null
        };

        // Устанавливаем флаг несохраненных изменений если что-то действительно изменилось
        if (valueChanged && shouldMarkAsModified) {
            TerminalSystem.data.hasUnsavedChanges = true;

            // Если это подпараметр, отмечаем также родительский параметр как измененный
            if (rootParamId && rootParamId !== paramId) {
                // Создаем запись для родительского параметра, если её нет
                if (!terminalData.parameters[rootParamId]) {
                    terminalData.parameters[rootParamId] = {
                        value: '',
                        isCustom: false,
                        valueId: null,
                        originalValue: '',
                        modified: true,
                        tabId: activeTabId || null
                    };
                } else {
                    // Помечаем существующий родительский параметр как измененный
                    terminalData.parameters[rootParamId].modified = true;
                    terminalData.parameters[rootParamId].tabId = activeTabId || null;
                }
            }
        }
    },

    /**
     * Установка обработчиков событий для параметров
     */
    setupParameterHandlers: function() {
        const self = this;

        // Удаляем все предыдущие обработчики, чтобы избежать дублирования
        $('#parameters-container').off('change', '.parameter-radio');
        $('#parameters-container').off('input', '.custom-value-input');

        // Отслеживаем переключение вкладок для корневых параметров
        $('#parameters-container').on('click', '[data-bs-toggle="tab"]', function(e) {
            const $tabButton = $(this);
            const tabId = $tabButton.attr('id');
            const paramId = tabId.split('-').pop(); // Получаем ID параметра из ID вкладки

            console.log(`Переключение на вкладку: ${tabId}, параметр ID: ${paramId}`);

            // Важно: при переключении на новую вкладку, нужно сначала сбросить выбор в старой
            // Мы сбрасываем все параметры, относящиеся к текущей группе параметров
            const $rootGroup = $tabButton.closest('.parameter-group');
            const rootParamId = $rootGroup.data('param-id');

            console.log(`Корневой параметр ID: ${rootParamId}`);

            // При переключении вкладки, сбрасываем все выбранные параметры для этого корневого параметра
            if (TerminalSystem.Modal.terminalData && TerminalSystem.Modal.terminalData.parameters) {
                const parametersToReset = {};

                for (const [pid, pdata] of Object.entries(TerminalSystem.Modal.terminalData.parameters)) {
                    const $param = $(`[data-param-id="${pid}"]`).first();
                    if ($param.length) {
                        const prootId = $param.closest('.parameter-group[data-root-param-id]').data('root-param-id');
                        if (prootId === rootParamId) {
                            parametersToReset[pid] = true;
                        }
                    }
                }

                console.log('Параметры для сброса:', parametersToReset);

                // Сбрасываем параметры перед переключением вкладки
                for (const pid in parametersToReset) {
                    delete TerminalSystem.Modal.terminalData.parameters[pid];
                    console.log(`Сброшен параметр ID: ${pid}`);
                }
            }
        });

        // Обработчик для радио-кнопок
        $('#parameters-container').on('change', '.parameter-radio', function() {
            const $radio = $(this);
            const paramId = $radio.data('param-id');
            const rootParamId = $radio.data('root-param-id');
            const value = $radio.val();
            const isCustomOption = $radio.data('is-custom-option') === true;
            const valueId = $radio.data('value-id');

            console.log(`Выбрана радиокнопка: param=${paramId}, root=${rootParamId}, value=${value}`);

            // Получаем информацию об активной вкладке
            const $tabPane = $radio.closest('.tab-pane');
            const tabId = $tabPane.length ? $tabPane.attr('id') : null;

            console.log(`Активная вкладка: ${tabId}`);

            // Находим непосредственного родителя в DOM - группу параметров
            const $immediateGroup = $radio.closest('.parameter-group');
            const immediateGroupId = $immediateGroup.data('param-id');

            // Сбрасываем все конфликтующие параметры в модели данных
            if (TerminalSystem.Modal.terminalData && TerminalSystem.Modal.terminalData.parameters) {
                for (const [pid, pdata] of Object.entries(TerminalSystem.Modal.terminalData.parameters)) {
                    // Пропускаем текущий параметр
                    if (pid == paramId) continue;

                    const pidNum = parseInt(pid, 10);

                    // Если это параметр того же типа (например, все SC/LC выборы в разных группах)
                    // или параметр из той же непосредственной группы (но не текущий)
                    const $otherParam = $(`[data-param-id="${pid}"]`).first();
                    if ($otherParam.length) {
                        const $otherParamGroup = $otherParam.closest('.parameter-group');
                        const otherImmediateGroupId = $otherParamGroup.data('param-id');
                        const otherRootParamId = $otherParamGroup.data('root-param-id');

                        // Случай 1: Параметр из той же непосредственной группы (например, другая радиокнопка в той же группе)
                        const sameImmediateGroup = (otherImmediateGroupId === immediateGroupId);

                        // Случай 2: Параметр с тем же именем/значением, но в другой группе в той же вкладке
                        const sameNameDifferentGroup = false; // Если нужно, можно добавить логику для этого случая

                        // Случай 3: Параметр из той же вкладки, который должен быть сброшен
                        const $otherTabPane = $otherParam.closest('.tab-pane');
                        const otherTabId = $otherTabPane.length ? $otherTabPane.attr('id') : null;
                        const sameTabDifferentGroup = (tabId && otherTabId === tabId && otherRootParamId === rootParamId && !sameImmediateGroup);

                        // Если это одна из наших категорий, сбрасываем параметр
                        if (sameImmediateGroup || sameNameDifferentGroup || sameTabDifferentGroup) {
                            delete TerminalSystem.Modal.terminalData.parameters[pid];
                            console.log(`Сброшен конфликтующий параметр ID: ${pid}, причина: ${sameImmediateGroup ? 'та же группа' : (sameNameDifferentGroup ? 'то же имя' : 'та же вкладка')}`);
                        }
                    }
                }
            }

            // Обновляем стили всех радио-кнопок в этой группе
            const groupName = $radio.attr('name');
            $(`input[name="${groupName}"]`).each(function() {
                const $label = $(this).closest('label');
                $label.toggleClass('active', $(this).is(':checked'));
            });

            // Обработка дочерних параметров при выборе родительского
            const $group = $radio.closest('.parameter-group');
            self.handleChildParametersOnParentChange($group, TerminalSystem.Modal.terminalData);

            // Обработка пользовательского ввода
            const $customInputGroup = $radio.closest('.tab-pane, .parameter-group').find(`.custom-value-input[data-param-id="${paramId}"]`);

            if (isCustomOption) {
                // Если выбран вариант "Другое", показываем поле ввода
                $customInputGroup.slideDown(200, function() {
                    const $input = $(this).find('input');
                    $input.focus();

                    // Сохраняем текущее значение поля
                    self.updateParameterValue(paramId, value, true, $input.val(), valueId, true);
                });
            } else {
                // Для обычных опций скрываем поле ввода
                $customInputGroup.slideUp(200);
                self.updateParameterValue(paramId, value, false, null, valueId, true);
            }
        });

        // Обработчик для стилизации активных вкладок
        $(document).on('shown.bs.tab', '[data-bs-toggle="tab"]', function(e) {
            const $newActiveTab = $(e.target);
            const $prevActiveTab = $(e.relatedTarget);
            const paramId = $newActiveTab.closest('[role="tablist"]').attr('id').replace('tabs-', '');

            // Обновляем стили вкладок
            if ($prevActiveTab) {
                $prevActiveTab.removeClass('fw-semibold').css({
                    'background-color': '',
                    'border-bottom-color': ''
                });
            }

            $newActiveTab.addClass('fw-semibold').css({
                'background-color': '#f8f9fa',
                'border-bottom-color': '#f8f9fa'
            });

            // Находим все радио-кнопки во всех вкладках для этого параметра
            const $allTabPanes = $newActiveTab.closest('.tab-content').find('.tab-pane');

            // Сохраняем информацию о текущей активной вкладке
            // Это поможет при сохранении определить, из какой вкладки брать значение
            const tabId = $newActiveTab.data('bs-target') || $newActiveTab.attr('href');
            const tabPaneId = tabId.replace('#', '');

            // Добавляем атрибут "active-tab" к div.parameter-group
            const $parameterGroup = $newActiveTab.closest('.parameter-group');
            $parameterGroup.attr('data-active-tab', tabPaneId);
        });

        // Обработчик для радио-кнопок внутри вкладок
        $('#parameters-container').on('change', '.tab-pane .parameter-radio', function() {
            const $radio = $(this);
            const paramId = $radio.data('param-id');
            const rootParamId = $radio.data('root-param-id');
            const value = $radio.val();
            const isCustomOption = $radio.data('is-custom-option') === true;
            const valueId = $radio.data('value-id');
            const inputGroupId = $radio.data('input-group-id');

            // Обновляем стили радио-кнопок
            const groupName = $radio.attr('name');
            $(`input[name="${groupName}"]`).each(function() {
                const $label = $(this).closest('label');
                $label.toggleClass('active', $(this).is(':checked'));
            });

            // Обработка пользовательского ввода с использованием уникального ID
            if (isCustomOption && inputGroupId) {
                // Показываем конкретное поле ввода по его ID
                $(`#${inputGroupId}`).slideDown(200, function() {
                    const $input = $(this).find('input');
                    $input.focus();

                    // Сохраняем значение
                    self.updateParameterValue(paramId, value, true, $input.val(), valueId, true);
                });
            } else {
                // Скрываем поле ввода только для этого параметра
                if (inputGroupId) {
                    $(`#${inputGroupId}`).slideUp(200);
                }
                self.updateParameterValue(paramId, value, false, null, valueId, true);
            }
        });

        // Обработчик для полей пользовательского ввода внутри вкладок
        $('#parameters-container').on('input', '.tab-pane .custom-value-input', function() {
            const $input = $(this);
            const paramId = $input.data('param-id');
            const valueId = $input.data('value-id');
            const value = $input.val();

            // Обновляем значение в модели данных
            self.updateParameterValue(paramId, null, true, value, valueId, true);
        });

        // Обработчик для полей пользовательского ввода
        $('#parameters-container').on('input', 'input.custom-value-input', function() {
            const $input = $(this);
            const paramId = $input.data('param-id');
            const rootParamId = $input.data('root-param-id');
            const valueId = $input.data('value-id');
            const value = $input.val();

            // Проверяем наличие атрибутов
            if (!paramId) {
                console.warn('Не удалось получить paramId для поля ввода:', $input);
                return;
            }

            // Обновляем значение в модели данных
            self.updateParameterValue(paramId, null, true, value, valueId, true);
        });
    },

    /**
     * Обработка дочерних параметров при выборе родительского
     */
    handleChildParametersOnParentChange: function($group, terminalData) {
        // Если у группы есть дочерние элементы, сбрасываем их при смене родительского параметра
        if ($group.find('.parameter-group').length > 0 && terminalData && terminalData.parameters) {
            // Находим все подпараметры и очищаем их значения
            const $childGroups = $group.find('.parameter-group');

            $childGroups.each(function() {
                const $childGroup = $(this);
                const childParamId = $childGroup.data('param-id');

                // Снимаем выделение со всех радиокнопок в дочерних группах
                $childGroup.find('.parameter-radio').prop('checked', false);
                $childGroup.find('label').removeClass('active');

                // Скрываем поля пользовательского ввода в дочерних группах
                $childGroup.children('.parameter-content').children('.custom-value-input').hide();

                // Удаляем значения из модели данных
                if (terminalData.parameters[childParamId]) {
                    delete terminalData.parameters[childParamId];
                }
            });
        }
    }
};
