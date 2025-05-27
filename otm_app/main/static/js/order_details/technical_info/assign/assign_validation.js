/**
 * Модуль для проверки и визуализации ошибок при работе с номерами терминалов
 */
TerminalSystem.AssignValidation = {
    // Ссылка на основной модуль
    parent: null,

    // Инициализация модуля
    init: function(parentModule) {
        this.parent = parentModule;
    },

    // Функция для проверки дублирующих номеров терминалов (при сохранении)
    checkDuplicateNumbersToSave: function() {
        // Структура для хранения информации о номерах по группам
        const numberMap = {};
        // Список дубликатов
        const duplicates = [];

        // Проходим по всем группам и их терминалам
        $('.rza-group-container').each(function() {
            const $container = $(this);
            const $wrapper = $container.find('.terminals-wrapper');

            // Проходим по всем карточкам терминалов в текущей группе
            $wrapper.find('.terminal-card').each(function() {
                const $card = $(this);
                const terminalId = $card.data('terminal-id');
                const rzaCode = $card.data('rza-code');
                const $input = $card.find('.terminal-number');
                const value = $input.val();

                // Пропускаем пустые значения
                if (!value || value.trim() === '') {
                    return;
                }

                // Создаем ключ вида "rzaCode-номер"
                const key = `${rzaCode}-${value}`;

                // Если такой номер уже существует в этой группе
                if (numberMap[key]) {
                    duplicates.push({
                        key: key,
                        rzaCode: rzaCode,
                        number: value,
                        elements: [numberMap[key].element, $input]
                    });
                } else {
                    // Сохраняем информацию о номере
                    numberMap[key] = {
                        terminalId: terminalId,
                        element: $input
                    };
                }
            });
        });

        return {
            hasDuplicates: duplicates.length > 0,
            duplicates: duplicates,
            numberMap: numberMap
        };
    },

    // Функция для визуализации дублирующихся номеров
    visualizeDuplicateNumbers: function() {
        // Сначала очищаем предыдущую визуализацию
        $('.terminal-number').removeClass('is-invalid');
        $('.duplicate-warning').remove();

        // Проверяем наличие дубликатов
        const result = this.checkDuplicateNumbersToSave();

        if (result.hasDuplicates) {
            // Для каждого найденного дубликата
            result.duplicates.forEach(duplicateInfo => {
                const rzaCode = duplicateInfo.rzaCode;
                const number = duplicateInfo.number;

                // Подсвечиваем поля с дублирующимися номерами
                duplicateInfo.elements.forEach($element => {
                    $element.addClass('is-invalid');

                    // Добавляем предупреждение под полем ввода
                    const $card = $element.closest('.terminal-card');
                    if (!$card.find('.duplicate-warning').length) {
                        $card.find('.input-group').after(
                            `<div class="text-danger small mt-1 duplicate-warning">
                                <i class="fas fa-exclamation-triangle me-1"></i>
                                Номер ${number} уже используется
                            </div>`
                        );
                    }
                });
            });

            // Показываем общее предупреждение
            if (!$('#duplicatesWarning').length) {
                $('#terminalsContainer').prepend(
                    `<div id="duplicatesWarning" class="alert alert-danger mb-3">
                        <i class="fas fa-exclamation-triangle me-2"></i>
                        <strong>Внимание!</strong> Обнаружены дублирующиеся номера терминалов. 
                        Пожалуйста, исправьте их перед сохранением.
                    </div>`
                );
            }
        } else {
            // Если дубликатов нет, удаляем предупреждение
            $('#duplicatesWarning').remove();
        }

        return result.hasDuplicates;
    },

    // Функция для визуализации конфликтов с сервером
    visualizeServerConflicts: function(conflicts) {
        // Сначала очищаем предыдущую визуализацию серверных конфликтов
        $('.server-conflict-warning').remove();
        $('.terminal-number').removeClass('is-server-conflict');

        // Удаляем общее предупреждение, если оно есть
        $('#serverConflictsWarning').remove();

        // Если нет конфликтов, просто выходим
        if (!conflicts || conflicts.length === 0) {
            return;
        }

        // Добавляем общее предупреждение
        $('#terminalsContainer').prepend(
            `<div id="serverConflictsWarning" class="alert alert-danger mb-3">
                <i class="fas fa-exclamation-triangle me-2"></i>
                <strong>Внимание!</strong> Обнаружены конфликты с существующими номерами в базе данных. 
                Пожалуйста, исправьте эти номера перед сохранением.
            </div>`
        );

        // Для каждого конфликта находим соответствующую карточку и подсвечиваем
        conflicts.forEach(conflict => {
            const rzaCode = conflict.rza_code;
            const number = conflict.terminal_number;
            const message = conflict.message || `Номер ${number} уже используется`;

            // Поиск карточки по терминалу
            if (conflict.id) {
                // Если есть ID терминала, ищем по нему во всех группах
                $('.rza-group-container').each(function() {
                    const $container = $(this);
                    const $wrapper = $container.find('.terminals-wrapper');

                    const $card = $wrapper.find(`.terminal-card[data-terminal-id="${conflict.id}"]`);
                    if ($card.length) {
                        const $input = $card.find('.terminal-number');

                        // Подсвечиваем поле и добавляем сообщение
                        $input.addClass('is-server-conflict');

                        if (!$card.find('.server-conflict-warning').length) {
                            $card.find('.input-group').after(
                                `<div class="text-danger small mt-1 server-conflict-warning">
                                    <i class="fas fa-exclamation-triangle me-1"></i>
                                    ${message}
                                </div>`
                            );
                        }
                    }
                });
            } else if (rzaCode && number) {
                // Если есть RZA код и номер, ищем карточки с этими данными в соответствующей группе
                const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
                const $wrapper = $container.find('.terminals-wrapper');

                $wrapper.find('.terminal-card').each(function() {
                    const $card = $(this);
                    const $input = $card.find('.terminal-number');

                    // Если номер совпадает с конфликтующим
                    if (parseInt($input.val()) === number) {
                        // Подсвечиваем поле и добавляем сообщение
                        $input.addClass('is-server-conflict');

                        if (!$card.find('.server-conflict-warning').length) {
                            $card.find('.input-group').after(
                                `<div class="text-danger small mt-1 server-conflict-warning">
                                    <i class="fas fa-exclamation-triangle me-1"></i>
                                    ${message}
                                </div>`
                            );
                        }
                    }
                });
            }
        });

        // Обновляем состояние кнопки сохранения
        this.updateSaveButtonState();
    },

    // Функция для визуализации ошибок сохранения с сервера
    visualizeServerSaveErrors: function(errors) {
        // Добавляем предупреждение в контейнер
        if (!$('#serverSaveErrorsWarning').length) {
            $('#terminalsContainer').prepend(
                `<div id="serverSaveErrorsWarning" class="alert alert-warning mb-3">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    <strong>Внимание!</strong> Некоторые номера не удалось сохранить из-за ошибок.
                    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                </div>`
            );
        }

        // Для каждой ошибки подсвечиваем соответствующую карточку
        errors.forEach(error => {
            const terminalId = error.id;

            // Ищем карточку терминала во всех группах
            $('.rza-group-container').each(function() {
                const $container = $(this);
                const $wrapper = $container.find('.terminals-wrapper');

                const $card = $wrapper.find(`.terminal-card[data-terminal-id="${terminalId}"]`);
                if ($card.length) {
                    const $input = $card.find('.terminal-number');

                    // Добавляем класс для подсветки
                    $input.addClass('is-server-error');

                    // Добавляем сообщение об ошибке под полем ввода
                    if (!$card.find('.server-save-error').length) {
                        $card.find('.input-group').after(
                            `<div class="text-warning small mt-1 server-save-error">
                                <i class="fas fa-exclamation-circle me-1"></i>
                                ${error.error}
                            </div>`
                        );
                    }
                }
            });
        });
    },

    // Функция для обновления состояния кнопки сохранения
    updateSaveButtonState: function() {
        // Проверяем на дубликаты
        const duplicatesExist = this.visualizeDuplicateNumbers();

        // Проверяем наличие серверных конфликтов
        const serverConflictsExist = $('.terminal-number.is-server-conflict').length > 0;

        // Блокируем кнопку, если есть дубликаты или серверные конфликты
        const hasErrors = duplicatesExist || serverConflictsExist;
        $('#saveTerminalNumbers').prop('disabled', hasErrors);

        // Обновляем текст кнопки
        if (duplicatesExist) {
            $('#saveTerminalNumbers').html(
                '<i class="fas fa-ban me-2"></i>Исправьте дублирующиеся номера'
            );
        } else if (serverConflictsExist) {
            $('#saveTerminalNumbers').html(
                '<i class="fas fa-exclamation-triangle me-2"></i>Исправьте конфликты'
            );
        } else {
            $('#saveTerminalNumbers').html(
                '<i class="fas fa-save me-2"></i>Сохранить'
            );
        }

        // Удаляем глобальные предупреждения, если нет ошибок
        if (!hasErrors) {
            $('#serverConflictsWarning, #duplicatesWarning, #serverSaveErrorsWarning').remove();
        }
    },

    // Функция для очистки сообщений об ошибках для конкретной карточки
    clearErrorMessages: function($card) {
        // Удаляем классы ошибок с input
        $card.find('.terminal-number')
             .removeClass('is-invalid is-server-conflict is-server-error');

        // Удаляем сообщения об ошибках
        $card.find('.duplicate-warning, .server-conflict-warning, .server-save-error')
             .remove();
    },

    // Функция для очистки всех сообщений об ошибках
    clearAllErrorMessages: function() {
        // Удаляем классы ошибок со всех полей ввода
        $('.terminal-number')
            .removeClass('is-invalid is-server-conflict is-server-error');

        // Удаляем все сообщения об ошибках
        $('.duplicate-warning, .server-conflict-warning, .server-save-error')
            .remove();

        // Удаляем глобальные предупреждения
        $('#serverConflictsWarning, #duplicatesWarning, #serverSaveErrorsWarning')
            .remove();
    },

    // Функция для реакции на изменения в форме
    handleFormChanges: function() {
        const self = this;

        // Очищаем глобальные предупреждения, если все поля валидны
        const hasErrors = $('.terminal-number.is-invalid, .terminal-number.is-server-conflict, .terminal-number.is-server-error').length > 0;

        if (!hasErrors) {
            $('#serverConflictsWarning, #duplicatesWarning, #serverSaveErrorsWarning').fadeOut(300, function() {
                $(this).remove();
            });
        }

        // Обновляем состояние кнопки сохранения
        self.updateSaveButtonState();
    }
};
