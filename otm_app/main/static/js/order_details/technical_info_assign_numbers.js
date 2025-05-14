/**
 * Модуль для работы с привязкой номеров терминалов
 */
TerminalSystem.AssignNumbers = {
    // Флаг наличия терминалов без номеров
    hasTerminalsWithoutNumbers: false,

    // Инициализация модуля
    init: function() {
        this.initUI();
        this.initModals();
        this.createModal();
    },

    // Инициализация UI элементов
    initUI: function() {
        const self = this;

        // Инициализируем tooltips Bootstrap
        var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });

        // Обновляем информацию о терминалах при перерисовке таблицы
        TerminalSystem.DataTables.getTable().on('draw', function() {
            self.updateTerminalsInfo();
        });

        // Обработчик для кнопки привязки номеров терминалам
        $('#assignTerminalNumbersBtn').on('click', function() {
            self.openAssignModal();
        });
    },

    // Инициализация модальных окон
    initModals: function() {
        const self = this;

        // Добавляем обработчики для модального окна (они будут привязаны после создания модального окна)
        $(document).on('click', '#saveTerminalNumbers', function() {
            self.saveAssignedNumbers();
        });

        // Обработчики для групповых кнопок применения нумерации
        $(document).on('click', '.apply-numbering', function() {
            const rzaCode = $(this).data('rza-code');
            self.applyGroupNumbering(rzaCode);
            // Проверяем на ошибки после нумерации
            self.handleFormChanges();
        });

        // Обработчик для кнопки очистки всех номеров
        $(document).on('click', '#clearAllNumbers', function() {
            $('.terminal-number').val('');

            // Очищаем все сообщения об ошибках
            self.clearAllErrorMessages();

            self.updateFullNumbers();
            self.updateSaveButtonState();
            self.handleFormChanges();
        });

        // Обработчики для кнопок очистки отдельных номеров
        $(document).on('click', '.clear-number', function() {
            const $card = $(this).closest('.terminal-card');
            const $input = $card.find('.terminal-number');
            $input.val('');

            // Очищаем сообщения об ошибках
            self.clearErrorMessages($card);

            self.updateFullNumbers();
            self.updateSaveButtonState();
            self.handleFormChanges();
        });

        // Обработчики изменения номеров терминалов
        $(document).on('input', '.terminal-number', function() {
            const $input = $(this);
            const $card = $input.closest('.terminal-card');

            // Проверка на пустую строку или отрицательное значение
            if ($input.val() === '' || parseInt($input.val()) < 1) {
                $input.val('');
            }

            // Очищаем сообщения об ошибках при изменении значения
            self.clearErrorMessages($card);

            // Обновляем полные номера и состояние кнопки
            self.updateFullNumbers();
            self.updateSaveButtonState();

            // Обрабатываем изменения в форме
            self.handleFormChanges();
        });

        // Обработчики изменения номеров для автоматической сортировки
        $(document).on('change', '.terminal-number', function() {
            const $card = $(this).closest('.terminal-card');
            const rzaCode = $card.data('rza-code');
            self.reorganizeByNumbers(rzaCode);
        });

        // Обработчик для автонумерации
        $(document).on('click', '#autoNumbering', function() {
            self.applyAutoNumbering();
            // Проверяем на ошибки после автонумерации
            self.handleFormChanges();
        });
    },

    // Получение максимальных номеров для всех серий терминалов
    getMaxTerminalNumbers: function() {
        const self = this;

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

            // Возвращаем данные о масимальных номерах
            return data.data || {};
        }).catch(error => {
            console.error('Ошибка при получении максимальных номеров:', error);

            // Восстанавливаем кнопку
            $('#autoNumbering').prop('disabled', false).html(
                '<i class="fas fa-magic me-1"></i>Автонумерация'
            );

            // Показывам уведомление об ошибке
            TerminalSystem.utils.showToast('Ошибка при получении максимальных номеров', false);

            // Возвращаем пустой объект в случае ошибки
            return {};
        })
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

            // Сначала соберем информацию о всех имеющихся номерах
            $('.terminal-card').each(function() {
                const $card = $(this);
                const rzaCode = $card.data('rza-code');
                const $input = $card.find('.terminal-number');
                const value = $input.val();

                if (!terminalsByRzaCode[rzaCode]) {
                    terminalsByRzaCode[rzaCode] = [];
                    usedNumbersByRzaCode[rzaCode] = new Set();
                }

                terminalsByRzaCode[rzaCode].push($card);

                // Если у карточки уже есть номер, добавляем его в список использованных
                if (value && value.trim() !== '') {
                    usedNumbersByRzaCode[rzaCode].add(parseInt(value));
                }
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

                // Сортируем карточки по их изначальному порядку
                $cards.sort(function(a, b) {
                    return $(a).data('original-index') - $(b).data('original-index');
                });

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
            this.updateSaveButtonState();

            // Сортируем терминалы в каждой группе по номерам
            for (const rzaCode in terminalsByRzaCode) {
                this.reorganizeByNumbers(rzaCode);
            }

            // Показываем уведомление об успешной операции
            TerminalSystem.utils.showToast('Автоматическая нумерация применена', true);
        });
    },

    // Создание модального окна для привязки номеров
    createModal: function() {
        // Проверяем, существует ли уже модальное окно
        if ($('#assignTerminalNumbersModal').length > 0) {
            return;
        }

        // Создаем HTML для модального окна
        const modalHTML = `
        <div class="modal fade" id="assignTerminalNumbersModal" tabindex="-1" aria-labelledby="assignTerminalNumbersLabel" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header bg-light">
                        <h5 class="modal-title" id="assignTerminalNumbersLabel">
                            Назначение номеров терминалов
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Закрыть"></button>
                    </div>
                    <div class="modal-body">
                        <div class="alert alert-info alert-dismissible fade show mb-3" role="alert">
                            <i class="fas fa-info-circle me-2"></i>
                            <strong>Подсказка:</strong> Здесь отображаются только терминалы без присвоенных номеров. Вы можете задать стартовый номер для каждой серии и редактировать номера вручную.
                            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                        </div>
                        
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h6 class="mb-0">Назначено номеров: <span id="numberedCount">0</span> из <span id="totalCount">0</span></h6>
                            </div>
                            <div class="btn-group">
                                <button class="btn btn-sm btn-outline-secondary" id="autoNumbering" title="Нумеровать терминалы автоматически, начиная со следующего после максимального существующего для каждой серии">
                                    <i class="fas fa-magic me-1"></i>Автонумерация
                                </button>
                                <button class="btn btn-sm btn-outline-secondary" id="clearAllNumbers">
                                    <i class="fas fa-trash-alt me-1"></i>Очистить все
                                </button>
                            </div>
                        </div>
                        
                        <div id="terminalsContainer" class="card-body p-0">
                            <!-- Здесь будут группы терминалов -->
                            <div class="text-center py-4">
                                <div class="spinner-border text-secondary" role="status">
                                    <span class="visually-hidden">Загрузка...</span>
                                </div>
                                <p class="mt-2 text-muted">Загрузка данных...</p>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer bg-light">
                        <div class="d-flex justify-content-between w-100">
                            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">
                                <i class="fas fa-times me-2"></i>Отмена
                            </button>
                            <button type="button" class="btn btn-primary" id="saveTerminalNumbers">
                                <i class="fas fa-save me-2"></i>Сохранить
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        `;

        // Добавляем модальное окно в DOM
        $('body').append(modalHTML);
    },

    // Обновляем информацию о терминалах
    updateTerminalsInfo: function() {
        const self = this;
        const table = TerminalSystem.DataTables.getTable();

        // Получаем все данные таблицы
        const allData = table.data();

        // Счетчик терминалов
        let totalTerminals = 0;
        let terminalsWithoutNumbers = 0;

        // Проходим по всем данным и считаем терминалы без номеров
        for (let i = 0; i < allData.length; i++) {
            totalTerminals++;
            if (!allData[i].terminal_number) {
                terminalsWithoutNumbers++;
            }
        }

        // Обновляем счетчик
        $('#totalTerminals').text(totalTerminals);

        // Сохраняем флаг наличия терминалов без номеров
        this.hasTerminalsWithoutNumbers = terminalsWithoutNumbers > 0;

        // Показываем или скрываем кнопку в зависимости от наличия терминалов без номеров
        if (this.hasTerminalsWithoutNumbers) {
            $('.action-panel').show();
        } else {
            $('.action-panel').hide();
        }
    },

    // Открытие модального окна привязки номеров
    openAssignModal: function() {
        const self = this;

        // Получаем номер заказа из URL
        // URL имеет формат 'order/{order_number}'
        const currentUrl = TerminalSystem.data.orderUrl;
        const orderNumber = currentUrl.split('/')[currentUrl.split('/').indexOf('order') + 1];

        // Отображаем индикатор загрузки в контейнере терминалов
        $('#terminalsContainer').html(`
            <div class="text-center py-4">
                <div class="spinner-border text-secondary" role="status">
                    <span class="visually-hidden">Загрузка...</span>
                </div>
                <p class="mt-2 text-muted">Загрузка данных...</p>
            </div>
        `);

        // Открываем модальное окно сразу, чтобы пользователь видел процесс загрузки
        const assignModal = new bootstrap.Modal(document.getElementById('assignTerminalNumbersModal'));
        assignModal.show();

        // Формируем URL для запроса
        const apiUrl = `/devices/get_terminals_without_numbers/${orderNumber}/`;

        // Получаем CSFR-токен для POST-запросов
        const csrfToken = TerminalSystem.data.csrfToken;

        // Выполняем запрос с использованием Fetch API
        fetch(apiUrl, {
            method: 'GET',
            headers: {
                'X-CSRFToken': csrfToken,
                'Content-Type': 'application/json'
            }
        }).then(response => {
            if (!response.ok) {
                throw new Error('Ошибка сети: ' + response.status);
            }
            return response.json();
        }).then(data => {
            // Проверяем наличие терминалов без номеров
            if (!data.data || data.data.length === 0) {
                // Закрываем модальное окно
                assignModal.hide();
                TerminalSystem.utils.showToast('Все терминалы уже имеют номера', false);
                return;
            }

            // Группируем терминалы по RZA-коду
            const terminalsWithoutNumbers = data.data.map(terminal => ({
                id: terminal.id,
                rzaCode: this.extractRzaCode(terminal.terminal_code),
                deviceDescription: terminal.terminal_name || '',
                suggestedNumber: null
            }));

            // Обновляем счетчик общего количества терминалов
            $('#totalCount').text(terminalsWithoutNumbers.length);

            // Подбираем предлагаемые номера для каждого типа терминала
            const terminalsByRzaCode = this.groupTerminalsByRzaCode(terminalsWithoutNumbers);

            // расчет предлагаемых номеров для каждой группы
            // this.calculateSuggestedNumbers(terminalsByRzaCode);

            // Формируем HTML для каждой группы
            let containersHTML = '';

            for (const rzaCode in terminalsByRzaCode) {
                const terminals = terminalsByRzaCode[rzaCode];

                // Формируем CSS-класс для группы
                const colorClass = this.getRzaColorClass(rzaCode);

                // Заголовок группы
                containersHTML += `
                <div class="rza-group-container" data-rza-code="${rzaCode}">
                    <div class="rza-group-header ${colorClass}">
                        <!-- Левая часть с информацией о группе -->
                        <div class="rza-group-info">
                            <div class="rza-code-container">
                                <span class="rza-code-badge">${rzaCode}</span>
                                <div class="group-count">${terminals.length} шт.</div>
                            </div>
                            <div class="rza-type-info">
                                <div class="rza-type-name">${terminals[0].deviceDescription || 'Неизвестный тип'}</div>
                            </div>
                        </div>
                        
                        <!-- Правая часть с элементами управления -->
                        <div class="rza-group-controls">
                            <div class="input-group start-number-group">
                                <span class="input-group-text">Стартовый номер</span>
                                <input type="number" class="form-control start-number" id="startNumber${rzaCode}" placeholder="1" min="1" value="1">
                            </div>
                            <button class="btn btn-light apply-button apply-numbering" data-rza-code="${rzaCode}" title="Применить нумерацию">
                                <i class="fas fa-check"></i>
                            </button>
                        </div>
                    </div>
                </div>
                `;

                // Карточки терминалов
                terminals.forEach((terminal, index) => {
                containersHTML += `
                <div class="terminal-card card mb-2 animation-fade-in" 
                    data-terminal-id="${terminal.id}" 
                    data-device-id="${terminal.device_id || ''}" 
                    data-rza-code="${rzaCode}" 
                    data-original-index="${index}">
                    <div class="card-body p-3 d-flex align-items-center">
                        <div class="flex-grow-1 row align-items-center">
                            <div class="col-lg-6">
                                <div class="terminal-info">
                                    <span class="badge-card badge badge-rza ${this.getRzaBadgeClass(rzaCode)}">${rzaCode}</span>
                                    <span class="terminal-description text-muted">${terminal.deviceDescription || 'Терминал'}</span>
                                </div>
                            </div>
                            <div class="col-lg-3 text-center">
                                <div class="input-group">
                                    <span class="input-group-text bg-light border-end-0">${rzaCode}</span>
                                    <input type="number" class="form-control form-control-number border-start-0 terminal-number" min="1" placeholder="№" value="">
                                </div>
                            </div>
                            <div class="col-lg-2 text-end">
                                <span class="text-secondary full-number"></span>
                            </div>
                            <div class="col-lg-1 text-end">
                                <button class="btn btn-sm btn-outline-danger clear-number" title="Очистить номер">
                                    <i class="fas fa-times"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            });

                // Закрываем группу
                containersHTML += `</div>`;
            }

            // Обновляем содержимое контейнера
            $('#terminalsContainer').html(containersHTML);

            // Обновляем отображение полных номеров
            this.updateFullNumbers();

            // Проверяем дубликаты
            this.updateSaveButtonState();
        }).catch(error => {
            console.error('Ошибка при получении терминалов без номеров:', error);

            // Отображаем сообщение об ошибке
            $('#terminalsContainer').html(`
                <div class="alert alert-danger">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Произошла ошибка при загрузке данных. Пожалуйста, попробуйте еще раз.
                </div>
            `);

            // Показываем уведомление
            TerminalSystem.utils.showToast('Ошибка при получении данных о терминалах', false);
        });
    },

    // Группировка терминалов по RZA-коду
    groupTerminalsByRzaCode: function(terminals) {
        const groups = {};

        terminals.forEach(terminal => {
            const rzaCode = terminal.rzaCode;
            if (!groups[rzaCode]) {
                groups[rzaCode] = [];
            }
            groups[rzaCode].push(terminal);
        });

        return groups;
    },

    // Получаем CSS-класс для цвета группы
    getRzaColorClass: function(rzaCode) {
        // Простая хеш-функция для генерации разных цветов для разных кодов
        const hash = Array.from(rzaCode.toString()).reduce((hash, char) => {
            return ((hash << 5) - hash) + char.charCodeAt(0);
        }, 0);

        // Список классов для групп
        const colorClasses = ['rza-200', 'rza-230', 'rza-800'];

        // Выбираем класс на основе хеша кода
        return colorClasses[Math.abs(hash) % colorClasses.length];
    },

    // Получаем CSS-класс для бейджа группы
    getRzaBadgeClass: function(rzaCode) {
        // Простая хеш-функция для генерации разных цветов для разных кодов
        const hash = Array.from(rzaCode.toString()).reduce((hash, char) => {
            return ((hash << 5) - hash) + char.charCodeAt(0);
        }, 0);

        // Список классов для бейджей
        const badgeClasses = ['badge-rza-200', 'badge-rza-230', 'badge-rza-800'];

        // Выбираем класс на основе хеша кода
        return badgeClasses[Math.abs(hash) % badgeClasses.length];
    },

    // Извлечение кода RZA из полного кода терминала
    extractRzaCode: function(terminalCode) {
        if (!terminalCode) return '000';

        // Ищем последовательность "0107." и извлекаем часть после неё до следующей точки
        let rzaCode = '';
        const baseIndex = terminalCode.indexOf("0107.");

        if (baseIndex !== -1) {
            // Нашли "0107."
            const startIndex = baseIndex + "0107.".length;
            const nextDotIndex = terminalCode.indexOf(".", startIndex);

            if (nextDotIndex !== -1) {
                // Если есть точка после "0107."
                rzaCode = terminalCode.substring(startIndex, nextDotIndex);
            } else {
                // Если нет точки после "0107.", берём всё до конца строки
                rzaCode = terminalCode.substring(startIndex);
            }
        } else {
            // Если "0107." не найдено, используем запасной вариант
            rzaCode = terminalCode.split('.').pop() || '000';
        }

        return rzaCode;
    },

    // Обновление полного номера и счетчика
    updateFullNumbers: function() {
        let numberedCount = 0;

        $('.terminal-card').each(function() {
            const $numberInput = $(this).find('.terminal-number');
            const $fullNumberSpan = $(this).find('.full-number');
            const rzaCode = $(this).data('rza-code');

            if ($numberInput.val()) {
                const formattedNumber = String($numberInput.val()).padStart(4, '0');
                $fullNumberSpan.text(`${rzaCode}${formattedNumber}`);
                numberedCount++;
            } else {
                $fullNumberSpan.text('');
            }
        });

        // Обновляем счетчики
        $('#numberedCount').text(numberedCount);
    },

    // Применение нумерации для группы терминалов
    applyGroupNumbering: function(rzaCode) {
        const $startNumberInput = $(`#startNumber${rzaCode}`);
        let startNumber = parseInt($startNumberInput.val(), 10) || 1;

        // Собираем все уже используемые номера для этой серии
        const usedNumbers = new Set();
        $(`.terminal-card[data-rza-code="${rzaCode}"]`).each(function() {
            const $input = $(this).find('.terminal-number');
            const value = $input.val();
            if (value && value.trim() !== '') {
                usedNumbers.add(parseInt(value));
            }
        });

        // Получаем все карточки этого типа
        const $typeCards = $(`.terminal-card[data-rza-code="${rzaCode}"]`);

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
        this.reorganizeByNumbers(rzaCode);
        this.updateSaveButtonState();
    },

    // Реорганизация порядка карточек при изменении номеров
    reorganizeByNumbers: function(rzaCode) {
        const $container = $(`.rza-group-container[data-rza-code="${rzaCode}"]`);
        if ($container.length === 0) return;

        const $cards = $container.find('.terminal-card').toArray();

        // Проверяем, есть ли у карточек номера
        const hasNumbers = $cards.some(card => {
            const $input = $(card).find('.terminal-number');
            return $input.val().trim() !== '';
        });

        // Если есть номера, сортируем по ним
        if (hasNumbers) {
            $cards.sort((a, b) => {
                const numA = parseInt($(a).find('.terminal-number').val()) || Infinity;
                const numB = parseInt($(b).find('.terminal-number').val()) || Infinity;
                return numA - numB;
            });

            // Перемещаем карточки без номеров в конец
            const withNumbers = $cards.filter(card => {
                const $input = $(card).find('.terminal-number');
                return $input.val().trim() !== '';
            });

            const withoutNumbers = $cards.filter(card => {
                const $input = $(card).find('.terminal-number');
                return $input.val().trim() === '';
            });

            const sortedCards = [...withNumbers, ...withoutNumbers];

            // Удаляем все карточки и добавляем их обратно в отсортированном порядке
            sortedCards.forEach(card => {
                $container.append($(card).detach().removeClass('animation-fade-in').addClass('animation-fade-in'));
            });
        }
    },

    // Функция для проверки дублирующих номеров терминалов (при сохранении)
    checkDuplicateNumbersToSave: function() {
        // Структура для хранения информации о номерах по группам
        const numberMap = {};
        // Список дубликатов
        const duplicates = [];

        // Проходим по всем карточкам терминалов
        $('.terminal-card').each(function() {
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

    // Сохранение присвоенных номеров
    saveAssignedNumbers: function() {
        const self = this;

        // Проверка на локальные дублирующиеся номера
        if (this.visualizeDuplicateNumbers()) {
            TerminalSystem.utils.showToast('Обнаружены дублирующиеся номера терминалов. Пожалуйста, исправьте их перед сохранением.', false);
            return;
        }

        // Собираем данные для отправки
        const terminalData = [];

        $('.terminal-card').each(function() {
            const terminalId = $(this).data('terminal-id');
            const deviceId = $(this).data('device-id');
            const rzaCode = $(this).data('rza-code');
            const $numberInput = $(this).find('.terminal-number');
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
                this.visualizeServerConflicts(data.conflicts);

                // Обновляем кнопку (уже сделано в updateSaveButtonState)
                this.updateSaveButtonState();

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

                    // Показываем уведомление об успехе
                    TerminalSystem.utils.showToast('Номера терминалов успешно сохранены', true);
                } else if (response.status === 'conflict') {
                    // Обнаружены конфликты с существующими номерами
                    if (response.errors && response.errors.length > 0) {
                        self.visualizeServerSaveErrors(response.errors);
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
                        self.visualizeServerSaveErrors(response.errors);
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
    },

    // Визуализация конфликтов с сервера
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
                // Если есть ID терминала, ищем по нему
                const $card = $(`.terminal-card[data-terminal-id="${conflict.id}"]`);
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
            } else if (rzaCode && number) {
                // Если есть RZA код и номер, ищем карточки с этими данными
                $(`.terminal-card[data-rza-code="${rzaCode}"]`).each(function() {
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

    // Визуализация ошибок сохранения с сервера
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
            const $card = $(`.terminal-card[data-terminal-id="${terminalId}"]`);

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
    },

    // Новая функция для очистки сообщений об ошибках
    clearErrorMessages: function($card) {
        // Удаляем классы ошибок с input
        $card.find('.terminal-number')
             .removeClass('is-invalid is-server-conflict is-server-error');

        // Удаляем сообщения об ошибках
        $card.find('.duplicate-warning, .server-conflict-warning, .server-save-error')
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
};