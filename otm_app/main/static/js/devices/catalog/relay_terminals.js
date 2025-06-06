/**
 * @namespace RelayTerminalManager
 * @description Модуль управления таблицей терминалов РЗА
 */
const RelayTerminalManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    /**
     * Конфигурация URL из data-атрибутов
     * @type {Object|null}
     */
    config: null,

    /**
     * Экземпляр DataTable
     * @type {Object|null}
     */
    dataTable: null,

    /**
     * Флаг инициализации
     * @type {boolean}
     */
    isInitialized: false,

    // =========================================================================
    // МЕТОДЫ КОНФИГУРАЦИИ
    // =========================================================================

    /**
     * Загружает конфигурацию из DOM
     * @returns {Object} Объект конфигурации
     */
    loadConfig: function() {
        const configElement = document.getElementById('relay-terminals-config');
        if (!configElement) {
            throw new Error('Элемент конфигурации не найден');
        }
        return configElement.dataset;
    },

    /**
     * Строит URL с заменой ID
     * @param {string} urlTemplate Шаблон URL
     * @param {number} id ID для замены
     * @returns {string} Готовый URL
     */
    buildUrl: function(urlTemplate, id) {
        return urlTemplate.replace('0', id);
    },

    // =========================================================================
    // УТИЛИТЫ
    // =========================================================================

    /**
     * Получает CSRF токен из cookies
     * @param {string} name Имя cookie
     * @returns {string|null} Значение токена
     */
    getCookie: function(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    },

    /**
     * Показывает уведомление
     * @param {string} type Тип уведомления (success, error, warning)
     * @param {string} title Заголовок
     * @param {string} text Текст уведомления
     */
    showNotification: function(type, title, text) {
        Swal.fire(title, text, type);
    },

    /**
     * Показывает диалог подтверждения
     * @param {string} title Заголовок
     * @param {string} text Текст
     * @param {string} confirmText Текст кнопки подтверждения
     * @param {string} cancelText Текст кнопки отмены
     * @returns {Promise} Promise с результатом
     */
    showConfirmDialog: function(title, text, confirmText = 'Да', cancelText = 'Отмена') {
        return Swal.fire({
            title: title,
            text: text,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: confirmText,
            cancelButtonText: cancelText
        });
    },

    // =========================================================================
    // МЕТОДЫ DATATABLE
    // =========================================================================

    /**
     * Инициализирует DataTable
     */
    initDataTable: function() {
        this.dataTable = $('#relay_terminals_table').DataTable({
            scrollX: true,
            scrollCollapse: true,
            fixedColumns: {
                leftColumns: 1
            },
            responsive: false,
            autoWidth: false,
            serverSide: true,
            processing: true,
            searchHighlight: true,
            ajax: {
                url: this.config.dataUrl,
                type: 'GET',
                data: function (d) {
                    d.page = (d.start / d.length) + 1;
                    d.length = d.length;
                }
            },
            columns: [
                {
                    data: null,
                    render: function (data, type, row) {
                        return '<div style="text-align: center;"><input type="checkbox" class="terminal-checkbox" data-id="' + row.id + '"></div>';
                    },
                    orderable: false
                },
                {
                    data: 'id',
                    visible: false,
                    searchable: false,
                    className: 'text-center',
                },
                {
                    data: 'rza_name',
                    className: 'text-center',
                },
                {
                    data: 'rza_short_name',
                    className: 'text-center',
                },
                {
                    data: 'rza_code',
                    className: 'text-center',
                },
                {
                    data: 'device_category',
                    className: 'text-center',
                },
                {
                    data: 'voltage_class',
                    className: 'text-center',
                },
                {
                    data: null,
                    render: function (data, type, row) {
                        return '<div style="text-align: center;">' +
                            '<button class="btn btn-sm btn-outline-secondary text-center me-2 edit-terminal-btn" data-id="' + row.id + '" title="Редактировать">' +
                            '<i class="fas fa-edit"></i></button>' +
                            '<button class="btn btn-sm btn-outline-secondary text-center delete-terminal-btn" data-id="' + row.id + '" title="Удалить">' +
                            '<i class="fas fa-trash-alt"></i></button></div>';
                    }
                }
            ],
            order: [4, 'asc'],
            select: true,
            dom: "<'row mb-3'<'col-sm-12 col-md-6'l><'col-sm-12 col-md-6 d-flex justify-content-md-end'f>>" +
                 "<'row'<'col-sm-12'tr>>" +
                 "<'row mt-3'<'col-sm-12 col-md-5'i><'col-sm-12 col-md-7'p>>",
            aLengthMenu: [[20, 50, 100, -1], [20, 50, 100, "Все"]],
            iDisplayLength: 20,
            language: {
                url: this.config.langUrl,
                search: "",
                searchPlaceholder: "Поиск..."
            },
            initComplete: function (settings, json) {
                $('.dataTables_filter input').addClass('form-control-sm');
                $('.dataTables_length select').addClass('form-select-sm');
            }
        });
    },

    /**
     * Перезагружает данные таблицы
     * @param {boolean} resetPaging Сбросить пагинацию
     * @param {Function} callback Функция вызываемая после перезагрузки
     */
    reloadTable: function(resetPaging = false, callback = null) {
        if (this.dataTable) {
            this.dataTable.ajax.reload(callback, resetPaging);
        }
    },

    // =========================================================================
    // МЕТОДЫ РАБОТЫ С SELECT2
    // =========================================================================

    /**
     * Инициализирует Select2 компоненты
     */
    initSelect2: function() {
        // Select2 для добавления
        $('#newTerminalVoltageClass').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $('#newTerminalVoltageClass').parent(),
            placeholder: "Выберите классы напряжения",
            allowClear: true
        });

        // Select2 для редактирования
        $('#editTerminalVoltageClass').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $('#editTerminalVoltageClass').parent(),
            placeholder: "Выберите классы напряжения",
            allowClear: true
        });
    },

    // =========================================================================
    // МЕТОДЫ РАБОТЫ С ВЫБОРОМ СТРОК
    // =========================================================================

    /**
     * Обновляет видимость кнопки "Удалить выбранные"
     */
    updateDeleteButtonVisibility: function() {
        let checkedBoxes = $('.terminal-checkbox:checked').length;
        $('#deleteSelectedTerminalBtn').toggle(checkedBoxes > 0);
    },

    /**
     * Получает массив ID выбранных элементов
     * @returns {Array} Массив ID
     */
    getSelectedIds: function() {
        return $('.terminal-checkbox:checked').map(function () {
            return $(this).data('id');
        }).get();
    },

    /**
     * Очищает выбор всех чекбоксов
     */
    clearSelection: function() {
        $('.terminal-checkbox').prop('checked', false);
        $('#checkallTerminal').prop('checked', false);
        this.updateDeleteButtonVisibility();
    },

    // =========================================================================
    // AJAX МЕТОДЫ
    // =========================================================================

    /**
     * Получает данные терминала по ID
     * @param {number} terminalId ID терминала
     * @returns {Promise} Promise с данными терминала
     */
    getTerminal: function(terminalId) {
        const url = this.buildUrl(this.config.getTerminalUrl, terminalId);
        return fetch(url).then(response => response.json());
    },

    /**
     * Добавляет новый терминал
     * @param {FormData} formData Данные формы
     * @returns {Promise} Promise с результатом
     */
    addTerminal: function(formData) {
        return fetch(this.config.addUrl, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        }).then(response => response.json());
    },

    /**
     * Редактирует терминал
     * @param {FormData} formData Данные формы
     * @returns {Promise} Promise с результатом
     */
    editTerminal: function(formData) {
        return fetch(this.config.editUrl, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        }).then(response => response.json());
    },

    /**
     * Удаляет один терминал
     * @param {number} terminalId ID терминала
     * @returns {Promise} Promise с результатом
     */
    deleteTerminal: function(terminalId) {
        const url = this.buildUrl(this.config.deleteTerminalUrl, terminalId);
        return fetch(url, {
            method: 'POST',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        }).then(response => response.json());
    },

    /**
     * Удаляет несколько терминалов
     * @param {Array} ids Массив ID терминалов
     * @returns {Promise} Promise с результатом
     */
    deleteMultipleTerminals: function(ids) {
        return $.ajax({
            url: this.config.deleteMultipleUrl,
            type: 'POST',
            data: JSON.stringify({ids: ids}),
            contentType: 'application/json',
            headers: {
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        });
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    /**
     * Инициализирует все обработчики событий
     */
    bindEvents: function() {
        // Кнопка "Добавить"
        $('#addTerminalBtn').click(() => {
            $('#addTerminalModal').modal('show');
        });

        // Сохранение нового терминала
        $('#saveNewTerminal').click(() => {
            this.handleSaveNew();
        });

        // Чекбокс "выбрать все"
        $('#checkallTerminal').on('click', (e) => {
            $('.terminal-checkbox').prop('checked', e.target.checked);
            this.updateDeleteButtonVisibility();
        });

        // Индивидуальные чекбоксы
        $('#relay_terminals_table tbody').on('change', '.terminal-checkbox', () => {
            let allChecked = $('.terminal-checkbox:checked').length === $('.terminal-checkbox').length;
            $('#checkallTerminal').prop('checked', allChecked);
            this.updateDeleteButtonVisibility();
        });

        // Кнопка "Удалить выбранные"
        $('#deleteSelectedTerminalBtn').on('click', () => {
            this.handleDeleteSelected();
        });

        // Кнопки редактирования
        $('#relay_terminals_table').on('click', '.edit-terminal-btn', (e) => {
            let terminalId = $(e.target).closest('button').data('id');
            this.handleEdit(terminalId);
        });

        // Клик по строке таблицы для перехода на детальную страницу
        $('#relay_terminals_table tbody').on('click', 'tr', (e) => {
            // Проверяем, что клик не по кнопкам, чекбоксам или другим интерактивным элементам
            if (!$(e.target).closest('button, input, a').length) {
                let data = this.dataTable.row(e.currentTarget).data();
                if (data && data.id) {
                    // Переходим на страницу детального просмотра
                    window.location.href = `/devices/catalog/devices_relay_terminals/${data.id}/detail/`;
                }
            }
        });

        // Сохранение изменений
        $('#saveEditTerminal').click(() => {
            this.handleSaveEdit();
        });

        // Кнопки удаления
        $('#relay_terminals_table').on('click', '.delete-terminal-btn', (e) => {
            let terminalId = $(e.target).closest('button').data('id');
            this.handleDelete(terminalId);
        });
    },

    // =========================================================================
    // ОБРАБОТЧИКИ ДЕЙСТВИЙ
    // =========================================================================

    /**
     * Обрабатывает сохранение нового терминала
     */
    handleSaveNew: function() {
        let formData = new FormData($('#addTerminalForm')[0]);

        this.addTerminal(formData)
            .then(data => {
                if (data.success) {
                    $('#addTerminalModal').modal('hide');
                    this.reloadTable();
                    this.showNotification('success', 'Сохранено!', 'Новое устройство успешно добавлено.');
                } else {
                    this.showNotification('error', 'Ошибка!', data.error);
                }
            })
            .catch(error => {
                console.error('Ошибка добавления:', error);
                this.showNotification('error', 'Ошибка!', 'Произошла ошибка при добавлении.');
            });
    },

    /**
     * Обрабатывает редактирование терминала
     * @param {number} terminalId ID терминала
     */
    handleEdit: function(terminalId) {
        this.getTerminal(terminalId)
            .then(data => {
                // Заполняем форму
                $('#editTerminalId').val(data.id);
                $('#editTerminalName').val(data.rza_name);
                $('#editTerminalNameRod').val(data.rza_name_rod);
                $('#editTerminalShortName').val(data.rza_short_name || '');
                $('#editTerminalCode').val(data.rza_code || '');
                $('#editTerminalDeviceCategory').val(data.device_category || '');
                $('#editTerminalVoltageClass').val(data.voltage_class || []).trigger('change');

                // Показываем модалку
                $('#editTerminal').modal('show');
            })
            .catch(error => {
                console.error('Ошибка получения данных:', error);
                this.showNotification('error', 'Ошибка!', 'Не удалось загрузить данные терминала.');
            });
    },

    /**
     * Обрабатывает сохранение изменений
     */
    handleSaveEdit: function() {
        let formData = new FormData($('#editTerminalForm')[0]);

        this.editTerminal(formData)
            .then(data => {
                if (data.success) {
                    $('#editTerminal').modal('hide');
                    this.reloadTable();
                    this.showNotification('success', 'Сохранено!', 'Изменения были успешно сохранены.');
                } else {
                    this.showNotification('error', 'Ошибка!', data.error);
                }
            })
            .catch(error => {
                console.error('Ошибка редактирования:', error);
                this.showNotification('error', 'Ошибка!', 'Произошла ошибка при сохранении.');
            });
    },

    /**
     * Обрабатывает удаление одного терминала
     * @param {number} terminalId ID терминала
     */
    handleDelete: function(terminalId) {
        this.showConfirmDialog(
            'Вы уверены?',
            'Удаление этого устройства может повлиять на другие объекты, включая заказы!',
            'Да, удалить!',
            'Отмена'
        ).then((result) => {
            if (result.isConfirmed) {
                this.deleteTerminal(terminalId)
                    .then(data => {
                        if (data.success) {
                            this.reloadTable();
                            this.showNotification('success', 'Удалено!', 'Устройство было успешно удалено.');
                        } else {
                            this.showNotification('error', 'Ошибка!', data.error);
                        }
                    })
                    .catch(error => {
                        console.error('Ошибка удаления:', error);
                        this.showNotification('error', 'Ошибка!', 'Произошла ошибка при удалении.');
                    });
            }
        });
    },

    /**
     * Обрабатывает удаление выбранных терминалов
     */
    handleDeleteSelected: function() {
        let selectedIds = this.getSelectedIds();

        if (selectedIds.length === 0) return;

        this.showConfirmDialog(
            'Вы уверены?',
            `Вы собираетесь удалить ${selectedIds.length} устройств. Это действие нельзя отменить!`,
            'Да, удалить!',
            'Отмена'
        ).then((result) => {
            if (result.isConfirmed) {
                this.deleteMultipleTerminals(selectedIds)
                    .then(response => {
                        if (response.success) {
                            this.showNotification('success', 'Удалено!', 'Выбранные устройства были успешно удалены.');
                            this.reloadTable(false, () => {
                                this.clearSelection();
                            });
                        } else {
                            this.showNotification('error', 'Ошибка!',
                                response.error || 'Не удалось удалить выбранные устройства, возможно они используются в заказах.');
                        }
                    })
                    .catch(error => {
                        console.error('Ошибка массового удаления:', error);
                        let errorMessage = 'Произошла ошибка при попытке удаления.';
                        if (error.responseJSON && error.responseJSON.error) {
                            errorMessage = error.responseJSON.error;
                        }
                        this.showNotification('error', 'Ошибка!', errorMessage);
                    });
            }
        });
    },

    // =========================================================================
    // ГЛАВНАЯ ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    /**
     * Инициализирует весь модуль
     * @returns {boolean} true если успешно, false если ошибка
     */
    init: function() {
        try {
            // Проверяем повторную инициализацию
            if (this.isInitialized) {
                console.warn('RelayTerminalManager уже инициализирован');
                return false;
            }

            // 1. Загружаем конфигурацию
            this.config = this.loadConfig();

            // 2. Инициализируем DataTable
            this.initDataTable();

            // 3. Инициализируем Select2
            this.initSelect2();

            // 4. Привязываем обработчики событий
            this.bindEvents();

            // Отмечаем как инициализированный
            this.isInitialized = true;

            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации модуля:', error);
            return false;
        }
    }
};

// =============================================================================
// АВТОЗАПУСК
// =============================================================================

/**
 * Автоматическая инициализация при загрузке DOM
 */
$(document).ready(function() {
    RelayTerminalManager.init();
});
