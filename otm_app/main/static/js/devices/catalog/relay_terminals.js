$(document).ready(function () {
    // Получаем конфигурацию
    const config = document.getElementById('relay-terminals-config').dataset;

    let terminalTable = $('#relay_terminals_table').DataTable({
        scrollX: true,
        scrollCollapse: true,      // чтобы тело таблицы «сжималось» по высоте
        fixedColumns: {
            leftColumns: 1         // зафиксировать первый столбец
        },
        // отключаем авто-адаптацию (чтобы на мобилках был горизонтальный скролл, а не «съёживание»)
        responsive: false,
        autoWidth: false,
        serverSide: true,
        processing: true,
        searchHighlight: true,
        ajax: {
            url: config.dataUrl,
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
                    return '<div style="text-align: center;"> <button class="btn btn-sm btn-outline-secondary text-center me-2 edit-terminal-btn" data-id="' + row.id + '" title="Редактировать"><i class="fas fa-edit"></i></button>' +
                        '<button class="btn btn-sm btn-outline-secondary text-center delete-terminal-btn" data-id="' + row.id + '" title="Удалить"><i class="fas fa-trash-alt"></i></button></div>';
                }
            }
        ],
        order: [3, 'asc'],
        select: true,
        dom: "<'row mb-3'<'col-sm-12 col-md-6'l><'col-sm-12 col-md-6 d-flex justify-content-md-end'f>>" +
             "<'row'<'col-sm-12'tr>>" +
             "<'row mt-3'<'col-sm-12 col-md-5'i><'col-sm-12 col-md-7'p>>",
        "aLengthMenu": [[20, 50, 100, -1], [20, 50, 100, "Все"]],
        "iDisplayLength": 20,
        language: {
            url: config.langUrl,
            search: "",
            searchPlaceholder: "Поиск..."
        },
        initComplete: function (settings, json) {
            // Применяем стили к элементам управления DataTables
            $('.dataTables_filter input').addClass('form-control-sm');
            $('.dataTables_length select').addClass('form-select-sm');
        },
    });

    $('#newTerminalVoltageClass').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#newTerminalVoltageClass').parent(),
        placeholder: "Выберите классы напряжения",
        allowClear: true
    });

    $('#editTerminalVoltageClass').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#editTerminalVoltageClass').parent(),
        placeholder: "Выберите классы напряжения",
        allowClear: true
    });

    // Обработчик для кнопки "Добавить"
    $('#addTerminalBtn').click(function() {
        $('#addTerminalModal').modal('show');
    });

    // Обработка сохранения нового заказчика
    $('#saveNewTerminal').click(function () {
        let formData = new FormData($('#addTerminalForm')[0]);
        fetch(config.addUrl, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                $('#addTerminalModal').modal('hide');
                terminalTable.ajax.reload(null, false);
                Swal.fire(
                    'Сохранено!',
                    'Новое устройство успешно добавлено.',
                    'success'
                );
            } else {
                Swal.fire(
                    'Ошибка!',
                    data.error,
                    'error'
                );
            }
        });
    });

    // Функция для обновления видимости кнопки "Удалить выбранные"
    function updateDeleteButtonTerminalVisibility() {
        let checkedBoxes = $('.terminal-checkbox:checked').length;
        $('#deleteSelectedTerminalBtn').toggle(checkedBoxes > 0);
    }

    // Обработчик для чекбокса "выбрать все"
    $('#checkallTerminal').on('click', function () {
        $('.terminal-checkbox').prop('checked', this.checked);
        updateDeleteButtonTerminalVisibility();
    });

    // Обновление состояния чекбокса "выбрать все" и видимости кнопки "Удалить выбранные" при изменении отдельных чекбоксов
    $('#relay_terminals_table tbody').on('change', '.terminal-checkbox', function () {
        let allChecked = $('.terminal-checkbox:checked').length === $('.terminal-checkbox').length;
        $('#checkallTerminal').prop('checked', allChecked);
        updateDeleteButtonTerminalVisibility();
    });

    // Обработчик для кнопки "Удалить выбранные"
    $('#deleteSelectedTerminalBtn').on('click', function () {
        let selectedIds = $('.terminal-checkbox:checked').map(function () {
            return $(this).data('id');
        }).get();

        if (selectedIds.length > 0) {
            Swal.fire({
                title: 'Вы уверены?',
                text: "Вы собираетесь удалить " + selectedIds.length + " устройств. Это действие нельзя отменить!",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Да, удалить!',
                cancelButtonText: 'Отмена'
            }).then((result) => {
                if (result.isConfirmed) {
                    $.ajax({
                        url: config.deleteMultipleUrl,
                        type: 'POST',
                        data: JSON.stringify({ids: selectedIds}),
                        contentType: 'application/json',
                        headers: {
                            'X-CSRFToken': getCookie('csrftoken')
                        },
                        success: function (response) {
                            if (response.success) {
                                Swal.fire(
                                    'Удалено!',
                                    'Выбранные устройства были успешно удалены.',
                                    'success'
                                );
                                // Перезагрузка таблицы
                                terminalTable.ajax.reload(function () {
                                    // Снять отметки со всех чекбоксов после перезагрузки
                                    $('.terminal-checkbox').prop('checked', false);
                                    // Обновить видимость кнопки
                                    updateDeleteButtonTerminalVisibility();
                                });
                            } else {
                                Swal.fire(
                                    'Ошибка!',
                                    response.error || 'Не удалось удалить выбранные устройства, возможно они используются в заказах.',
                                    'error'
                                );
                            }
                        },
                        error: function (xhr, status, error) {
                            let errorMessage = 'Произошла ошибка при попытке удаления.';
                            if (xhr.responseJSON && xhr.responseJSON.error) {
                                errorMessage = xhr.responseJSON.error;
                            }
                            Swal.fire(
                                'Ошибка!',
                                errorMessage,
                                'error'
                            );
                        }
                    });
                }
            });
        }
    });

    // Обработка кнопки редактирования
    $('#relay_terminals_table').on('click', '.edit-terminal-btn', function () {
        let terminalId = $(this).data('id');
        const urlTemplate = config.getTerminalUrl;
        const url = urlTemplate.replace('0', terminalId);
        fetch(url)
            .then(response => response.json())
            .then(data => {

                $('#editTerminalId').val(data.id);
                $('#editTerminalName').val(data.rza_name);
                $('#editTerminalNameRod').val(data.rza_name_rod);
                $('#editTerminalShortName').val(data.rza_short_name || '');
                $('#editTerminalCode').val(data.rza_code || '');
                $('#editTerminalDeviceCategory').val(data.device_category || '');
                $('#editTerminalVoltageClass').val(data.voltage_class || '');

                // Установим выбранные значения для Select2 и обновим его
                $('#editTerminalVoltageClass').val(data.voltage_class || []).trigger('change');

                new bootstrap.Modal(document.getElementById('editTerminal')).show();
            });
    });

    // Обработка сохранения изменений
    $('#saveEditTerminal').click(function () {
        let formData = new FormData($('#editTerminalForm')[0]);
        fetch(config.editUrl, {
            method: 'POST',
            body: formData,
            headers: {
                'X-CSRFToken': getCookie('csrftoken')
            }
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    $('#editTerminal').modal('hide');
                    terminalTable.ajax.reload(null, false);
                    Swal.fire(
                        'Сохранено!',
                        'Изменения были успешно сохранены.',
                        'success'
                    );
                } else {
                    Swal.fire(
                        'Ошибка!',
                        data.error,
                        'error'
                    );
                }
            });
    });

    // Обработка кнопки удаления
    $('#relay_terminals_table').on('click', '.delete-terminal-btn', function () {
        let terminalId = $(this).data('id');
        const urlTemplate = config.deleteTerminalUrl;
        const url = urlTemplate.replace('0', terminalId);
        Swal.fire({
            title: 'Вы уверены?',
            text: "Удаление этого устройства может повлиять на другие объекты, включая заказы!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Да, удалить!',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
                fetch(url, {
                    method: 'POST',
                    headers: {
                        'X-CSRFToken': getCookie('csrftoken')
                    }
                })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            terminalTable.ajax.reload(null, false);
                            Swal.fire(
                                'Удалено!',
                                'Устройство было успешно удалено.',
                                'success'
                            );
                        } else {
                            Swal.fire(
                                'Ошибка!',
                                data.error,
                                'error'
                            );
                        }
                    });
            }
        });
    });

    // Функция для получения CSRF токена
    function getCookie(name) {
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
    }
});