/**
 * Модуль для работы с привязкой номеров терминалов (основной модуль)
 */
TerminalSystem.AssignNumbers = {
    // Флаг наличия терминалов без номеров
    hasTerminalsWithoutNumbers: false,

    // Инициализация модуля
    init: function() {
        this.checkTerminalsWithoutNumbers();
        this.initUI();
        this.initModals();
        this.createModal();

        // Инициализируем подмодули
        TerminalSystem.AssignNumbering.init(this);
        TerminalSystem.AssignValidation.init(this);
        TerminalSystem.AssignAPI.init(this);
    },

    // Инициализация UI элементов
    initUI: function() {
        const self = this;

        // Инициализируем tooltips Bootstrap
        var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });

        // Обработчик для кнопки привязки номеров терминалам
        $('#assignTerminalNumbersBtn').on('click', function() {
            self.openAssignModal();
        });

        // Коллапсирование групп
        $(document).on('click', '.rza-group-header', function(e) {
            // Предотвращаем срабатывание, если клик был по элементам управления
            if ($(e.target).closest('.rza-group-controls').length) {
                return;
            }

            const $container = $(this).closest('.rza-group-container');
            $container.toggleClass('collapsed');

            // Если группа свернута, добавляем индикатор
            if (!$container.find('.collapse-indicator').length) {
                $(this).find('.rza-group-info').prepend(
                    '<i class="fas fa-chevron-down collapse-indicator me-2"></i>'
                );
            }
        });
    },

    // Инициализация модальных окон
    initModals: function() {
        const self = this;

        // Добавляем обработчики для модального окна (они будут привязаны после создания модального окна)
        $(document).on('click', '#saveTerminalNumbers', function() {
            TerminalSystem.AssignAPI.saveAssignedNumbers();
        });

        // Обработчики для групповых кнопок применения нумерации
        $(document).on('click', '.apply-numbering', function() {
            const rzaCode = $(this).data('rza-code');
            TerminalSystem.AssignNumbering.applyGroupNumbering(rzaCode);
            // Проверяем на ошибки после нумерации
            TerminalSystem.AssignValidation.handleFormChanges();
        });

        // Обработчик для кнопки очистки всех номеров (с SweetAlert2)
        $(document).on('click', '#clearAllNumbers', function() {
            // Подсчитываем количество заполненных номеров
            let filledCount = 0;
            $('.terminal-number').each(function() {
                if ($(this).val().trim() !== '') {
                    filledCount++;
                }
            });

            if (filledCount === 0) {
                TerminalSystem.utils.showToast('Нет номеров для очистки', false);
                return;
            }

            Swal.fire({
                title: 'Очистить все номера?',
                text: `Будет очищено ${filledCount} номеров терминалов. Это действие нельзя будет отменить.`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Да, очистить все',
                cancelButtonText: 'Отмена',
                reverseButtons: true,
                backdrop: `
                    rgba(0,0,0,0.4)
                    center
                    no-repeat
                `
            }).then((result) => {
                if (result.isConfirmed) {
                    // Очищаем все номера в карточках во всех группах
                    $('.rza-group-container').each(function() {
                        const $container = $(this);
                        const $wrapper = $container.find('.terminals-wrapper');
                        $wrapper.find('.terminal-number').val('');
                        $wrapper.find('.full-number').text('');
                    });

                    // Очищаем все сообщения об ошибках
                    TerminalSystem.AssignValidation.clearAllErrorMessages();

                    TerminalSystem.AssignNumbering.updateFullNumbers();
                    TerminalSystem.AssignValidation.updateSaveButtonState();
                    TerminalSystem.AssignValidation.handleFormChanges();

                    // Показываем успешное уведомление
                    Swal.fire({
                        icon: 'success',
                        title: 'Готово!',
                        text: `Очищено ${filledCount} номеров`,
                        showConfirmButton: false,
                        timer: 2000,
                        toast: true,
                        position: 'top-end',
                        timerProgressBar: true
                    });
                }
            });
        });

        // Обработчики для кнопок очистки отдельных номеров
        $(document).on('click', '.clear-number', function() {
            const $card = $(this).closest('.terminal-card');
            const $input = $card.find('.terminal-number');
            $input.val('');

            // Очищаем сообщения об ошибках
            TerminalSystem.AssignValidation.clearErrorMessages($card);

            TerminalSystem.AssignNumbering.updateFullNumbers();
            TerminalSystem.AssignValidation.updateSaveButtonState();
            TerminalSystem.AssignValidation.handleFormChanges();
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
            TerminalSystem.AssignValidation.clearErrorMessages($card);

            // Обновляем ТОЛЬКО конкретную карточку
            TerminalSystem.AssignNumbering.updateFullNumbers($card);

            // Обновляем состояние кнопки и проверяем ошибки
            TerminalSystem.AssignValidation.updateSaveButtonState();
            TerminalSystem.AssignValidation.handleFormChanges();
        });

        // Обработчик для автонумерации
        $(document).on('click', '#autoNumbering', function() {
            TerminalSystem.AssignNumbering.applyAutoNumbering();
            // Проверяем на ошибки после автонумерации
            TerminalSystem.AssignValidation.handleFormChanges();
        });

        // Обработчик сортировки для группы
        $(document).on('click', '.sort-group', function(e) {
            e.preventDefault();
            const rzaCode = $(this).data('rza-code');
            TerminalSystem.AssignNumbering.sortGroupByNumbers(rzaCode);

            // Закрываем dropdown
            $(this).closest('.dropdown').find('.dropdown-toggle').dropdown('hide');
        });

        // Обработчик автонумерации для группы
        $(document).on('click', '.auto-number-group', function(e) {
            e.preventDefault();
            const rzaCode = $(this).data('rza-code');
            TerminalSystem.AssignNumbering.autoNumberGroup(rzaCode);

            // Закрываем dropdown
            $(this).closest('.dropdown').find('.dropdown-toggle').dropdown('hide');
        });

        // Обработчик очистки группы
        $(document).on('click', '.clear-group', function(e) {
            e.preventDefault();
            const rzaCode = $(this).data('rza-code');

            // Показываем красивое подтверждение через SweetAlert2
            Swal.fire({
                title: 'Подтвердите действие',
                text: `Вы уверены, что хотите очистить все номера в серии ${rzaCode}?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Да, очистить',
                cancelButtonText: 'Отмена',
                reverseButtons: true
            }).then((result) => {
                if (result.isConfirmed) {
                    TerminalSystem.AssignNumbering.clearGroupNumbers(rzaCode);
                }
            });

            // Закрываем dropdown
            $(this).closest('.dropdown').find('.dropdown-toggle').dropdown('hide');
        });
    },

    // Метод для проверки наличия терминалов без номеров
    checkTerminalsWithoutNumbers: function() {
        const self = this;

        // Получаем номер заказа из URL
        const currentUrl = TerminalSystem.data.orderUrl;
        const orderNumber = currentUrl.split('/')[currentUrl.split('/').indexOf('order') + 1];

        // Формируем URL для запроса
        const apiUrl = `/devices/get_terminals_without_numbers/${orderNumber}/`;

        // Выполняем запрос с использованием Fetch API
        fetch(apiUrl, {
            method: 'GET',
            headers: {
                'X-CSRFToken': TerminalSystem.data.csrfToken,
                'Content-Type': 'application/json'
            }
        }).then(response => {
            if (!response.ok) {
                throw new Error('Ошибка сети: ' + response.status);
            }
            return response.json();
        }).then(data => {
            // Проверяем наличие терминалов без номеров
            const terminalsWithoutNumbers = data.data && data.data.length > 0;

            // Сохраняем флаг наличия терминалов без номеров
            this.hasTerminalsWithoutNumbers = terminalsWithoutNumbers;

            // Показываем или скрываем кнопку в зависимости от наличия терминалов без номеров
            if (this.hasTerminalsWithoutNumbers) {
                $('.action-panel').show();
            } else {
                $('.action-panel').hide();
            }
        }).catch(error => {
            console.error('Ошибка при получении терминалов без номеров:', error);
            // В случае ошибки скрываем кнопку
            $('.action-panel').hide();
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
                                <button class="btn btn-sm btn-outline-secondary" id="autoNumbering" title="Нумеровать терминалы автоматически">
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

    // Открытие модального окна привязки номеров
    openAssignModal: function() {
        const self = this;

        // Получаем номер заказа из URL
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
                device_id: terminal.device_id || '',
                suggestedNumber: null
            }));

            // Обновляем счетчик общего количества терминалов
            $('#totalCount').text(terminalsWithoutNumbers.length);

            // Группируем терминалы по rzaCode
            const terminalsByRzaCode = this.groupTerminalsByRzaCode(terminalsWithoutNumbers);

            // Формируем HTML для каждой группы
            let containersHTML = '';

            for (const rzaCode in terminalsByRzaCode) {
                const terminals = terminalsByRzaCode[rzaCode];

                // Формируем CSS-класс для группы
                const colorClass = this.getRzaColorClass(rzaCode);

                // Начинаем группу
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
                            
                            <!-- Кнопка действий с выпадающим меню -->
                            <div class="dropdown rza-actions-dropdown">
                                <button class="btn btn-outline-secondary dropdown-toggle rza-actions-btn" type="button" 
                                        data-bs-toggle="dropdown" aria-expanded="false" title="Действия с группой">
                                    <i class="fas fa-cog rza-actions-icon"></i>
                                </button>
                                <ul class="dropdown-menu dropdown-menu-end rza-actions-menu">
                                    <li>
                                        <a class="dropdown-item rza-action-item sort-group" href="#" data-rza-code="${rzaCode}">
                                            <i class="fas fa-sort-numeric-down me-2 text-secondary rza-action-icon"></i>Сортировать
                                        </a>
                                    </li>
                                    <li>
                                        <a class="dropdown-item rza-action-item auto-number-group" href="#" data-rza-code="${rzaCode}">
                                            <i class="fas fa-magic me-2 text-secondary rza-action-icon"></i>Автонумерация
                                        </a>
                                    </li>
                                    <li><hr class="dropdown-divider rza-action-divider"></li>
                                    <li>
                                        <a class="dropdown-item rza-action-item clear-group" href="#" data-rza-code="${rzaCode}">
                                            <i class="fas fa-eraser me-2 text-secondary rza-action-icon"></i>Очистить номера
                                        </a>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Новый wrapper для терминалов -->
                    <div class="terminals-wrapper">`;

                // Карточки терминалов (теперь ВНУТРИ группы)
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
                    </div>`;
                });

                // Закрываем wrapper и группу
                containersHTML += `
                    </div>
                </div>`;
            }

            // Обновляем содержимое контейнера
            $('#terminalsContainer').html(containersHTML);

            // Обновляем отображение полных номеров
            TerminalSystem.AssignNumbering.updateFullNumbers();

            // Проверяем дубликаты
            TerminalSystem.AssignValidation.updateSaveButtonState();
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

    // Вспомогательные методы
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
    }
};
