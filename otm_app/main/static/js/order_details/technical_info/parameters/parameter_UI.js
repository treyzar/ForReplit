/**
 * ParameterUI.js - UI элементы параметров
 * Содержит функции для создания всех UI элементов: радиокнопки, поля ввода, кнопки и др.
 */

TerminalSystem.ParameterUI = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модуля UI
     */
    state: {
        isInitialized: false,
        createdElementsCount: 0
    },

    /**
     * Инициализация модуля UI
     */
    init: function() {
        if (this.state.isInitialized) {
            return false;
        }

        try {
            // Проверяем наличие Parameter
            if (!TerminalSystem.Parameter) {
                throw new Error('Parameter не найден. Убедитесь, что он загружен первым');
            }

            this.state.isInitialized = true;
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации ParameterUI:', error);
            return false;
        }
    },

    /**
     * Получение ссылки на ядро (для удобства)
     */
    get core() {
        return TerminalSystem.Parameter;
    },

    // =================================================================
    // СОЗДАНИЕ РАДИОКНОПОК
    // =================================================================

    /**
     * Создание радиокнопки с лейблом
     * @param {Object} options - Параметры создания радиокнопки
     * @returns {jQuery} - DOM элемент радиокнопки с лейблом
     */
    createRadioButton: function(options) {
        try {
            const config = this.validateRadioOptions(options);

            // ✅ ИСПРАВЛЕНИЕ: Создаем ID один раз
            const elementId = this.createRadioElementId(config);

            const label = this.createRadioLabel(config, elementId);
            const radio = this.createRadioInput(config, elementId);

            // Устанавливаем состояние
            if (config.isSelected) {
                radio.prop('checked', true);
            }

            label.append(radio, config.text);

            // Увеличиваем счетчик созданных элементов
            this.state.createdElementsCount++;

            return label;

        } catch (error) {
            console.error('Ошибка при создании радиокнопки:', error, options);
            return this.createErrorButton('Ошибка создания радиокнопки');
        }
    },

    /**
     * Валидация параметров радиокнопки
     */
    validateRadioOptions: function(options) {
        const {
            groupName,
            paramId,
            rootParamId,
            value,
            valueId,
            text,
            isSelected = false,
            isCustomOption = false,
            paramType = 'select',
            context = '',
            additionalData = {}
        } = options;

        // Проверяем обязательные параметры
        if (!groupName) throw new Error('groupName обязателен');
        if (!paramId) throw new Error('paramId обязателен');
        if (!rootParamId) throw new Error('rootParamId обязателен');
        if (value === undefined || value === null) throw new Error('value обязателен');
        if (!text) throw new Error('text обязателен');

        return {
            groupName,
            paramId,
            rootParamId,
            value,
            valueId,
            text,
            isSelected,
            isCustomOption,
            paramType,
            context,
            additionalData
        };
    },

    /**
     * Создание лейбла для радиокнопки
     */
    createRadioLabel: function(config, elementId) {
        return $('<label>')
            .addClass(`btn btn-outline-secondary${config.isSelected ? ' active' : ''}`)
            .attr('for', elementId); // ✅ Используем переданный ID
    },

    /**
     * Создание input элемента радиокнопки
     */
    createRadioInput: function(config, elementId) {
        const radio = $('<input>')
            .attr({
                type: 'radio',
                name: config.groupName,
                value: config.value,
                id: elementId, // ✅ Используем переданный ID
                'data-param-id': config.paramId,
                'data-root-param-id': config.rootParamId,
                'data-param-type': config.paramType,
                'data-value-id': config.valueId
            })
            .addClass('btn-check parameter-radio');

        // Добавляем дополнительные data-атрибуты
        if (config.isCustomOption) {
            radio.attr('data-is-custom-option', true);
        }

        if (config.context) {
            radio.attr('data-context', config.context);
        }

        // Добавляем любые дополнительные атрибуты
        Object.entries(config.additionalData).forEach(([key, value]) => {
            radio.attr(`data-${key}`, value);
        });

        return radio;
    },

    /**
     * Создание ID для радиокнопки
     */
    createRadioElementId: function(config) {
        return this.core.createRadioId(config.groupName, config.paramId, config.value, config.context);
    },

    /**
     * Создание кнопки с ошибкой
     */
    createErrorButton: function(errorText) {
        return $('<div>')
            .addClass('btn btn-outline-danger disabled')
            .text(errorText)
            .attr('title', 'Ошибка создания элемента');
    },

    // =================================================================
    // СОЗДАНИЕ ПОЛЕЙ ВВОДА
    // =================================================================

    /**
     * Создание поля пользовательского ввода
     * @param {Object} options - Параметры создания поля ввода
     * @returns {jQuery} - DOM элемент поля ввода
     */
    createCustomInputField: function(options) {
        try {
            const config = this.validateInputOptions(options);

            const inputGroup = this.createInputGroup(config);
            const inputIcon = this.createInputIcon();
            const input = this.createInputElement(config);

            // Устанавливаем начальное значение
            if (config.initialValue) {
                input.val(config.initialValue);
            }

            // Добавляем обработчик события ввода
            this.attachInputHandler(input, config);

            inputGroup.append(inputIcon, input);

            // Увеличиваем счетчик созданных элементов
            this.state.createdElementsCount++;

            return inputGroup;

        } catch (error) {
            console.error('Ошибка при создании поля ввода:', error, options);
            return this.createErrorInput('Ошибка создания поля ввода');
        }
    },

    /**
     * Валидация параметров поля ввода
     */
    validateInputOptions: function(options) {
        const {
            paramId,
            rootParamId,
            level = 0,
            context = '',
            valueId,
            initialValue = '',
            placeholder = 'Введите своё значение',
            inputType = 'text'
        } = options;

        // Проверяем обязательные параметры
        if (!paramId) throw new Error('paramId обязателен');

        return {
            paramId,
            rootParamId,
            level,
            context,
            valueId,
            initialValue,
            placeholder,
            inputType
        };
    },

    /**
     * Создание контейнера для поля ввода
     */
    createInputGroup: function(config) {
        const uniqueInputId = `custom-input-${config.paramId}-${config.rootParamId || 'root'}-${config.level}-${config.context || 'default'}`;

        return $('<div>')
            .addClass('custom-value-input input-group mb-2 mt-2')
            .attr('id', uniqueInputId);
    },

    /**
     * Создание иконки для поля ввода
     */
    createInputIcon: function() {
        return $('<span>')
            .addClass('input-group-text bg-light border-end-0')
            .html('<i class="fas fa-keyboard text-secondary"></i>');
    },

    /**
     * Создание элемента input
     */
    createInputElement: function(config) {
        const uniqueInputId = `custom-input-${config.paramId}-${config.rootParamId || 'root'}-${config.level}-${config.context || 'default'}`;

        return $('<input>')
            .attr({
                type: config.inputType,
                placeholder: config.placeholder,
                'data-param-id': config.paramId,
                'data-root-param-id': config.rootParamId,
                'data-level': config.level,
                'data-context': config.context,
                'data-value-id': config.valueId,
                'data-input-group-id': uniqueInputId
            })
            .addClass('form-control border-start-0 custom-value-input');
    },

    /**
     * Добавление обработчика для поля ввода
     */
    attachInputHandler: function(input, config) {
        const self = this;

        input.on('input', function() {
            try {
                // Проверяем, что ParameterDataModel загружен
                if (TerminalSystem.ParameterDataModel && TerminalSystem.ParameterDataModel.updateParameterValue) {
                    TerminalSystem.ParameterDataModel.updateParameterValue(
                        config.paramId,
                        null,
                        true,
                        $(this).val(),
                        config.valueId,
                        true
                    );
                } else {
                    // Fallback если модель данных еще не загружена
                    console.warn('ParameterDataModel не загружен, обновление значения отложено');
                }
            } catch (error) {
                console.error('Ошибка при обновлении значения поля ввода:', error);
            }
        });
    },

    /**
     * Создание поля ввода с ошибкой
     */
    createErrorInput: function(errorText) {
        return $('<div>')
            .addClass('input-group mb-2 mt-2')
            .append(
                $('<span>')
                    .addClass('input-group-text bg-danger text-white')
                    .html('<i class="fas fa-exclamation-triangle"></i>')
            )
            .append(
                $('<input>')
                    .addClass('form-control')
                    .attr({
                        type: 'text',
                        disabled: true,
                        placeholder: errorText
                    })
            );
    },

    // =================================================================
    // СОЗДАНИЕ КНОПОК И ДРУГИХ ЭЛЕМЕНТОВ
    // =================================================================

    /**
     * Создание кнопки добавления для составных параметров
     */
    createAddButton: function(paramId, onClick) {
        try {
            return $('<button>')
                .addClass('btn btn-sm btn-outline-secondary')
                .attr('type', 'button')
                .attr('data-param-id', paramId)
                .html('<i class="fas fa-plus me-1"></i>Добавить')
                .on('click', function(e) {
                    e.preventDefault();
                    if (typeof onClick === 'function') {
                        onClick(paramId, $(this));
                    }
                });
        } catch (error) {
            console.error('Ошибка при создании кнопки добавления:', error);
            return this.createErrorButton('Ошибка создания кнопки');
        }
    },

    /**
     * Создание кнопки удаления для составных параметров
     */
    createDeleteButton: function(onClick, tooltip = 'Удалить') {
        try {
            return $('<button>')
                .addClass('btn btn-sm btn-outline-danger')
                .attr('type', 'button')
                .html('<i class="fas fa-trash-alt"></i>')
                .attr({
                    'data-bs-toggle': 'tooltip',
                    'data-bs-placement': 'top',
                    'title': tooltip
                })
                .on('click', function(e) {
                    e.preventDefault();
                    if (typeof onClick === 'function') {
                        onClick($(this));
                    }
                });
        } catch (error) {
            console.error('Ошибка при создании кнопки удаления:', error);
            return this.createErrorButton('Ошибка создания кнопки');
        }
    },

    /**
     * Создание заголовка для группы параметров
     */
    createParameterGroupHeader: function(param, level = 0) {
        try {
            const headerDiv = $('<div>')
                .addClass('parameter-header d-flex align-items-center cursor-pointer p-2 rounded')
                .addClass(level === 0 ? 'bg-light border-bottom' : '');

            const toggleIcon = $('<i>').addClass('fas fa-chevron-down me-2 text-secondary');
            const headerText = $('<span>')
                .addClass(level === 0 ? 'fw-bold' : '')
                .text(param.name);

            headerDiv.append(toggleIcon, headerText);
            return { headerDiv, toggleIcon };

        } catch (error) {
            console.error('Ошибка при создании заголовка группы:', error, param);
            return {
                headerDiv: this.core.createErrorElement(param, 'Ошибка создания заголовка'),
                toggleIcon: null
            };
        }
    },

    /**
     * Создание контейнера для содержимого группы
     */
    createParameterContentContainer: function(level = 0) {
        const contentDiv = $('<div>').addClass('parameter-content mt-2 ms-4');

        if (level > 0) {
            contentDiv.addClass('border-start border-secondary-subtle ps-3');
        }

        // Все параметры изначально раскрыты
        contentDiv.show();

        return contentDiv;
    },

    /**
     * Создание счетчика элементов для составных параметров
     */
    createElementCounter: function(count) {
        return $('<small>')
            .addClass('text-muted composite-counter')
            .text(`Всего элементов: ${count}`);
    },

    // =================================================================
    // СТИЛИЗАЦИЯ И АНИМАЦИИ
    // =================================================================

    /**
     * Обновление стилей группы радиокнопок
     */
    updateRadioGroupStyles: function(groupName) {
        if (!groupName) return;

        $(`input[name="${groupName}"]`).each(function() {
            const $label = $(this).closest('label');
            $label.toggleClass('active', $(this).is(':checked'));
        });
    },

    /**
     * Анимация показа/скрытия элемента
     */
    animateToggle: function($element, show = true, duration = null) {
        const animationDuration = duration || this.core.CONFIG.ANIMATION_DURATION;

        if (show) {
            $element.slideDown(animationDuration);
        } else {
            $element.slideUp(animationDuration);
        }
    },

    /**
     * Добавление tooltip к элементу
     */
    addTooltip: function($element, text, placement = 'top') {
        try {
            $element.attr({
                'data-bs-toggle': 'tooltip',
                'data-bs-placement': placement,
                'title': text
            });

            // Инициализируем tooltip если Bootstrap доступен
            if (typeof bootstrap !== 'undefined' && bootstrap.Tooltip) {
                setTimeout(() => {
                    try {
                        new bootstrap.Tooltip($element[0]);
                    } catch (error) {
                        console.warn('Ошибка при инициализации tooltip:', error);
                    }
                }, 100);
            }
        } catch (error) {
            console.error('Ошибка при добавлении tooltip:', error);
        }
    },

    // =================================================================
    // УТИЛИТЫ И ДИАГНОСТИКА
    // =================================================================

    /**
     * Получение статистики созданных элементов
     */
    getStats: function() {
        return {
            isInitialized: this.state.isInitialized,
            createdElementsCount: this.state.createdElementsCount,
            activeRadioButtons: $('.parameter-radio').length,
            activeInputFields: $('.custom-value-input').length,
            activeParameterGroups: $('.parameter-group').length
        };
    },

    /**
     * Сброс модуля
     */
    reset: function() {
        try {
            // Удаляем все созданные элементы с data-атрибутами
            $('.parameter-radio, .custom-value-input, .parameter-group').remove();

            // Сбрасываем состояние
            this.state = {
                isInitialized: false,
                createdElementsCount: 0
            };

            console.log('✅ ParameterUI модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе ParameterUI:', error);
        }
    },

    /**
     * Валидация состояния модуля
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('ParameterUI модуль не инициализирован');
        }

        if (!this.core) {
            issues.push('Parameter недоступен');
        }

        // Проверяем, что созданные элементы корректны
        const radioButtons = $('.parameter-radio');
        radioButtons.each((index, element) => {
            const $radio = $(element);
            if (!$radio.data('param-id')) {
                issues.push(`Радиокнопка ${index} не имеет data-param-id`);
            }
        });

        return issues;
    }
};
