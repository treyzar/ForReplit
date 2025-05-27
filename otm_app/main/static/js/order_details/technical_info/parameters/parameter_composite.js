/**
 * CompositeParameters.js - Работа с составными параметрами
 * Отвечает за создание, управление и рендеринг составных параметров с динамическими полями
 */

TerminalSystem.CompositeParameters = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модуля составных параметров
     */
    state: {
        isInitialized: false,
        compositeGroups: new Map(), // Хранилище групп составных параметров
        fieldTemplates: new Map(),  // Кэш шаблонов полей
        nextGroupId: 1000          // Счетчик для новых групп
    },

    /**
     * Инициализация модуля составных параметров
     */
    init: function() {
        if (this.state.isInitialized) {
            console.warn('CompositeParameters уже инициализирован');
            return false;
        }

        try {
            // Проверяем наличие зависимостей
            this.validateDependencies();

            this.state.isInitialized = true;
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации CompositeParameters:', error);
            return false;
        }
    },

    /**
     * Проверка зависимостей
     */
    validateDependencies: function() {
        const requiredModules = ['Parameter', 'ParameterUI'];

        requiredModules.forEach(moduleName => {
            if (!TerminalSystem[moduleName]) {
                throw new Error(`${moduleName} не найден`);
            }
        });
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
    // СОЗДАНИЕ КОНТЕНТА СОСТАВНЫХ ПАРАМЕТРОВ
    // =================================================================

    /**
     * Создание основного контента для составного параметра
     * @param {Object} param - Параметр составного типа
     * @returns {jQuery} - DOM-элемент с контентом
     */
    createContent: function(param) {
        try {
            const container = $('<div>').addClass('composite-parameter-container');

            // Проверяем, есть ли поля для составного параметра
            if (!param.composite_fields || param.composite_fields.length === 0) {
                return this.createEmptyCompositeMessage(param);
            }

            // Кэшируем шаблон полей
            this.cacheFieldTemplate(param);

            // Создаем упрощенный заголовок с счетчиком
            const header = this.createCompositeHeader(param);
            container.append(header);

            // Создаем таблицу для групп
            const table = this.createCompositeTable(param);
            container.append(table);

            // Загружаем существующие группы или создаем пустую
            this.loadExistingGroupsOrCreateEmpty(param, table.find('tbody'));

            // Добавляем кнопку добавления новой группы
            const addButton = this.createAddGroupButton(param);
            container.append(addButton);

            return container;

        } catch (error) {
            console.error('Ошибка при создании контента составного параметра:', error, param);
            return this.core.createErrorElement(param, 'Ошибка создания составного параметра');
        }
    },

    /**
     * Создание таблицы для отображения групп составного параметра
     */
    createCompositeTable: function(param) {
        const table = $('<table>')
            .addClass('table table-bordered table-sm mb-3')
            .attr('data-param-id', param.id);

        // Создаем заголовок таблицы
        const thead = this.createTableHeader(param);
        table.append(thead);

        // Создаем тело таблицы (контейнер для групп)
        const tbody = this.createGroupsContainer(param);
        table.append(tbody);

        return table;
    },

    /**
     * Создание заголовка таблицы с названиями полей
     */
    createTableHeader: function(param) {
        const thead = $('<thead>').addClass('table-light');
        const headerRow = $('<tr>');

        // Добавляем колонки для каждого поля
        const fields = this.state.fieldTemplates.get(param.id) || [];
        fields.forEach(field => {
            const th = $('<th>')
                .text(field.name)
                .addClass('text-center align-middle small')
                .attr('data-field-id', field.id);
            headerRow.append(th);
        });

        // Добавляем колонку "Действия"
        const actionsHeader = $('<th>')
            .text('Действия')
            .attr('width', '80')
            .addClass('text-center align-middle small');
        headerRow.append(actionsHeader);

        thead.append(headerRow);
        return thead;
    },

    /**
     * Создание сообщения для пустого составного параметра
     */
    createEmptyCompositeMessage: function(param) {
        return $('<div>')
            .addClass('alert alert-info')
            .html(`
                <i class="fas fa-info-circle me-2"></i>
                Составной параметр "${param.name}" не содержит полей для заполнения.
            `);
    },

    /**
     * Кэширование шаблона полей
     */
    cacheFieldTemplate: function(param) {
        if (!this.state.fieldTemplates.has(param.id)) {
            this.state.fieldTemplates.set(param.id, param.composite_fields || []);
        }
    },

    /**
     * Создание упрощенного заголовка составного параметра (только название и счетчик)
     */
    createCompositeHeader: function(param) {
        const header = $('<div>')
            .addClass('d-flex justify-content-between align-items-center mb-2');

        // Название параметра
        const title = $('<h6>')
            .addClass('mb-0 fw-bold')
            .html(`<i class="fas fa-layer-group me-2"></i>${param.name}`);

        // Счетчик групп
        const counter = $('<div>')
            .addClass('composite-counter')
            .attr('data-param-id', param.id)
            .html('<small class="text-secondary">Групп: <span class="count">0</span></small>');

        header.append(title, counter);
        return header;
    },

    /**
     * Создание контейнера для групп (tbody таблицы)
     */
    createGroupsContainer: function(param) {
        return $('<tbody>')
            .addClass('composite-groups-container')
            .attr('data-param-id', param.id);
    },

    /**
     * Создание кнопки добавления группы (адаптированная под таблицу)
     */
    createAddGroupButton: function(param) {
        const self = this;

        return $('<button>')
            .addClass('btn btn-outline-primary btn-sm w-100 mt-2')
            .attr({
                'type': 'button',
                'data-param-id': param.id,
                'data-action': 'add-group' // специфичный атрибут
            })
            .html('<i class="fas fa-plus me-1" style="pointer-events: none;"></i>Добавить');
    },

    /**
     * Загрузка существующих групп или создание пустой группы по умолчанию
     */
    loadExistingGroupsOrCreateEmpty: function(param, container) {
        try {
            const terminalData = this.core.getTerminalData();
            const compositeData = terminalData.compositeParameters?.[param.id];

            let hasGroups = false;

            if (compositeData) {
                // Загружаем только НЕ удаленные группы
                Object.entries(compositeData).forEach(([groupId, groupData]) => {
                    // Игнорируем удаленные группы (включая новые удаленные)
                    if (groupData.is_deleted) {
                        return;
                    }

                    this.createExistingGroupRow(param, container, groupId, groupData);
                    hasGroups = true;
                });
            }

            // Проверяем, есть ли уже строки в контейнере (защита от дублирования)
            const existingRows = container.find('.composite-parameter-group').length;

            // Если нет групп И нет строк в DOM, создаем пустую по умолчанию
            if (!hasGroups && existingRows === 0) {
                this.addNewGroupRowDirect(param, container);
            }

            // Обновляем счетчик с небольшой задержкой
            setTimeout(() => {
                this.updateGroupsCount(param.id);
            }, 10);

        } catch (error) {
            console.error('Ошибка при загрузке существующих групп:', error, param);
        }
    },

    /**
     * Проверка, содержит ли группа данные
     */
    hasGroupData: function(groupData) {
        try {
            if (!groupData || !groupData.field_values) {
                return false;
            }

            // Проверяем все поля в группе
            const fieldValues = groupData.field_values;

            for (const fieldId in fieldValues) {
                const value = fieldValues[fieldId];

                // Считаем группу заполненной, если хотя бы одно поле имеет значимое значение
                if (value !== null &&
                    value !== undefined &&
                    value !== '' &&
                    String(value).trim() !== '') {
                    return true;
                }
            }

            return false;

        } catch (error) {
            console.error('Ошибка при проверке данных группы:', error);
            return false; // В случае ошибки считаем группу пустой
        }
    },

    /**
     * Проверка, является ли группа пустой в DOM
     */
    isGroupEmptyInDOM: function(paramId, groupId) {
        try {
            const $group = $(`.composite-parameter-group[data-param-id="${paramId}"][data-group-id="${groupId}"]`);

            if (!$group.length) {
                return true; // Если группы нет в DOM, считаем её пустой
            }

            // Проверяем все поля ввода в группе
            const $inputs = $group.find('input, select, textarea');

            for (let i = 0; i < $inputs.length; i++) {
                const value = $($inputs[i]).val();

                if (value !== null &&
                    value !== undefined &&
                    value !== '' &&
                    String(value).trim() !== '') {
                    return false; // Найдено заполненное поле
                }
            }

            return true; // Все поля пустые

        } catch (error) {
            console.error('Ошибка при проверке DOM группы:', error);
            return true;
        }
    },

    /**
     * Очистка удаленных И пустых новых групп
     */
    cleanupDeletedAndEmptyNewGroups: function() {
        try {
            const terminalData = this.core.getTerminalData();

            if (!terminalData.compositeParameters) {
                return;
            }

            let cleanedCount = 0;
            let emptyCount = 0;

            // Проходим по всем параметрам
            Object.keys(terminalData.compositeParameters).forEach(paramId => {
                const groups = terminalData.compositeParameters[paramId];

                // Проходим по всем группам параметра
                Object.keys(groups).forEach(groupId => {
                    const groupData = groups[groupId];

                    // Удаляем новые группы, которые помечены как удаленные
                    if (groupData.is_new && groupData.is_deleted) {
                        delete terminalData.compositeParameters[paramId][groupId];
                        cleanedCount++;
                        return;
                    }

                    // Удаляем новые группы, которые пустые
                    if (groupData.is_new && !this.hasGroupData(groupData)) {

                        // Дополнительно проверяем DOM, чтобы убедиться
                        if (this.isGroupEmptyInDOM(paramId, groupId)) {
                            delete terminalData.compositeParameters[paramId][groupId];

                            // Также удаляем из реестра если есть
                            this.unregisterGroup(paramId, groupId);

                            // Удаляем из DOM
                            const $domGroup = $(`.composite-parameter-group[data-param-id="${paramId}"][data-group-id="${groupId}"]`);
                            if ($domGroup.length) {
                                $domGroup.remove();
                            }

                            emptyCount++;
                        }
                    }
                });

                // Если параметр стал пустым, удаляем его тоже
                if (Object.keys(terminalData.compositeParameters[paramId]).length === 0) {
                    delete terminalData.compositeParameters[paramId];
                }
            });

            // Обновляем счетчики для всех параметров
            $('.composite-counter').each((index, element) => {
                const paramId = $(element).data('param-id');
                if (paramId) {
                    this.updateGroupsCount(paramId);
                }
            });

        } catch (error) {
            console.error('Ошибка при тихой очистке удаленных и пустых новых групп:', error);
        }
    },

    /**
     * Получение названия параметра по ID
     */
    getParameterName: function(paramId) {
        try {
            // Ищем название параметра в DOM
            const $paramGroup = $(`.parameter-group[data-param-id="${paramId}"]`);
            if ($paramGroup.length) {
                const $header = $paramGroup.find('.parameter-header span').first();
                if ($header.length) {
                    return $header.text().trim();
                }
            }

            // Если не нашли в DOM, ищем в данных параметров
            const parametersData = $('#parameters-container').data('parameters') || [];
            const param = this.findParameterInData(parametersData, paramId);

            return param ? param.name : `Параметр ${paramId}`;

        } catch (error) {
            console.error('Ошибка при получении названия параметра:', error);
            return `Параметр ${paramId}`;
        }
    },

    /**
     * Полная очистка составных параметров (для сброса)
     */
    resetCompositeParameters: function() {
        try {
            // Очищаем реестр групп
            this.state.compositeGroups.clear();

            // Очищаем кэш шаблонов
            this.state.fieldTemplates.clear();

            // Сбрасываем счетчик
            this.state.nextGroupId = 1000;

            // Очищаем данные из terminalData
            const terminalData = this.core.getTerminalData();
            if (terminalData.compositeParameters) {
                // Используем delete для полной очистки
                delete terminalData.compositeParameters;
                // Создаем новый пустой объект
                terminalData.compositeParameters = {};
            }

        } catch (error) {
            console.error('Ошибка при полной очистке составных параметров:', error);
        }
    },

    /**
     * Создание и добавление новой строки группы (прямой метод с передачей объекта param)
     */
    addNewGroupRowDirect: function(param, container) {
        try {
            // Создаем новую строку группы
            const newGroupId = `new_${Date.now()}_${this.state.nextGroupId++}`;

            const row = this.createGroupRow(param, newGroupId, true);
            container.append(row);

            // Регистрируем новую группу
            this.registerGroup(param.id, newGroupId, {
                element: row,
                isNew: true,
                terminalParameterId: null
            });

            // Обновляем данные
            this.updateTerminalData(param.id, newGroupId, {}, true);

            // Обновляем счетчик после добавления в DOM
            setTimeout(() => {
                this.updateGroupsCount(param.id);
            }, 10);

            // Анимация появления (только если это не первая группа при загрузке)
            if (container.find('.composite-parameter-group').length > 1) {
                row.hide().slideDown(300);
            }

        } catch (error) {
            console.error('Ошибка при создании новой строки группы:', error);
        }
    },

    // =================================================================
    // УПРАВЛЕНИЕ ГРУППАМИ
    // =================================================================

    /**
     * Создание строки таблицы для существующей группы
     */
    createExistingGroupRow: function(param, container, groupId, groupData) {
        try {
            const row = this.createGroupRow(param, groupId, false);

            // Заполняем поля данными
            this.populateGroupRowFields(row, param, groupData.field_values || {});

            // Добавляем в контейнер
            container.append(row);

            // Регистрируем группу
            this.registerGroup(param.id, groupId, {
                element: row,
                isNew: false,
                terminalParameterId: groupData.terminal_parameter_id
            });

        } catch (error) {
            console.error('Ошибка при создании существующей строки группы:', error, {param, groupId, groupData});
        }
    },

    /**
     * Добавление новой строки группы в таблицу (для внешних вызовов)
     */
    addNewGroup: function(paramId) {
        try {
            // Получаем данные параметра из контейнера параметров
            const parametersData = $('#parameters-container').data('parameters') || [];
            const param = this.findParameterInData(parametersData, paramId);

            if (!param) {
                throw new Error(`Не найдены данные параметра ${paramId}`);
            }

            // Находим tbody таблицы
            const container = $(`.composite-groups-container[data-param-id="${paramId}"]`);

            if (container.length) {
                this.addNewGroupRowDirect(param, container);
            } else {
                throw new Error(`Не найден контейнер для параметра ${paramId}`);
            }

        } catch (error) {
            console.error('Ошибка при добавлении новой группы:', error);
            TerminalSystem.utils?.showToast?.('Ошибка при добавлении новой группы', false);
        }
    },

    /**
     * Поиск параметра в данных по ID (рекурсивно)
     */
    findParameterInData: function(parametersData, paramId) {
        for (const param of parametersData) {
            if (param.id == paramId) {
                return param;
            }
            if (param.children && param.children.length > 0) {
                const found = this.findParameterInData(param.children, paramId);
                if (found) return found;
            }
        }
        return null;
    },

    /**
     * Удаление строки группы из таблицы
     */
    deleteGroup: function(paramId, groupId, rowElement) {
        try {

            const groupInfo = this.getGroupInfo(paramId, groupId);

            if (!groupInfo) {
                console.warn(`Группа ${groupId} не найдена в реестре (возможно, уже удалена)`);
                return;
            }

            // Проверяем, не удаляется ли уже группа
            if (groupInfo.isDeleting) {
                return;
            }

            // Помечаем как удаляющуюся
            groupInfo.isDeleting = true;

            // Для новых групп - полностью удаляем из данных терминала
            if (groupInfo.isNew) {

                // Полностью удаляем из terminalData.compositeParameters
                this.completelyRemoveNewGroup(paramId, groupId);

                // Удаляем из реестра
                this.unregisterGroup(paramId, groupId);

                // Удаляем из DOM с анимацией
                rowElement.slideUp(300, () => {
                    rowElement.remove();
                    this.updateGroupsCount(paramId);
                });
            } else {

                // Для существующих групп помечаем как удаленные (для отправки на сервер)
                this.markGroupAsDeleted(paramId, groupId, rowElement);
                this.updateGroupsCount(paramId);
            }

        } catch (error) {
            console.error('Ошибка при удалении строки группы:', error);
        }
    },

    /**
     * Полное удаление новой группы из данных терминала
     */
    completelyRemoveNewGroup: function(paramId, groupId) {
        try {
            const terminalData = this.core.getTerminalData();

            if (terminalData.compositeParameters &&
                terminalData.compositeParameters[paramId] &&
                terminalData.compositeParameters[paramId][groupId]) {

                // Используем delete для полного удаления свойства
                delete terminalData.compositeParameters[paramId][groupId];

                // Если больше нет групп в параметре, удаляем и сам параметр
                if (Object.keys(terminalData.compositeParameters[paramId]).length === 0) {
                    delete terminalData.compositeParameters[paramId];
                }
            }
        } catch (error) {
            console.error('Ошибка при полном удалении новой группы:', error);
        }
    },

    // =================================================================
    // СОЗДАНИЕ ЭЛЕМЕНТОВ ГРУППЫ
    // =================================================================

    /**
     * Создание строки таблицы для группы составного параметра
     */
    createGroupRow: function(param, groupId, isNew = false) {
        const row = $('<tr>')
            .addClass('composite-parameter-group')
            .attr({
                'data-param-id': param.id,
                'data-group-id': groupId,
                'data-is-new': isNew
            });

        // Создаем ячейки для каждого поля
        const fields = this.state.fieldTemplates.get(param.id) || [];
        fields.forEach(field => {
            const cell = this.createFieldCell(param, groupId, field);
            row.append(cell);
        });

        // Добавляем ячейку с кнопкой удаления
        const actionsCell = this.createActionsCell(param.id, groupId);
        row.append(actionsCell);

        return row;
    },

    /**
     * Создание ячейки таблицы с полем ввода
     */
    createFieldCell: function(param, groupId, field) {
        const cell = $('<td>')
            .addClass('align-middle text-center')
            .attr('data-field-id', field.id);

        // Создаем элемент ввода в зависимости от типа поля
        const inputElement = this.createFieldInputForTable(param, groupId, field);
        cell.append(inputElement);

        return cell;
    },

    /**
     * Создание элемента ввода для ячейки таблицы (компактная версия)
     */
    createFieldInputForTable: function(param, groupId, field) {
        const self = this;

        switch (field.field_type) {
            case 'text':
                return $('<input>')
                    .addClass('form-control form-control-sm text-center')
                    .attr({
                        type: 'text',
                        'data-param-id': param.id,
                        'data-group-id': groupId,
                        'data-field-id': field.id
                    })
                    .on('input', function() {
                        self.onFieldValueChange(param.id, groupId, field.id, $(this).val());
                    });

            case 'number':
                return $('<input>')
                    .addClass('form-control form-control-sm text-center')
                    .attr({
                        type: 'number',
                        'data-param-id': param.id,
                        'data-group-id': groupId,
                        'data-field-id': field.id
                    })
                    .on('input', function() {
                        self.onFieldValueChange(param.id, groupId, field.id, $(this).val());
                    });

            case 'select':
                const select = $('<select>')
                    .addClass('form-select form-select-sm text-center')
                    .attr({
                        'data-param-id': param.id,
                        'data-group-id': groupId,
                        'data-field-id': field.id
                    })
                    .on('change', function() {
                        self.onFieldValueChange(param.id, groupId, field.id, $(this).val());
                    });

                // Добавляем пустую опцию
                select.append($('<option>').val('').text('Выберите...'));

                // Добавляем опции из связанного параметра
                if (field.values && field.values.length > 0) {
                    field.values.forEach(valueOption => {
                        const option = $('<option>')
                            .val(valueOption.value)
                            .text(valueOption.value);
                        select.append(option);
                    });
                }

                return select;

            default:
                console.warn(`Неизвестный тип поля: ${field.field_type}`);
                return $('<input>')
                    .addClass('form-control form-control-sm text-center')
                    .attr({
                        type: 'text',
                        placeholder: field.name,
                        'data-param-id': param.id,
                        'data-group-id': groupId,
                        'data-field-id': field.id
                    })
                    .on('input', function() {
                        self.onFieldValueChange(param.id, groupId, field.id, $(this).val());
                    });
        }
    },

    /**
     * Создание ячейки с кнопками действий (удаление группы)
     */
    createActionsCell: function(paramId, groupId) {
        const cell = $('<td>')
            .addClass('text-center align-middle')
            .attr('width', '80');

        const deleteBtn = this.createGroupDeleteButtonForTable(paramId, groupId);
        cell.append(deleteBtn);

        return cell;
    },

    /**
     * Создание компактной кнопки удаления для таблицы
     */
    createGroupDeleteButtonForTable: function(paramId, groupId) {
        return $('<button>')
            .addClass('btn btn-outline-danger btn-sm')
            .attr({
                'type': 'button',
                'title': 'Удалить группу',
                'data-param-id': paramId,
                'data-group-id': groupId,
                'data-action': 'delete-group' // специфичный атрибут
            })
            .html('<i class="fas fa-trash-alt" style="pointer-events: none;"></i>');
    },

    /**
     * Подтверждение удаления группы
     */
    confirmGroupDeletion: function(paramId, groupId, groupElement) {
        const self = this;

        // Используем SweetAlert если доступен, иначе обычный confirm
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'Удалить группу?',
                text: 'Это действие нельзя отменить',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Да, удалить',
                cancelButtonText: 'Отмена'
            }).then((result) => {
                if (result.isConfirmed) {
                    self.deleteGroup(paramId, groupId, groupElement);
                }
            });
        } else {
            if (confirm('Удалить группу? Это действие нельзя отменить.')) {
                self.deleteGroup(paramId, groupId, groupElement);
            }
        }
    },

    // =================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ И ОБНОВЛЕНИЕ ДАННЫХ
    // =================================================================

    /**
     * Обработчик изменения значения поля в таблице
     */
    onFieldValueChange: function(paramId, groupId, fieldId, value) {
        try {
            // Обновляем данные терминала
            this.updateFieldValue(paramId, groupId, fieldId, value);

            // Помечаем как измененное
            TerminalSystem.data.hasUnsavedChanges = true;

            // Визуально помечаем строку как измененную (если это новая группа)
            const row = $(`.composite-parameter-group[data-param-id="${paramId}"][data-group-id="${groupId}"]`);
            if (row.data('is-new')) {
                // Добавляем индикатор изменения для новых групп
                if (!row.hasClass('table-info')) {
                    row.addClass('table-info');
                }
            } else {
                // Для существующих групп добавляем другой индикатор
                if (!row.hasClass('table-warning')) {
                    row.addClass('table-warning');
                }
            }

        } catch (error) {
            console.error('Ошибка при обновлении значения поля:', error);
        }
    },

    /**
     * Удаление пустых групп (строк без данных) перед сохранением
     */
    removeEmptyGroups: function(paramId) {
        try {
            const container = $(`.composite-groups-container[data-param-id="${paramId}"]`);
            const rows = container.find('.composite-parameter-group');

            rows.each(function() {
                const $row = $(this);
                const groupId = $row.data('group-id');
                const isNew = $row.data('is-new');

                // Проверяем только новые группы
                if (isNew) {
                    let hasData = false;

                    // Проверяем все поля в строке
                    $row.find('input, select').each(function() {
                        const value = $(this).val();
                        if (value && value.trim() !== '') {
                            hasData = true;
                            return false; // break из each
                        }
                    });

                    // Если нет данных, удаляем группу
                    if (!hasData) {
                        this.unregisterGroup(paramId, groupId);
                        $row.remove();
                    }
                }
            }.bind(this));

            this.updateGroupsCount(paramId);

        } catch (error) {
            console.error('Ошибка при удалении пустых групп:', error);
        }
    },

    /**
     * Обновление значения поля в модели данных
     */
    updateFieldValue: function(paramId, groupId, fieldId, value) {
        const terminalData = this.core.getTerminalData();

        // Инициализируем структуру если необходимо
        if (!terminalData.compositeParameters) {
            terminalData.compositeParameters = {};
        }
        if (!terminalData.compositeParameters[paramId]) {
            terminalData.compositeParameters[paramId] = {};
        }
        if (!terminalData.compositeParameters[paramId][groupId]) {
            terminalData.compositeParameters[paramId][groupId] = {
                field_values: {},
                modified: false
            };
        }

        // Обновляем значение
        terminalData.compositeParameters[paramId][groupId].field_values[fieldId] = value;
        terminalData.compositeParameters[paramId][groupId].modified = true;
    },

    /**
     * Заполнение полей строки группы сохраненными данными
     */
    populateGroupRowFields: function(row, param, fieldValues) {
        try {
            Object.entries(fieldValues).forEach(([fieldId, value]) => {
                // Находим ячейку, а потом input/select внутри неё
                const cell = row.find(`td[data-field-id="${fieldId}"]`);
                if (cell.length) {
                    const fieldElement = cell.find('input, select');
                    if (fieldElement.length) {
                        fieldElement.val(value);
                    }
                }
            });
        } catch (error) {
            console.error('Ошибка при заполнении полей строки группы:', error);
        }
    },

    /**
     * Обновление данных терминала
     */
    updateTerminalData: function(paramId, groupId, fieldValues, isNew = false) {
        const terminalData = this.core.getTerminalData();

        if (!terminalData.compositeParameters) {
            terminalData.compositeParameters = {};
        }
        if (!terminalData.compositeParameters[paramId]) {
            terminalData.compositeParameters[paramId] = {};
        }

        terminalData.compositeParameters[paramId][groupId] = {
            field_values: fieldValues || {},
            is_new: isNew,
            modified: true
        };
    },

    /**
     * Пометка строки группы как удаленной
     */
    markGroupAsDeleted: function(paramId, groupId, rowElement) {
        const terminalData = this.core.getTerminalData();

        if (terminalData.compositeParameters?.[paramId]?.[groupId]) {
            terminalData.compositeParameters[paramId][groupId].is_deleted = true;
        }

        // Визуально скрываем строку и помечаем как удаленную
        rowElement.addClass('table-secondary opacity-50 text-decoration-line-through');

        // Дизейблим все поля в строке
        rowElement.find('input, select').prop('disabled', true);

        // Меняем кнопку удаления на индикатор удаления
        const deleteBtn = rowElement.find('.btn-outline-danger');
        deleteBtn.removeClass('btn-outline-danger')
               .addClass('btn-secondary')
               .prop('disabled', true)
               .html('<i class="fas fa-times"></i>')
               .attr('title', 'Удалено');

        // Обновляем в реестре
        const groupInfo = this.getGroupInfo(paramId, groupId);
        if (groupInfo) {
            groupInfo.isDeleted = true;
        }
    },

    // =================================================================
    // УПРАВЛЕНИЕ РЕЕСТРОМ ГРУПП
    // =================================================================

    /**
     * Регистрация группы в реестре
     */
    registerGroup: function(paramId, groupId, groupInfo) {

        if (!this.state.compositeGroups.has(paramId)) {
            this.state.compositeGroups.set(paramId, new Map());
        }

        // Инициализируем флаг удаления
        groupInfo.isDeleting = false;

        this.state.compositeGroups.get(paramId).set(groupId, groupInfo);

        // Проверяем что группа добавилась
        const registered = this.state.compositeGroups.get(paramId).has(groupId);
    },

    /**
     * Удаление группы из реестра
     */
    unregisterGroup: function(paramId, groupId) {
        const paramGroups = this.state.compositeGroups.get(paramId);
        if (paramGroups) {
            const existed = paramGroups.has(groupId);
            paramGroups.delete(groupId);
        }
    },

    /**
     * Получение информации о группе
     */
    getGroupInfo: function(paramId, groupId) {
        const paramGroups = this.state.compositeGroups.get(paramId);
        if (!paramGroups) {
            return null;
        }

        const groupInfo = paramGroups.get(groupId);

        return groupInfo;
    },

    /**
     * Обновление счетчика групп (считаем видимые строки)
     */
    updateGroupsCount: function(paramId) {
        try {
            const container = $(`.composite-groups-container[data-param-id="${paramId}"]`);

            // Считаем только видимые и не удаленные строки
            const visibleGroups = container.find('.composite-parameter-group:visible')
                                        .not('.table-secondary').length;

            const counter = $(`.composite-counter[data-param-id="${paramId}"] .count`);
            counter.text(visibleGroups);

        } catch (error) {
            console.error('Ошибка при обновлении счетчика групп:', error);
        }
    },

    // =================================================================
    // УТИЛИТЫ И ДИАГНОСТИКА
    // =================================================================

    /**
     * Получение статистики составных параметров
     */
    getStats: function() {
        return {
            isInitialized: this.state.isInitialized,
            totalParameters: this.state.compositeGroups.size,
            totalGroups: Array.from(this.state.compositeGroups.values())
                .reduce((sum, paramGroups) => sum + paramGroups.size, 0),
            cachedTemplates: this.state.fieldTemplates.size,
            nextGroupId: this.state.nextGroupId
        };
    },

    /**
     * Сброс модуля (обновленный для таблиц)
     */
    reset: function() {
        try {
            // Очищаем DOM элементы таблиц
            $('.composite-parameter-container, .composite-parameter-group').remove();

            // Сбрасываем состояние
            this.state = {
                isInitialized: false,
                compositeGroups: new Map(),
                fieldTemplates: new Map(),
                nextGroupId: 1000
            };

            console.log('✅ CompositeParameters модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе CompositeParameters:', error);
        }
    },

    /**
     * Валидация состояния модуля (обновленная для таблиц)
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('CompositeParameters модуль не инициализирован');
        }

        try {
            this.validateDependencies();
        } catch (error) {
            issues.push(`Проблема с зависимостями: ${error.message}`);
        }

        // Проверяем соответствие DOM и реестра для таблиц
        $('.composite-parameter-group').each((index, element) => {
            const $row = $(element);
            const paramId = $row.data('param-id');
            const groupId = $row.data('group-id');

            if (!this.getGroupInfo(paramId, groupId)) {
                issues.push(`Строка группы ${groupId} параметра ${paramId} найдена в DOM, но не зарегистрирована`);
            }
        });

        // Проверяем, что для каждой таблицы есть заголовок
        $('.composite-groups-container').each((index, element) => {
            const $container = $(element);
            const paramId = $container.data('param-id');
            const $table = $container.closest('table');

            if (!$table.find('thead').length) {
                issues.push(`Таблица для параметра ${paramId} не имеет заголовка`);
            }
        });

        return issues;
    },

    /**
     * Получение статистики таблиц составных параметров
     */
    getTableStats: function() {
        const stats = {
            totalTables: $('.composite-parameter-container table').length,
            totalRows: $('.composite-parameter-group').length,
            newRows: $('.composite-parameter-group[data-is-new="true"]').length,
            deletedRows: $('.composite-parameter-group.table-secondary').length,
            modifiedRows: $('.composite-parameter-group.table-warning, .composite-parameter-group.table-info').length
        };

        return {
            ...this.getStats(),
            tableStats: stats
        };
    }
};
