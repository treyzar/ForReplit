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
        });

        // Обработчик для кнопки сортировки по коду RZA
        $(document).on('click', '#sortByRzaCode', function() {
            self.sortByRzaCode();
        });

        // Обработчик для кнопки очистки всех номеров
        $(document).on('click', '#clearAllNumbers', function() {
            self.clearAllNumbers();
        });

        // Обработчики для кнопок очистки отдельных номеров
        $(document).on('click', '.clear-number', function() {
            const $input = $(this).closest('.terminal-card').find('.terminal-number');
            $input.val('');
            self.updateFullNumbers();
        });

        // Обработчики изменения номеров терминалов
        $(document).on('input', '.terminal-number', function() {
            // Проверка на пустую строку или отрицательное значение
            if ($(this).val() === '' || parseInt($(this).val()) < 1) {
                $(this).val('');
            }

            self.updateFullNumbers();
        });

        // Обработчики изменения номеров для автоматической сортировки
        $(document).on('change', '.terminal-number', function() {
            const $card = $(this).closest('.terminal-card');
            const rzaCode = $card.data('rza-code');
            self.reorganizeByNumbers(rzaCode);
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
                            <i class="fas fa-hashtag me-2 text-orange"></i>Назначение номеров терминалов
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
                                <h6 class="mb-0">Терминалы (<span id="numberedCount">0</span>/<span id="totalCount">0</span>)</h6>
                            </div>
                            <div class="btn-group">
                                <button class="btn btn-sm btn-outline-secondary" id="sortByRzaCode">
                                    <i class="fas fa-sort-alpha-down me-1"></i>Сортировать по коду RZA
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
        const apiUrl = `/get_terminals_without_numbers/${orderNumber}/`;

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
                suggestedNumber: 1
            }));

            // Обновляем счетчик общего количества терминалов
            $('totalCount').text(terminalsWithoutNumbers.length);

            // Подбираем предлагаемые номера для каждого типа терминала
            const terminalsByRzaCode = this.groupTerminalsByRzaCode(terminalsWithoutNumbers);

            // расчет предлагаемых номеров для каждой группы
            this.calculateSuggestedNumbers(terminalsByRzaCode);

            // Формируем HTML для каждой группы
            let containersHTML = '';

            for (const rzaCode in terminalsByRzaCode) {
                const terminals = terminalsByRzaCode[rzaCode];

                // Формируем CSS-класс для группы
                const colorClass = this.getRzaColorClass(rzaCode);

                // Заголовок группы
                containersHTML += `
                <div class="rza-group-container" data-rza-code="${rzaCode}">
                    <div class="rza-group-header ${colorClass} d-flex justify-content-between align-items-center">
                        <div>
                            <span class="rza-code-badge">${rzaCode}</span>
                            Терминалы - ${terminals[0].deviceDescription || 'Неизвестный тип'} (<span class="group-count">${terminals.length}</span>)
                        </div>
                        <div class="d-flex align-items-center">
                            <div class="input-group me-2" style="width: 200px;">
                                <span class="input-group-text">Стартовый номер</span>
                                <input type="number" class="form-control start-number" id="startNumber${rzaCode}" placeholder="1" min="1" value="1">
                            </div>
                            <button class="btn btn-outline-primary apply-numbering" data-rza-code="${rzaCode}">
                                <i class="fas fa-list-ol me-1"></i>Применить
                            </button>
                        </div>
                    </div>
                `;

                // Карточки терминалов
                terminals.forEach((terminal, index) => {
                    containersHTML += `
                    <div class="terminal-card card mb-2 animation-fade-in" data-terminal-id="${terminal.id}" data-rza-code="${rzaCode}" data-original-index="${index}">
                        <div class="card-body p-3 d-flex align-items-center">
                            <div class="flex-grow-1 row align-items-center">
                                <div class="col-lg-6">
                                    <span class="badge badge-rza ${this.getRzaBadgeClass(rzaCode)} me-2">${rzaCode}</span>
                                    <span class="text-muted">${terminal.deviceDescription || 'Терминал'}</span>
                                </div>
                                <div class="col-lg-3 text-center">
                                    <div class="input-group">
                                        <span class="input-group-text bg-light border-end-0">${rzaCode}</span>
                                        <input type="number" class="form-control form-control-number border-start-0 terminal-number" min="1" placeholder="№" value="${terminal.suggestedNumber || ''}">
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
                })

                // Закрываем группу
                containersHTML += `</div>`;
            }

            // Обновляем содержимое контейнера
            $('#terminalsContainer').html(containersHTML);

            // Обновляем отображение полных номеров
            this.updateFullNumbers();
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

    // Метод для расчета предлагаемых номеров
    calculateSuggestedNumbers: function(terminalsByRzaCode) {
      // Для каждой группы терминалов
      for (const rzaCode in terminalsByRzaCode) {
          const terminals = terminalsByRzaCode[rzaCode];

          // Получение существующих номеров для этого типа терминала
          const existingNumbers = this.getExistingNumbers(rzaCode);

          // Находим максимальный существующий номер
          const maxExistingNumber = existingNumbers.size > 0 ? Math.max(...existingNumbers) : 0;

          // начинаем с номера, следующего за максимальным существующим
          let nextNumber = maxExistingNumber + 1;

          // Присваиваем номера терминалам

      }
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

        // Обновляем счетчик пронумерованных терминалов
        $('#numberedCount').text(numberedCount);
    },

    // Применение нумерации для группы терминалов
    applyGroupNumbering: function(rzaCode) {
        const $startNumberInput = $(`#startNumber${rzaCode}`);
        const startNumber = parseInt($startNumberInput.val(), 10) || 1;

        // Получаем все карточки этого типа
        const $typeCards = $(`.terminal-card[data-rza-code="${rzaCode}"]`);

        // Нумеруем их
        $typeCards.each(function(index) {
            const $numberInput = $(this).find('.terminal-number');
            $numberInput.val(startNumber + index);

            // Подсветка обновленного поля
            $numberInput.addClass('bg-light');
            setTimeout(() => {
                $numberInput.removeClass('bg-light');
            }, 1000);
        });

        this.updateFullNumbers();
        this.reorganizeByNumbers(rzaCode);
    },

    // Сортировка терминалов по коду RZA
    sortByRzaCode: function() {
        // Сортируем группы
        const $containers = $('.rza-group-container').toArray();
        $containers.sort((a, b) => {
            return parseInt($(a).data('rza-code')) - parseInt($(b).data('rza-code'));
        });

        // Удаляем и добавляем группы обратно в отсортированном порядке
        const $terminalsContainer = $('#terminalsContainer');
        $containers.forEach(container => {
            $terminalsContainer.append(container);
        });

        // Внутри каждой группы сортируем карточки
        $containers.forEach(container => {
            const $container = $(container);
            const rzaCode = $container.data('rza-code');
            const $cardsArray = $container.find('.terminal-card').toArray();

            // Сортировка по ID внутри группы
            $cardsArray.sort((a, b) => {
                return parseInt($(a).data('terminal-id')) - parseInt($(b).data('terminal-id'));
            });

            // Удаляем карточки из группы и добавляем в отсортированном порядке
            $cardsArray.forEach(card => {
                $container.append($(card).detach().removeClass('animation-fade-in').addClass('animation-fade-in'));
            });
        });

        this.updateFullNumbers();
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

    // Очистка всех номеров
    clearAllNumbers: function() {
        $('.terminal-number').val('');
        this.updateFullNumbers();
    },

    // Проверка на дублирующиеся номера
    checkForDuplicateNumbers: function() {
        const numbers = {};
        let hasDuplicates = false;

        $('.terminal-card').each(function() {
            const rzaCode = $(this).data('rza-code');
            const $numberInput = $(this).find('.terminal-number');
            const value = $numberInput.val();

            if (value) {
                const key = `${rzaCode}-${value}`;

                if (numbers[key]) {
                    $numberInput.addClass('is-invalid');
                    hasDuplicates = true;
                } else {
                    numbers[key] = true;
                    $numberInput.removeClass('is-invalid');
                }
            } else {
                $numberInput.removeClass('is-invalid');
            }
        });

        return !hasDuplicates;
    },

    // Сохранение присвоенных номеров
    saveAssignedNumbers: function() {
        const self = this;

        // Проверка на дублирующиеся номера
        if (!this.checkForDuplicateNumbers()) {
            TerminalSystem.utils.showToast('Обнаружены дублирующиеся номера терминалов. Пожалуйста, исправьте их перед сохранением.', false);
            return;
        }

        // Собираем данные для отправки
        const terminalData = [];

        $('.terminal-card').each(function() {
            const terminalId = $(this).data('terminal-id');
            const rzaCode = $(this).data('rza-code');
            const $numberInput = $(this).find('.terminal-number');

            if ($numberInput.val()) {
                terminalData.push({
                    id: terminalId,
                    terminal_number: parseInt($numberInput.val())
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
            '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Сохранение...'
        );

        // Отправляем данные на сервер
        $.ajax({
            url: '/save-terminal-numbers/',
            type: 'POST',
            data: {
                terminals: JSON.stringify(terminalData),
                csrfmiddlewaretoken: TerminalSystem.data.csrfToken
            },
            success: function(response) {
                // Закрываем модальное окно
                bootstrap.Modal.getInstance(document.getElementById('assignTerminalNumbersModal')).hide();

                // Обновляем таблицу
                TerminalSystem.DataTables.reloadTable();

                // Показываем уведомление об успехе
                TerminalSystem.utils.showToast('Номера терминалов успешно сохранены', true);
            },
            error: function(xhr) {
                TerminalSystem.utils.showToast('Ошибка при сохранении номеров терминалов', false);
                console.error('Ошибка при сохранении номеров терминалов:', xhr);
            },
            complete: function() {
                // Восстанавливаем кнопку
                $('#saveTerminalNumbers').prop('disabled', false).html(
                    '<i class="fas fa-save me-2"></i>Сохранить'
                );
            }
        });
    }
};