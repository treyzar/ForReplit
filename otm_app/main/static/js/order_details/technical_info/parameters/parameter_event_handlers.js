/**
 * ParameterEventHandlers.js - Обработчики событий параметров
 * Отвечает за настройку и обработку всех событий в системе параметров
 */

TerminalSystem.ParameterEventHandlers = {

    // =================================================================
    // СОСТОЯНИЕ И ИНИЦИАЛИЗАЦИЯ
    // =================================================================

    /**
     * Состояние модуля обработчиков событий
     */
    state: {
        isInitialized: false,
        activeHandlers: new Set(),      // Активные обработчики
        debounceTimers: new Map(),      // Таймеры для debounce
        eventStats: {
            radioClicks: 0,
            inputChanges: 0,
            compositeActions: 0,
            tabSwitches: 0
        }
    },

    /**
     * Конфигурация обработчиков
     */
    config: {
        debounceDelay: 300,              // Задержка для debounce (мс)
        inputDebounceDelay: 500,         // Задержка для полей ввода
        preventBubbling: true,           // Предотвращать всплытие событий
        validateOnChange: true           // Валидировать при изменениях
    },

    /**
     * Инициализация модуля обработчиков событий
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
            console.error('❌ Ошибка инициализации ParameterEventHandlers:', error);
            return false;
        }
    },

    /**
     * Проверка зависимостей
     */
    validateDependencies: function() {
        const requiredModules = ['Parameter', 'ParameterDataModel'];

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

    get dataModel() {
        return TerminalSystem.ParameterDataModel;
    },

    // =================================================================
    // ГЛАВНАЯ ФУНКЦИЯ УСТАНОВКИ ОБРАБОТЧИКОВ
    // =================================================================

    /**
     * Установка всех обработчиков событий для параметров
     */
    setup: function() {
        if (!this.state.isInitialized) {
            console.error('ParameterEventHandlers не инициализирован');
            return false;
        }

        try {
            // Проверяем наличие элементов
            const existingRadios = $('.parameter-radio');

            // Удаляем предыдущие обработчики для предотвращения дублирования
            this.removeExistingHandlers();

            // Устанавливаем обработчики для радиокнопок
            this.setupRadioButtonHandlers();

            // Устанавливаем обработчики для полей ввода
            this.setupInputFieldHandlers();

            // Устанавливаем обработчики для составных параметров
            this.setupCompositeParameterHandlers();

            // Устанавливаем обработчики для Bootstrap вкладок
            this.setupTabHandlers();

            // Устанавливаем глобальные обработчики
            this.setupGlobalHandlers();

            return true;

        } catch (error) {
            console.error('❌ Ошибка при установке обработчиков событий:', error);
            return false;
        }
    },

    /**
     * Удаление существующих обработчиков
     */
    removeExistingHandlers: function() {
        try {
            // Удаляем обработчики с помощью пространства имен
            $(document).off('.parameterHandlers');
            $('#parameters-container').off('.parameterHandlers');

            // Очищаем множество активных обработчиков
            this.state.activeHandlers.clear();

            // Очищаем таймеры debounce
            this.state.debounceTimers.forEach(timer => clearTimeout(timer));
            this.state.debounceTimers.clear();

        } catch (error) {
            console.error('Ошибка при удалении существующих обработчиков:', error);
        }
    },

    // =================================================================
    // ОБРАБОТЧИКИ ДЛЯ РАДИОКНОПОК
    // =================================================================

    /**
     * Установка обработчиков для радиокнопок параметров
     */
    setupRadioButtonHandlers: function() {
        const self = this;

        // Делегированный обработчик для всех радиокнопок параметров
        $(document).on('change.parameterHandlers', '.parameter-radio', function(e) {
            self.handleRadioButtonChange($(this), e);
        });

        // Дополнительный обработчик для клика (для UI обратной связи)
        $(document).on('click.parameterHandlers', '.parameter-radio', function(e) {
            self.handleRadioButtonClick($(this), e);
        });

        this.state.activeHandlers.add('radioButtons');
    },

    /**
     * Обработка изменения радиокнопки
     */
    handleRadioButtonChange: function($radio, event) {
        try {
            if (this.config.preventBubbling) {
                event.stopPropagation();
            }

            // Извлекаем данные из радиокнопки
            const radioData = this.extractRadioData($radio);
            if (!radioData.isValid) {
                console.warn('Некорректные данные радиокнопки:', $radio);
                return;
            }

            // Скрываем все текстовые поля в группе перед обработкой
            this.hideAllCustomInputsInGroup($radio);

            // Обновляем статистику
            this.state.eventStats.radioClicks++;

            // Определяем связанное поле ввода
            const linkedInputGroup = this.findLinkedInputGroup($radio);

            // Обрабатываем в зависимости от типа параметра
            if (radioData.paramType === 'custom') {
                this.handleCustomRadioChange($radio, radioData, linkedInputGroup);
            } else {
                this.handleSelectRadioChange($radio, radioData);
            }

            // Обновляем визуальное состояние всех радиокнопок в группе
            this.updateRadioGroupVisualState($radio);

        } catch (error) {
            console.error('Ошибка при обработке изменения радиокнопки:', error);
        }
    },

    /**
     * Скрытие всех текстовых полей в группе
     */
    hideAllCustomInputsInGroup: function($currentRadio) {
        try {
            // Получаем имя группы (все радиокнопки с одинаковым name принадлежат одной группе)
            const groupName = $currentRadio.attr('name');
            if (!groupName) return;

            // Находим все радиокнопки в этой группе
            const $allGroupRadios = $(`input[name="${groupName}"]`);

            // Скрываем все связанные текстовые поля
            $allGroupRadios.each(function() {
                const $radio = $(this);
                const inputGroupId = $radio.data('input-group-id');

                if (inputGroupId) {
                    const $inputGroup = $(`#${inputGroupId}`);
                    if ($inputGroup.length) {
                        $inputGroup.slideUp(200);
                    }
                }
            });

        } catch (error) {
            console.error('Ошибка при скрытии текстовых полей в группе:', error);
        }
    },

    /**
     * Обновление визуального состояния всех радиокнопок в группе
     */
    updateRadioGroupVisualState: function($selectedRadio) {
        try {
            const groupName = $selectedRadio.attr('name');
            if (!groupName) return;

            // Находим все радиокнопки в этой группе
            const $allGroupRadios = $(`input[name="${groupName}"]`);

            // Обновляем визуальное состояние всех радиокнопок
            $allGroupRadios.each(function() {
                const $radio = $(this);
                const $label = $radio.closest('label');
                const isCurrentSelected = $radio[0] === $selectedRadio[0];

                // Обновляем checked состояние и класс active
                $radio.prop('checked', isCurrentSelected);
                $label.toggleClass('active', isCurrentSelected);
            });

        } catch (error) {
            console.error('Ошибка при обновлении визуального состояния группы:', error);
        }
    },

    /**
     * Обработка клика по радиокнопке (для UI обратной связи)
     */
    handleRadioButtonClick: function($radio, event) {
        try {
            // Добавляем визуальный эффект
            const $label = $radio.closest('label');
            $label.addClass('btn-clicked');

            setTimeout(() => {
                $label.removeClass('btn-clicked');
            }, 150);

        } catch (error) {
            console.error('Ошибка при обработке клика по радиокнопке:', error);
        }
    },

    /**
     * Извлечение данных из радиокнопки
     */
    extractRadioData: function($radio) {
        try {
            return {
                paramId: $radio.data('param-id'),
                rootParamId: $radio.data('root-param-id'),
                value: $radio.val(),
                valueId: $radio.data('value-id'),
                paramType: $radio.data('param-type') || 'select',
                isCustomOption: $radio.data('is-custom-option') === true,
                context: $radio.data('context') || '',
                inputGroupId: $radio.data('input-group-id'),
                isValid: Boolean($radio.data('param-id') && $radio.val() !== undefined)
            };
        } catch (error) {
            console.error('Ошибка при извлечении данных радиокнопки:', error);
            return { isValid: false };
        }
    },

    /**
     * Поиск связанного поля ввода
     */
    findLinkedInputGroup: function($radio) {
        const inputGroupId = $radio.data('input-group-id');
        if (inputGroupId) {
            // Ищем сначала по ID
            let $inputGroup = $(`#${inputGroupId}`);

            // Если не нашли, ищем в родительском контейнере
            if (!$inputGroup.length) {
                const $container = $radio.closest('.tab-pane, .parameter-content');
                $inputGroup = $container.find('.custom-value-input').first();
            }

            return $inputGroup;
        }
        return $();
    },

    /**
     * Обработка изменения custom радиокнопки
     */
    handleCustomRadioChange: function($radio, radioData, $linkedInputGroup) {
        try {
            if (radioData.isCustomOption) {
                // Показываем поле ввода для пользовательского значения ТОЛЬКО для выбранной радиокнопки
                if ($linkedInputGroup.length) {
                    $linkedInputGroup.slideDown(200);
                    const $input = $linkedInputGroup.find('input');
                    setTimeout(() => $input.focus(), 250);
                }

                // Обновляем данные с текущим значением поля ввода
                const currentInputValue = $linkedInputGroup.find('input').val() || '';
                this.dataModel.updateParameterValue(
                    radioData.paramId,
                    null,
                    true,
                    currentInputValue,
                    radioData.valueId,
                    true
                );
            } else {
                // Для не-custom опций обновляем с выбранным значением
                // (поле ввода уже скрыто в hideAllCustomInputsInGroup)
                this.dataModel.updateParameterValue(
                    radioData.paramId,
                    radioData.value,
                    false,
                    '',
                    radioData.valueId,
                    true
                );
            }

        } catch (error) {
            console.error('Ошибка при обработке custom радиокнопки:', error);
        }
    },

    /**
     * Обработка изменения select радиокнопки
     */
    handleSelectRadioChange: function($radio, radioData) {
        try {
            // Для обычных параметров просто обновляем значение
            this.dataModel.updateParameterValue(
                radioData.paramId,
                radioData.value,
                false,
                '',
                radioData.valueId,
                true
            );

        } catch (error) {
            console.error('Ошибка при обработке select радиокнопки:', error);
        }
    },

    // =================================================================
    // ОБРАБОТЧИКИ ДЛЯ ПОЛЕЙ ВВОДА
    // =================================================================

    /**
     * Установка обработчиков для полей ввода
     */
    setupInputFieldHandlers: function() {
        const self = this;

        // Правильный селектор для input элементов
        $(document).on('input.parameterHandlers', '.custom-value-input input', function(e) {
            self.handleInputFieldChange($(this), e);
        });

        // Обработчики для полей составных параметров
        $(document).on('input.parameterHandlers change.parameterHandlers',
            '.composite-parameter-group input, .composite-parameter-group select', function(e) {
            self.handleCompositeFieldChange($(this), e);
        });

        this.state.activeHandlers.add('inputFields');
    },

    /**
     * Обработка изменения поля ввода
     */
    handleInputFieldChange: function($input, event) {
        try {
            const inputData = this.extractInputData($input);
            if (!inputData.isValid) {
                console.warn('Некорректные данные поля ввода:', $input);
                return;
            }

            // Обновляем статистику
            this.state.eventStats.inputChanges++;

            // Используем debounce для оптимизации
            this.debounceInputUpdate(inputData, () => {
                this.dataModel.updateParameterValue(
                    inputData.paramId,
                    null,
                    true,
                    inputData.value,
                    inputData.valueId,
                    true
                );
            });

        } catch (error) {
            console.error('Ошибка при обработке изменения поля ввода:', error);
        }
    },

    /**
     * Извлечение данных из поля ввода
     */
    extractInputData: function($input) {
        try {
            return {
                paramId: $input.data('param-id'),
                rootParamId: $input.data('root-param-id'),
                value: $input.val(),
                valueId: $input.data('value-id'),
                level: $input.data('level'),
                context: $input.data('context'),
                isValid: Boolean($input.data('param-id'))
            };
        } catch (error) {
            console.error('Ошибка при извлечении данных поля ввода:', error);
            return { isValid: false };
        }
    },

    /**
     * Debounce для обновления поля ввода
     */
    debounceInputUpdate: function(inputData, callback) {
        const timerKey = `input_${inputData.paramId}`;

        // Очищаем предыдущий таймер
        if (this.state.debounceTimers.has(timerKey)) {
            clearTimeout(this.state.debounceTimers.get(timerKey));
        }

        // Устанавливаем новый таймер
        const timerId = setTimeout(() => {
            callback();
            this.state.debounceTimers.delete(timerKey);
        }, this.config.inputDebounceDelay);

        this.state.debounceTimers.set(timerKey, timerId);
    },

    // =================================================================
    // ОБРАБОТЧИКИ ДЛЯ СОСТАВНЫХ ПАРАМЕТРОВ
    // =================================================================

    /**
     * Установка обработчиков для составных параметров
     */
    setupCompositeParameterHandlers: function() {
        const self = this;

        // Обработчик для добавления групп (более специфичный селектор)
        $(document).on('click.parameterHandlers', '.composite-parameter-container > .btn[data-param-id]', function(e) {
            e.preventDefault();
            e.stopPropagation();
            self.handleAddCompositeGroup($(this), e);
        });

        // Обработчик для удаления групп (более специфичный селектор)
        $(document).on('click.parameterHandlers', '.composite-parameter-group .btn-outline-danger', function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation(); // останавливает все обработчики
            self.handleDeleteCompositeGroup($(this), e);
        });

        this.state.activeHandlers.add('compositeParameters');
    },

    /**
     * Обработка изменения поля составного параметра
     */
    handleCompositeFieldChange: function($field, event) {
        try {
            const fieldData = this.extractCompositeFieldData($field);
            if (!fieldData.isValid) {
                console.warn('Некорректные данные поля составного параметра:', $field);
                return;
            }

            // Обновляем статистику
            this.state.eventStats.compositeActions++;

            // Используем debounce для составных полей
            this.debounceCompositeFieldUpdate(fieldData, () => {
                // Обновляем значение поля в структуре составного параметра
                if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.onFieldValueChange) {
                    TerminalSystem.CompositeParameters.onFieldValueChange(
                        fieldData.paramId,
                        fieldData.groupId,
                        fieldData.fieldId,
                        fieldData.value
                    );
                }
            });

        } catch (error) {
            console.error('Ошибка при обработке изменения поля составного параметра:', error);
        }
    },

    /**
     * Извлечение данных из поля составного параметра
     */
    extractCompositeFieldData: function($field) {
        try {
            return {
                paramId: $field.data('param-id'),
                groupId: $field.data('group-id'),
                fieldId: $field.data('field-id'),
                value: $field.val(),
                fieldType: $field.prop('tagName').toLowerCase(),
                isValid: Boolean($field.data('param-id') && $field.data('group-id') && $field.data('field-id'))
            };
        } catch (error) {
            console.error('Ошибка при извлечении данных поля составного параметра:', error);
            return { isValid: false };
        }
    },

    /**
     * Debounce для обновления поля составного параметра
     */
    debounceCompositeFieldUpdate: function(fieldData, callback) {
        const timerKey = `composite_${fieldData.paramId}_${fieldData.groupId}_${fieldData.fieldId}`;

        // Очищаем предыдущий таймер
        if (this.state.debounceTimers.has(timerKey)) {
            clearTimeout(this.state.debounceTimers.get(timerKey));
        }

        // Устанавливаем новый таймер
        const timerId = setTimeout(() => {
            callback();
            this.state.debounceTimers.delete(timerKey);
        }, this.config.debounceDelay);

        this.state.debounceTimers.set(timerKey, timerId);
    },

    /**
     * Обработка добавления группы составного параметра
     */
    handleAddCompositeGroup: function($button, event) {
        try {
            // дополнительная проверка, что это кнопка добавления
            if (!$button.data('action') || $button.data('action') !== 'add-group') {
                return;
            }

            const paramId = $button.data('param-id');
            if (!paramId) {
                console.warn('Не найден param-id для кнопки добавления группы');
                return;
            }

            // Вызываем метод добавления группы из модуля составных параметров
            if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.addNewGroup) {
                TerminalSystem.CompositeParameters.addNewGroup(paramId);
                this.state.eventStats.compositeActions++;
            }

        } catch (error) {
            console.error('Ошибка при добавлении группы составного параметра:', error);
        }
    },

    /**
     * Обработка удаления группы составного параметра
     */
    handleDeleteCompositeGroup: function($button, event) {
        try {
            // дополнительная проверка, что это кнопка удаления
            if (!$button.data('action') || $button.data('action') !== 'delete-group') {
                return;
            }

            const $group = $button.closest('.composite-parameter-group');
            const paramId = $group.data('param-id');
            const groupId = $group.data('group-id');

            if (!paramId || !groupId) {
                console.warn('Не найдены param-id или group-id для удаления группы');
                return;
            }

            // Вызываем подтверждение
            if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.confirmGroupDeletion) {
                TerminalSystem.CompositeParameters.confirmGroupDeletion(paramId, groupId, $group);
                this.state.eventStats.compositeActions++;
            }

        } catch (error) {
            console.error('Ошибка при удалении группы составного параметра:', error);
        }
    },

    // =================================================================
    // ОБРАБОТЧИКИ ДЛЯ ВКЛАДОК
    // =================================================================

    /**
     * Установка обработчиков для Bootstrap вкладок
     */
    setupTabHandlers: function() {
        const self = this;

        // Обработчик для переключения вкладок
        $(document).on('shown.bs.tab.parameterHandlers', '.nav-tabs button[data-bs-toggle="tab"]', function(e) {
            self.handleTabSwitch($(this), e);
        });

        this.state.activeHandlers.add('tabs');
    },

    /**
     * Обработка переключения вкладки
     */
    handleTabSwitch: function($tabButton, event) {
        try {
            // Обновляем статистику
            this.state.eventStats.tabSwitches++;

            // Извлекаем информацию о вкладке
            const tabData = this.extractTabData($tabButton, event);

            // Обновляем активную вкладку в атрибуте группы
            this.updateActiveTabAttribute(tabData);

        } catch (error) {
            console.error('Ошибка при обработке переключения вкладки:', error);
        }
    },

    /**
     * Извлечение данных о вкладке
     */
    extractTabData: function($tabButton, event) {
        try {
            const targetId = $tabButton.attr('data-bs-target')?.replace('#', '');
            const tabId = $tabButton.attr('id');
            const $parameterGroup = $tabButton.closest('.parameter-group');

            return {
                tabId: tabId,
                targetId: targetId,
                paramId: $parameterGroup.data('param-id'),
                isChildTab: tabId && tabId.startsWith('child-tab-'),
                isValuesTab: tabId && tabId.includes('values-tab'),
                previousTargetId: $(event.relatedTarget)?.attr('data-bs-target')?.replace('#', '')
            };
        } catch (error) {
            console.error('Ошибка при извлечении данных вкладки:', error);
            return {};
        }
    },

    /**
     * Обновление атрибута активной вкладки
     */
    updateActiveTabAttribute: function(tabData) {
        try {
            if (tabData.paramId && tabData.targetId) {
                const $parameterGroup = $(`.parameter-group[data-param-id="${tabData.paramId}"]`);

                // Определяем значение активной вкладки
                let activeTabValue = 'base';
                if (tabData.isChildTab) {
                    // Извлекаем ID дочернего параметра из ID вкладки
                    const childParamId = tabData.tabId.replace('child-tab-', '');
                    activeTabValue = `child-${childParamId}`;
                }

                $parameterGroup.attr('data-active-tab', activeTabValue);
            }
        } catch (error) {
            console.error('Ошибка при обновлении атрибута активной вкладки:', error);
        }
    },

    // =================================================================
    // ГЛОБАЛЬНЫЕ ОБРАБОТЧИКИ
    // =================================================================

    /**
     * Установка глобальных обработчиков
     */
    setupGlobalHandlers: function() {
        const self = this;

        // Обработчик для предотвращения двойной отправки форм
        $(document).on('submit.parameterHandlers', '#edit-terminal-form', function(e) {
            e.preventDefault();
        });

        // Обработчик для сворачивания/разворачивания групп параметров
        $(document).on('click.parameterHandlers', '.parameter-header', function(e) {
            self.handleParameterGroupToggle($(this), e);
        });

        this.state.activeHandlers.add('globalHandlers');
    },

    /**
     * Обработка сворачивания/разворачивания группы параметров
     */
    handleParameterGroupToggle: function($header, event) {
        try {
            event.stopPropagation();

            const $content = $header.siblings('.parameter-content');
            const $toggleIcon = $header.find('.fas');

            // Переключаем иконку
            $toggleIcon.toggleClass('fa-chevron-right fa-chevron-down');

            // Анимируем сворачивание/разворачивание
            if (TerminalSystem.ParameterUI && TerminalSystem.ParameterUI.animateToggle) {
                TerminalSystem.ParameterUI.animateToggle($content, $content.is(':hidden'));
            } else {
                $content.slideToggle(200);
            }

        } catch (error) {
            console.error('Ошибка при переключении группы параметров:', error);
        }
    },

    // =================================================================
    // УТИЛИТЫ И ДИАГНОСТИКА
    // =================================================================

    /**
     * Получение статистики событий
     */
    getEventStats: function() {
        return {
            ...this.state.eventStats,
            activeHandlers: Array.from(this.state.activeHandlers),
            activeDebounceTimers: this.state.debounceTimers.size
        };
    },

    /**
     * Сброс статистики событий
     */
    resetEventStats: function() {
        this.state.eventStats = {
            radioClicks: 0,
            inputChanges: 0,
            compositeActions: 0,
            tabSwitches: 0
        };
    },

    /**
     * Получение статистики модуля
     */
    getStats: function() {
        return {
            isInitialized: this.state.isInitialized,
            activeHandlers: Array.from(this.state.activeHandlers),
            activeDebounceTimers: this.state.debounceTimers.size,
            eventStats: { ...this.state.eventStats },
            config: { ...this.config }
        };
    },

    /**
     * Сброс модуля
     */
    reset: function() {
        try {
            // Удаляем все обработчики
            this.removeExistingHandlers();

            // Сбрасываем статистику
            this.resetEventStats();

            // Сбрасываем состояние
            this.state = {
                isInitialized: false,
                activeHandlers: new Set(),
                debounceTimers: new Map(),
                eventStats: {
                    radioClicks: 0,
                    inputChanges: 0,
                    compositeActions: 0,
                    tabSwitches: 0
                }
            };

            console.log('✅ ParameterEventHandlers модуль сброшен');

        } catch (error) {
            console.error('❌ Ошибка при сбросе ParameterEventHandlers:', error);
        }
    },

    /**
     * Валидация состояния модуля
     */
    validate: function() {
        const issues = [];

        if (!this.state.isInitialized) {
            issues.push('ParameterEventHandlers модуль не инициализирован');
        }

        try {
            this.validateDependencies();
        } catch (error) {
            issues.push(`Проблема с зависимостями: ${error.message}`);
        }

        // Проверяем, что обработчики установлены
        const expectedHandlers = ['radioButtons', 'inputFields', 'compositeParameters', 'tabs', 'globalHandlers'];
        expectedHandlers.forEach(handler => {
            if (!this.state.activeHandlers.has(handler)) {
                issues.push(`Обработчик ${handler} не установлен`);
            }
        });

        // Проверяем количество активных таймеров debounce
        if (this.state.debounceTimers.size > 50) {
            issues.push(`Слишком много активных таймеров debounce: ${this.state.debounceTimers.size}`);
        }

        return issues;
    }
};
