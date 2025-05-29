/**
 * DataTables - модуль для работы с таблицами
 */
TerminalSystem.DataTables = {
    table: null,

    init: function() {
        const self = this;

        // Инициализация таблицы терминалов
        this.table = $('#device_table').DataTable({
            scrollX: true,
            scrollCollapse: true,      // чтобы тело таблицы «сжималось» по высоте
            fixedColumns: {
                leftColumns: 1         // зафиксировать первый столбец
            },
            // отключаем авто-адаптацию (чтобы на мобилках был горизонтальный скролл, а не «съёживание»)
            responsive: false,
            autoWidth: false,
            processing: true,
            serverSide: true,
            searchHighlight: true,
            // stateSave: true, // Сохраняет состояние таблицы (сортировка, фильтр, страница и т.д.) в localStorage
            ajax: TerminalSystem.data.orderUrl,
            columnDefs: [
                {
                    data: "id",
                    targets: 0,
                    orderable: false,
                    render: function (data, type, row) {
                        return '<div style="text-align: center;"><input type="checkbox" class="terminal-checkbox row-checkbox" data-id="' + row.id + '"></div>';
                    }
                },
                {
                    data: null,
                    targets: 1,
                    className: "terminal-number text-center",
                    render: function (data, type, row) {
                        // Если номер терминала отсутствует, возвращаем пустую строку
                        if (!row.terminal_number) return '';

                        // Ищем последовательность "0107." и извлекаем часть после неё до следующей точки
                        let rzaCode = '';
                        const terminalCode = row.terminal_code || '';

                        // Ищем индекс подстроки "0107."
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
                            // Если "0107." не найдено, используем прежнюю логику (берём часть после последней точки)
                            rzaCode = terminalCode.split('.').pop() || '';
                        }

                        // Форматируем номер: RZA_CODE + 4 цифры с ведущими нулями
                        const paddedNumber = String(row.terminal_number).padStart(4, '0');
                        return `${rzaCode}${paddedNumber}`;
                    }
                },
                {
                    data: "terminal_code",
                    targets: 2,
                    className: 'text-center',
                },
                {
                    data: "terminal_name",
                    targets: 3,
                    className: 'text-center',
                },
                {
                    data: null,
                    targets: 4,
                    orderable: false,
                    render: function (data, type, row) {
                        return `
                        <div style="text-align: center;">
                            <button id="order-button-edit" class="btn btn-sm btn-outline-secondary text-center me-2 edit-terminal-btn" data-id="${row.id}" data-bs-target="#editTerminalModal" title="Редактировать">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                        `;
                    }
                }
            ],
            order: [[2, 'asc']],
            select: true,
            language: {
                url: TerminalSystem.data.orderLang,
                search: "",
                searchPlaceholder: "Поиск..."
            },
            dom: "<'row mb-3'<'col-sm-12 col-md-6'l><'col-sm-12 col-md-6 d-flex justify-content-md-end'f>>" +
                 "<'row'<'col-sm-12'tr>>" +
                 "<'row mt-3'<'col-sm-12 col-md-5'i><'col-sm-12 col-md-7'p>>",
            "aLengthMenu": [[20, 50, 100, -1], [20, 50, 100, "Все"]],
            "iDisplayLength": 20,
            initComplete: function (settings, json) {
                // Применяем стили к элементам управления DataTables
                $('.dataTables_filter input').addClass('form-control-sm');
                $('.dataTables_length select').addClass('form-select-sm');
            },
        });

        // При перерисовке таблицы обновляем состояние кнопок и элементов
        this.table.on('draw', function () {
            // Сбросить чекбокс в заголовке
            $('#device_table thead .header-checkbox').prop('checked', false);

            // Сбросить все чекбоксы в теле таблицы
            $('#device_table tbody .row-checkbox').prop('checked', false);

            // Анимация появления строк
            $('#device_table tbody tr').each(function(index) {
                $(this).css('opacity', 0);
                $(this).animate({ opacity: 1 }, 100 + (index * 50));
            });
        });

        // Обработчик чекбокса в заголовке
        $('#device_table thead').on('change', '.header-checkbox', function () {
            const isChecked = $(this).is(':checked');
            $('#device_table tbody .row-checkbox').prop('checked', isChecked);
        });

        // Обработчик на кнопку "Редактировать" терминал
        $(document).on('click', '#order-button-edit', function () {
            const terminalId = $(this).data('id');
            TerminalSystem.Modal.openEditModal(terminalId);
        });

        // Обновление при разворачивании аккордеона
        $('#deviceTableCollapse').on('shown.bs.collapse', function () {
            self.getTable().columns.adjust().draw();
        });

        // Сбрасываем выбор при сворачивании/разворачивании аккордеона
        $('#deviceTableCollapse').on('hide.bs.collapse show.bs.collapse', function () {
            self.resetSelection();
        });
    },

    // Получение текущего экземпляра таблицы
    getTable: function() {
        return this.table;
    },

    // Перезагрузка данных таблицы
    reloadTable: function() {
        this.table.ajax.reload(null, false);
    },

    // Функция для сброса состояния чекбоксов и кнопок
    resetSelection: function() {
        // Сбросить чекбокс в заголовке
        $('#device_table thead .header-checkbox').prop('checked', false);
        // Сбросить все чекбоксы в теле таблицы
        $('#device_table tbody .row-checkbox').prop('checked', false);
    }
};
