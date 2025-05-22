/**
 * Модуль для работы с нумерацией терминалов
 */
TerminalSystem.AssignNumbering = {
    // Ссылка на основной модуль
    parent: null,

    // Инициализация модуля
    init: function(parentModule) {
        this.parent = parentModule;
    },

    // Получение максимальных номеров для всех серий терминалов
    getMaxTerminalNumbers: function() {
        // Получаем номер заказа из URL
        const currentUrl = TerminalSystem.data.orderUrl;
        const orderNumber = currentUrl.split('/')[currentUrl.split('/').indexOf('order') + 1];

        // Формируем URL для запроса
        const apiUrl = `/devices/get_max_terminal_numbers/${orderNumber}/`;

        // Показываем индикатор загрузки для кнопки
        $('#autoNumbering').prop('disabled', true).html(
            '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Загрузка...'
        );

        // Выполняем запрос
        return fetch(apiUrl, {
            method: 'GET',
            headers: {
                'X-CSRFToken': TerminalSystem.data.csrfToken,
                'Content-Type': 'application/json'
            }
        }).then(response => {
            if (!response.ok) {
                throw new Error('Ошибка получения максимальных номеров: ' + response.status);
            }
            return response.json();
        }).then(data => {
            // Восстанавливаем кнопку
            $('#autoNumbering').prop('disabled', false).html(
                '<i class="fas fa-magic me-1"></i>Автонумерация'
            );

            // Возвращаем данные о максимальных номерах
            return data.data || {};
        }).catch(error => {
            console.error('Ошибка при получении максимальных номеров:', error);

            // Восстанавливаем кнопку
            $('#autoNumbering').prop('disabled', false).html(
                '<i class="fas fa-magic me-1"></i>Автонумерация'
            );

            // Показываем уведомление об ошибке
            TerminalSystem.utils.showToast('Ошибка при получении максимальных номеров', false);

            // Возвращаем пустой объект в случае ошибки
            return {};
        });
    },

    // Применение автоматической нумерации на основе максимальных существующих номеров
    applyAutoNumbering: function() {
        const self = this;

        // Получаем максимальные номера для всех серий
        this.getMaxTerminalNumbers().then(maxNumbers => {
            // Группируем терминалы по rzaCode
            const terminalsByRzaCode = {};
            // Собираем все уже использованные номера для каждой серии
            const usedNumbersByRzaCode = {};

            // Сначала соберем информацию о всех имеющихся номерах с учетом вложенности
            $('.rza-group-container').each(function() {
                const $container = $(this);
                const rzaCode = $container.data('rza-code');
                const $wrapper = $container.find('.terminals-wrapper');

                if (!terminalsByRzaCode[rzaCode]) {
                    terminalsByRzaCode[rzaCode] = [];
                    usedNumbersByRzaCode[rzaCode] = new Set();
                }

                $wrapper.find('.terminal-card').each(function() {
                    const $card = $(this);
                    const $input = $card.find('.terminal-number');
                    const value = $input.val();

                    terminalsByRzaCode[rzaCode].push($card);

                    // Если у карточки уже есть номер, добавляем его в список использованных
                    if (value && value.trim() !== '') {
                        usedNumbersByRzaCode[rzaCode].add(parseInt(value));
                    }
                });
            });

            // Добавляем информацию о максимальных номерах в заголовки групп
            for (const rzaCode in terminalsByRzaCode) {
                const maxNumber = maxNumbers[rzaCode] || 0;

                // Форматируем полный номер (серия + номер с ведущими нулями)
                const formattedMaxNumber = String(maxNumber).padStart(4, '0');
                const fullFormattedNumber = `${rzaCode}${formattedMaxNumber}`;

                // Обновляем значение в поле стартового номера
                $(`#startNumber${rzaCode}`).val(maxNumber + 1);

                // Добавляем информацию о максимальном номере
                if (!$(`.rza-group-container[data-rza-code="${rzaCode}"] .max-number-info`).length) {
                    const $groupHeader = $(`.rza-group-container[data-rza-code="${rzaCode}"] .rza-group-header`);
                    $groupHeader.find('.rza-type-info').append(
                        `<div class="max-number-info text-muted small">Макс. заводской номер: <span class="fw-bold">${fullFormattedNumber}</span></div>`
                    );
                } else {
                    $(`.rza-group-container[data-rza-code="${rzaCode}"] .max-number-info .fw-bold`).text(fullFormattedNumber);
                }
            }

            // Нумеруем терминалы для каждой серии с проверкой на уникальность
            for (const rzaCode in terminalsByRzaCode) {
                const $cards = terminalsByRzaCode[rzaCode];
                const maxNumber = maxNumbers[rzaCode] || 0;
                let nextNumber = maxNumber + 1;

                // Нумеруем терминалы с проверкой на уникальность
                $cards.forEach($card => {
                    const $input = $card.find('.terminal-number');

                    // Присваиваем номер только если поле пустое
                    if (!$input.val()) {
                        // Находим следующий уникальный номер, который не используется
                        while (usedNumbersByRzaCode[rzaCode].has(nextNumber)) {
                            nextNumber++;
                        }

                        $input.val(nextNumber);
                        usedNumbersByRzaCode[rzaCode].add(nextNumber);

                        // Подсвечиваем обновленное поле
                        $input.addClass('bg-success text-white');
                        setTimeout(() => {
                            $input.removeClass('bg-success text-white');
                        }, 1500);

                        nextNumber++;
                    }
                });
            }

            // Обновляем отображение полных номеров
            this.updateFullNumbers();

            // Проверка дубликатов
            TerminalSystem.AssignValidation.updateSaveButtonState();

            // Показываем уведомление об успешной операции
            TerminalSystem.utils.showToast('Автоматическая нумерация применена', true);
        });
    },

    // Применение нумерации для группы терминалов
    applyGroupNumbering: function(rzaCode) {
        const $startNumberInput = $(`#startNumber${rzaCode}`);
        let startNumber = parseInt($startNumberInput.val(), 10) || 1;

        // Находим контейнер группы и wrapper для терминалов
        const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
        const $wrapper = $container.find('.terminals-wrapper');

        // Собираем все уже используемые номера для этой серии
        const usedNumbers = new Set();
        $wrapper.find('.terminal-card').each(function() {
            const $input = $(this).find('.terminal-number');
            const value = $input.val();
            if (value && value.trim() !== '') {
                usedNumbers.add(parseInt(value));
            }
        });

        // Получаем все карточки этого типа внутри wrapper'а
        const $typeCards = $wrapper.find('.terminal-card');

        // Нумеруем их с проверкой на уникальность
        $typeCards.each(function(index) {
            const $numberInput = $(this).find('.terminal-number');

            // Если уже есть номер, пропускаем
            if ($numberInput.val() && $numberInput.val().trim() !== '') {
                return;
            }

            // Находим следующий свободный номер
            while (usedNumbers.has(startNumber)) {
                startNumber++;
            }

            $numberInput.val(startNumber);
            usedNumbers.add(startNumber);
            startNumber++;

            // Подсветка обновленного поля
            $numberInput.addClass('bg-light');
            setTimeout(() => {
                $numberInput.removeClass('bg-light');
            }, 1000);
        });

        this.updateFullNumbers();
        TerminalSystem.AssignValidation.updateSaveButtonState();
    },

    // Обновление полного номера и счетчика
    updateFullNumbers: function($specificCard = null) {
        // Если передана конкретная карточка, обновляем только её полный номер
        if ($specificCard && $specificCard.length) {
            const $numberInput = $specificCard.find('.terminal-number');
            const $fullNumberSpan = $specificCard.find('.full-number');
            const rzaCode = $specificCard.data('rza-code');

            if ($numberInput.val()) {
                const formattedNumber = String($numberInput.val()).padStart(4, '0');
                $fullNumberSpan.text(`${rzaCode}${formattedNumber}`);
            } else {
                $fullNumberSpan.text('');
            }
        } else {
            // Обновляем все карточки (для массовых операций)
            $('.rza-group-container').each(function() {
                const $container = $(this);
                const $wrapper = $container.find('.terminals-wrapper');

                $wrapper.find('.terminal-card').each(function() {
                    const $card = $(this);
                    const $numberInput = $card.find('.terminal-number');
                    const $fullNumberSpan = $card.find('.full-number');
                    const rzaCode = $card.data('rza-code');

                    if ($numberInput.val()) {
                        const formattedNumber = String($numberInput.val()).padStart(4, '0');
                        $fullNumberSpan.text(`${rzaCode}${formattedNumber}`);
                    } else {
                        $fullNumberSpan.text('');
                    }
                });
            });
        }

        // Всегда обновляем счетчики
        this.updateCounters();
    },

    // Новый метод для обновления только счетчиков
    updateCounters: function() {
        let numberedCount = 0;
        let totalCount = 0;

        $('.terminal-card').each(function() {
            totalCount++;
            if ($(this).find('.terminal-number').val()) {
                numberedCount++;
            }
        });

        $('#numberedCount').text(numberedCount);
        $('#totalCount').text(totalCount);
    },

    // Сортировка конкретной группы
    sortGroupByNumbers: function(rzaCode) {
        const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
        const $wrapper = $container.find('.terminals-wrapper');

        const $cards = $wrapper.find('.terminal-card').toArray();

        // Проверяем, есть ли номера для сортировки
        const hasNumbers = $cards.some(card => {
            return $(card).find('.terminal-number').val().trim() !== '';
        });

        if (!hasNumbers) {
            TerminalSystem.utils.showToast(`В группе ${rzaCode} нет номеров для сортировки`, false);
            return;
        }

        // Сортируем карточки по номерам
        $cards.sort((a, b) => {
            const numA = parseInt($(a).find('.terminal-number').val()) || Infinity;
            const numB = parseInt($(b).find('.terminal-number').val()) || Infinity;
            return numA - numB;
        });

        // Перемещаем карточки в отсортированном порядке
        $cards.forEach(card => {
            $wrapper.append($(card));
        });

        TerminalSystem.utils.showToast(`Группа ${rzaCode} отсортирована по номерам`, true);
    },

    // Автонумерация конкретной группы
    autoNumberGroup: function(rzaCode) {
        // Получаем максимальные номера для этой серии
        this.getMaxTerminalNumbers().then(maxNumbers => {
            const maxNumber = maxNumbers[rzaCode] || 0;

            // Устанавливаем стартовый номер
            $(`#startNumber${rzaCode}`).val(maxNumber + 1);

            // Применяем нумерацию в текущем порядке карточек в DOM
            const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
            const $wrapper = $container.find('.terminals-wrapper');

            // Собираем все уже используемые номера для этой серии
            const usedNumbers = new Set();
            $wrapper.find('.terminal-card').each(function() {
                const $input = $(this).find('.terminal-number');
                const value = $input.val();
                if (value && value.trim() !== '') {
                    usedNumbers.add(parseInt(value));
                }
            });

            let nextNumber = maxNumber + 1;

            // Нумеруем в том порядке, в котором карточки находятся в DOM
            $wrapper.find('.terminal-card').each(function() {
                const $numberInput = $(this).find('.terminal-number');

                // Если уже есть номер, пропускаем
                if ($numberInput.val() && $numberInput.val().trim() !== '') {
                    return;
                }

                // Находим следующий свободный номер
                while (usedNumbers.has(nextNumber)) {
                    nextNumber++;
                }

                $numberInput.val(nextNumber);
                usedNumbers.add(nextNumber);
                nextNumber++;

                // Подсветка обновленного поля
                $numberInput.addClass('bg-light');
                setTimeout(() => {
                    $numberInput.removeClass('bg-light');
                }, 1000);
            });

            this.updateFullNumbers();
            TerminalSystem.AssignValidation.updateSaveButtonState();

            TerminalSystem.utils.showToast(`Автонумерация группы ${rzaCode} применена (старт: ${maxNumber + 1})`, true);
        }).catch(error => {
            TerminalSystem.utils.showToast('Ошибка при получении максимальных номеров', false);
        });
    },

    // Очистка номеров в конкретной группе
    clearGroupNumbers: function(rzaCode) {
        const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
        const $wrapper = $container.find('.terminals-wrapper');

        let clearedCount = 0;

        $wrapper.find('.terminal-card').each(function() {
            const $card = $(this);
            const $input = $card.find('.terminal-number');
            const $fullNumber = $card.find('.full-number');

            if ($input.val().trim() !== '') {
                clearedCount++;
            }

            $input.val('');
            $fullNumber.text('');

            // Очищаем ошибки
            TerminalSystem.AssignValidation.clearErrorMessages($card);
        });

        this.updateCounters();
        TerminalSystem.AssignValidation.updateSaveButtonState();

        if (clearedCount > 0) {
            TerminalSystem.utils.showToast(`Очищено ${clearedCount} номеров в группе ${rzaCode}`, true);
        } else {
            TerminalSystem.utils.showToast(`В группе ${rzaCode} нет номеров для очистки`, false);
        }
    }
};
