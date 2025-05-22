/**
 * Модуль для работы с API при привязке номеров терминалов
 */
TerminalSystem.AssignAPI = {
    // Ссылка на основной модуль
    parent: null,

    // Инициализация модуля
    init: function(parentModule) {
        this.parent = parentModule;
    },

    // Сохранение присвоенных номеров
    saveAssignedNumbers: function() {
        const self = this;

        // Проверка на локальные дублирующиеся номера
        if (TerminalSystem.AssignValidation.visualizeDuplicateNumbers()) {
            TerminalSystem.utils.showToast('Обнаружены дублирующиеся номера терминалов. Пожалуйста, исправьте их перед сохранением.', false);
            return;
        }

        // Собираем данные для отправки
        const terminalData = [];

        // Обходим все группы и терминалы в каждой группе
        $('.rza-group-container').each(function() {
            const $container = $(this);
            const $wrapper = $container.find('.terminals-wrapper');

            $wrapper.find('.terminal-card').each(function() {
                const $card = $(this);
                const terminalId = $card.data('terminal-id');
                const deviceId = $card.data('device-id');
                const rzaCode = $card.data('rza-code');
                const $numberInput = $card.find('.terminal-number');
                const numberValue = $numberInput.val();

                if (numberValue && numberValue.trim() !== '') {
                    terminalData.push({
                        id: terminalId,
                        device_id: deviceId,
                        rza_code: rzaCode,
                        terminal_number: parseInt(numberValue)
                    });
                }
            });
        });

        // Если нет данных для сохранения, показываем предупреждение
        if (terminalData.length === 0) {
            TerminalSystem.utils.showToast('Нет номеров для сохранения', false);
            return;
        }

        // Отображаем индикатор загрузки
        $('#saveTerminalNumbers').prop('disabled', true).html(
            '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Проверка...'
        );

        // Выполняем проверку номеров на конфликты
        this.checkTerminalNumbersForConflicts(terminalData);
    },

    // Проверка номеров на конфликты с существующими в БД
    checkTerminalNumbersForConflicts: function(terminalData) {
        const self = this;

        // Отображаем индикатор загрузки
        $('#saveTerminalNumbers').prop('disabled', true).html(
            '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Проверка...'
        );

        // Выполняем запрос к API для проверки конфликтов
        fetch('/devices/check_batch_terminal_numbers/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': TerminalSystem.data.csrfToken
            },
            body: JSON.stringify(terminalData)
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Ошибка HTTP: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.status === 'conflict') {
                // Обнаружены конфликты
                TerminalSystem.AssignValidation.visualizeServerConflicts(data.conflicts);

                // Обновляем кнопку (уже сделано в updateSaveButtonState)
                TerminalSystem.AssignValidation.updateSaveButtonState();

                // Показываем предупреждение
                TerminalSystem.utils.showToast('Обнаружены конфликты с существующими номерами в базе данных', false);
            } else if (data.status === 'ok') {
                // Конфликтов нет, можно сохранять
                this.performSave(terminalData);
            } else {
                // Какая-то другая ошибка
                TerminalSystem.utils.showToast(data.message || 'Неизвестная ошибка при проверке номеров', false);

                // Восстанавливаем кнопку
                $('#saveTerminalNumbers').prop('disabled', false).html(
                    '<i class="fas fa-save me-2"></i>Сохранить'
                );
            }
        })
        .catch(error => {
            console.error('Ошибка при проверке номеров:', error);

            // Восстанавливаем кнопку
            $('#saveTerminalNumbers').prop('disabled', false).html(
                '<i class="fas fa-save me-2"></i>Сохранить'
            );

            // Показываем уведомление об ошибке
            TerminalSystem.utils.showToast('Ошибка при проверке номеров терминалов: ' + error.message, false);
        });
    },

    // Выполнение фактического сохранения
    performSave: function(terminalData) {
        const self = this;

        // Отображаем индикатор загрузки
        $('#saveTerminalNumbers').prop('disabled', true).html(
            '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Сохранение...'
        );

        // Преобразуем данные для сохранения
        const saveData = terminalData.map(item => ({
            id: item.id,
            terminal_number: item.terminal_number
        }));

        // Отправляем данные на сервер
        $.ajax({
            url: '/devices/save_terminal_numbers/',
            type: 'POST',
            data: {
                terminals: JSON.stringify(saveData),
                csrfmiddlewaretoken: TerminalSystem.data.csrfToken
            },
            success: function(response) {
                if (response.status === 'success') {
                    // Закрываем модальное окно
                    const modal = bootstrap.Modal.getInstance(document.getElementById('assignTerminalNumbersModal'));
                    if (modal) modal.hide();

                    // Обновляем таблицу
                    TerminalSystem.DataTables.reloadTable();

                    // После успешного сохранения проверяем, остались ли еще терминалы без номеров
                    TerminalSystem.AssignNumbers.checkTerminalsWithoutNumbers();

                    // Показываем уведомление об успехе
                    TerminalSystem.utils.showToast('Номера терминалов успешно сохранены', true);
                } else if (response.status === 'conflict') {
                    // Обнаружены конфликты с существующими номерами
                    if (response.errors && response.errors.length > 0) {
                        TerminalSystem.AssignValidation.visualizeServerSaveErrors(response.errors);
                    }

                    // Показываем уведомление
                    TerminalSystem.utils.showToast('Обнаружены конфликты с существующими номерами в базе данных', false);

                    // Обновляем кнопку сохранения
                    $('#saveTerminalNumbers').prop('disabled', false).html(
                        '<i class="fas fa-exclamation-triangle me-2"></i>Исправьте конфликты'
                    );
                } else if (response.status === 'partial') {
                    // Частичное сохранение - показываем предупреждение
                    TerminalSystem.utils.showToast(`${response.message}, но некоторые номера не удалось сохранить`, false);

                    // Показываем ошибки, если они есть
                    if (response.errors && response.errors.length > 0) {
                        TerminalSystem.AssignValidation.visualizeServerSaveErrors(response.errors);
                    }

                    // Обновляем кнопку сохранения
                    $('#saveTerminalNumbers').prop('disabled', false).html(
                        '<i class="fas fa-save me-2"></i>Сохранить'
                    );
                } else {
                    // Другой статус
                    TerminalSystem.utils.showToast(response.message || 'Неизвестная ошибка при сохранении', false);

                    // Восстанавливаем кнопку
                    $('#saveTerminalNumbers').prop('disabled', false).html(
                        '<i class="fas fa-save me-2"></i>Сохранить'
                    );
                }
            },
            error: function(xhr) {
                // Анализируем ошибку
                let errorMessage = 'Ошибка при сохранении номеров терминалов';
                try {
                    const response = JSON.parse(xhr.responseText);
                    if (response.message) {
                        errorMessage = response.message;
                    }
                } catch (e) {
                    console.error('Ошибка при парсинге ответа сервера:', e);
                }

                TerminalSystem.utils.showToast(errorMessage, false);
                console.error('Ошибка при сохранении номеров терминалов:', xhr);

                // Восстанавливаем кнопку
                $('#saveTerminalNumbers').prop('disabled', false).html(
                    '<i class="fas fa-save me-2"></i>Сохранить'
                );
            }
        });
    }
};
