$(document).ready(function () {
    const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;
    const orderUrl = document.getElementById('orderDetailDeviceDatatableDataUrl').getAttribute('data-url');
    const orderLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');
    
    let table = $('#device_table').DataTable({
        processing: true,
        serverSide: true,
        stateSave: true,
        ajax: orderUrl,
        columnDefs: [
            {
                data: "id",
                targets: 0,
                orderable: false,
                render: function (data, type, row) {
                    return `<input type="checkbox" name="checkbox-group" class="order-checkbox row-checkbox">`;
                }
            },
            {
                data: null,
                targets: 1,
                className: "terminal-number",
                render: function (data, type, row) {
                    // Если номер терминала отсутствует, возвращаем пустую строку
                    if (!row.terminal_number) return '';

                    // Извлекаем числовую часть RZA_CODE после последней точки
                    const rzaCode = row.terminal_code?.split('.').pop() || ''; // "Бреслер-0107.200" → "200"

                    // Форматируем номер: RZA_CODE + 4 цифры с ведущими нулями
                    const paddedNumber = String(row.terminal_number).padStart(4, '0');
                    return `${rzaCode}${paddedNumber}`;
                }
            },
            {
                data: "terminal_code",
                targets: 2
            },
            {
                data: "terminal_name",
                targets: 3
            },
            {
                data: null,
                targets: -1,
                orderable: false,
                render: function (data, type, row) {
                    return `
                    <div style="text-align: center;">
                        <button id="order-button-edit" class="btn btn-sm btn-outline-dark text-center me-2 edit-terminal-btn" data-id="${row.id}" data-bs-target="#editTerminalModal" title="Редактировать">
                            <i class="fas fa-edit"></i>
                        </button>
                    </div>
                    `;
                }
            }
        ],
        language: {
            url: orderLang,
        },
        searching: true,
        paging: true,
        ordering: true,
        info: true,
        autoWidth: false,
        responsive: true,
        dom: 'lfrtip',
    });
    
    // Обновление таблицы
    $('#DeviceInfo-tab').on('show.bs.tab', function (e) {
        table.ajax.url(orderUrl).load();
    });
    
    // Обновление размеров таблицы после разворачивания аккордеона
    $('#deviceTableCollapse').on('shown.bs.collapse', function () {
        table.columns.adjust().draw();
    });
    
    // Обработчик для чекбокса в заголовке таблицы
    $('#device_table thead').on('change', '.header-checkbox', function () {
        const isChecked = $(this).is(':checked');
        $('#device_table tbody .row-checkbox').prop('checked', isChecked);
    });
    
    // Обработчик для чекбоксов в строках таблицы
    $('#device_table tbody').on('change', '.row-checkbox', function () {
        const totalCheckboxes = $('#device_table tbody .row-checkbox').length;
        const checkedCheckboxes = $('#device_table tbody .row-checkbox:checked').length;
        $('#device_table thead .header-checkbox').prop('checked', totalCheckboxes === checkedCheckboxes);
    });
    
    // При перерисовке таблицы обновляем состояние кнопок
    table.on('draw', function () {
        // Сбросить чекбокс в заголовке
        $('#device_table thead .header-checkbox').prop('checked', false);
        // Сбросить все чекбоксы в теле таблицы
        $('#device_table tbody .row-checkbox').prop('checked', false);
    });
    
    // Сбрасываем выбор при сворачивании/разворачивании аккордеона
    $('#deviceTableCollapse').on('hide.bs.collapse show.bs.collapse', function () {
        resetSelection();
    });
    
    // Функция для сброса состояния чекбоксов и кнопок
    function resetSelection() {
        // Сбросить чекбокс в заголовке
        $('#device_table thead .header-checkbox').prop('checked', false);
        // Сбросить все чекбоксы в теле таблицы
        $('#device_table tbody .row-checkbox').prop('checked', false);
    }
    
    
    // Обработчик на кнопку "Редактировать" терминал
    $(document).on('click', '#order-button-edit', function () {
        let terminalId = $(this).data('id');
        const terminalNumberInput = $('#terminalNumber');
        console.log(terminalId);
        
        let terminalRow = $(this).closest('tr');
        console.log(terminalRow);
        let terminalNumber = terminalRow.find('.terminal-number').text().trim();
        console.log(terminalNumber);

        // Сбрасываем содержимое модального окна перед открытием
        resetModal();
        
        // Удаляем все предыдущие алерты
        $('#editTerminalModal .modal-body').find('.alert').remove();
        
        // Открываем модальное окно
        $('#editTerminalModal').modal('show');
        
        let modalBody = $('#editTerminalModal .modal-body');
        
        if (!terminalNumber) {
            const alertHtml = `
                <div class="alert alert-warning alert-dismissible fade show mb-3" role="alert">
                    <div>
                        <strong>Внимание!</strong> Назначьте номер терминала.
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                </div>
            `;
            modalBody.prepend(alertHtml);
        }
        
        $.ajax({
            url: `/devices/get_terminal_data/${terminalId}/`,
            type: 'GET',
            success: function (data) {
                console.log(data);
                let rzaCode = data.data.rza_code;

                let terminalFullNumber = $('#terminalFullNumber');
                let modalBody = $('#editTerminalModal .modal-body');

                // Сохраняем terminal_device_id в атрибут
                terminalNumberInput.attr('data-terminal-device-id', data.data.terminal_device_id);
                
                // Если была создана базовая модификация "00"
                if (data.data.mod_00_created) {
                    const alertHtml = `
                        <div class="alert alert-info alert-dismissible fade show mb-3" role="alert">
                            <div>
                                <strong>Внимание!</strong> Для данного устройства не было найдено ни одной модификации.
                                Автоматически создана базовая модификация «00».
                                Если вам нужна другая модификация, обратитесь к администратору.
                            </div>
                            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                        </div>
                    `;
                    modalBody.prepend(alertHtml);
                }
                
                terminalNumberInput.val(data.data.terminal_number);
                if (!terminalNumberInput.attr('data-rza-code')) {
                    terminalNumberInput.attr('data-rza-code', data.data.rza_code);
                }

                // Обновляем поле "Полный номер терминала"
                const inputValue = terminalNumberInput.val().trim();
                if (inputValue === '') {
                    terminalFullNumber.val(''); // Пустое значение, если номер не указан
                } else {
                    const paddedNumber = inputValue.padStart(4, '0');
                    const fullNumber = rzaCode + paddedNumber;
                    terminalFullNumber.val(fullNumber);
                }
                
                let parametersContainer = $('#parameters-container');
                parametersContainer.empty();
                
                // Достаем текущие значения параметров
                let selectedValues = data.data.terminal_param_values;
                
                function createParameterGroup(param, level = 0) {
                    let groupDiv = $('<div>').addClass(`parameter-group level-${level} mb-3`).attr('data-param-id', param.id);
                    let headerDiv = $('<div>').addClass('parameter-header d-flex align-items-center cursor-pointer bg-light p-2 rounded');
                    
                    let toggleIcon = $('<i>').addClass('fas fa-chevron-down me-2');
                    let headerText = $('<span>').addClass('fw-bold').text(param.name);
                    
                    headerDiv.append(toggleIcon).append(headerText);
                    groupDiv.append(headerDiv);
                    
                    let contentDiv = $('<div>').addClass('parameter-content mt-2 ms-4');
                    if (level > 0) {
                        contentDiv.hide();
                        toggleIcon.removeClass('fa-chevron-down').addClass('fa-chevron-right');
                    }
                    
                    if (param.children.length > 0) {
                        param.children.forEach(child => {
                            contentDiv.append(createParameterGroup(child, level + 1));
                        });
                    } else if (param.values.length > 0) {
                        let checkboxGroup = $('<div>').addClass('d-flex flex-wrap gap-2');
                        param.values.forEach(value => {
                            let label = $('<label>').addClass('btn btn-outline-secondary');
                            let checkbox = $('<input>').attr({
                                type: 'checkbox',
                                name: `param-${param.id}`,
                                value: value,
                                id: `param-${param.id}-${value}`,
                                'data-param-id': param.id,
                                'data-level': level
                            }).addClass('btn-check parameter-checkbox');
                            
                            // Отмечаем чекбокс, если значение совпадает с уже выбранным
                            if (selectedValues[param.id] === value) {
                                checkbox.prop('checked', true).attr('data-selected-before', true);
                                label.addClass('active');
                            }
                            
                            label.append(checkbox).append(value);
                            checkboxGroup.append(label);
                        });
                        contentDiv.append(checkboxGroup);
                    }
                    
                    groupDiv.append(contentDiv);
                    
                    headerDiv.on('click', function (e) {
                        e.stopPropagation();
                        toggleIcon.toggleClass('fa-chevron-right fa-chevron-down');
                        contentDiv.slideToggle();
                    });
                    
                    return groupDiv;
                }
                
                data.data.parameters.forEach(function (param) {
                    parametersContainer.append(createParameterGroup(param));
                });
                
                // Обработчик для чекбоксов
                parametersContainer.on('change', '.parameter-checkbox', function () {
                    let $this = $(this);
                    let paramId = $this.data('param-id');
                    let $rootGroup = $this.closest('.parameter-group.level-0');
                    
                    // Снимаем выделение со всех чекбоксов в корневой группе
                    $rootGroup.find('.parameter-checkbox').not(this).prop('checked', false).closest('label').removeClass('active');
                    
                    if ($this.is(':checked')) {
                        $this.closest('label').addClass('active');
                    } else {
                        $this.closest('label').removeClass('active');
                    }
                    
                    // Обновляем состояние родительских групп
                    updateParentGroups($rootGroup);
                });
                
                function updateParentGroups($group) {
                    let $parentGroup = $group.parent().closest('.parameter-group');
                    if ($parentGroup.length) {
                        let hasChecked = $group.find('.parameter-checkbox:checked').length > 0;
                        $parentGroup.find('> .parameter-header .parameter-checkbox').prop('checked', hasChecked).closest('label').toggleClass('active', hasChecked);
                        updateParentGroups($parentGroup);
                    }
                }
                
                // Сохранение данных для дальнейшего использования
                $('#parameters-container').data('parameters', data.data.parameters);
                
                // Добавляем валидацию поля terminalNumber
                terminalNumberInput.off('input').on('input', function () {
                    const terminalNumberInput = $(this);
                    const terminalFullNumber = $('#terminalFullNumber');
                    const rzaCode = terminalNumberInput.attr('data-rza-code')
                    const terminalDeviceId = terminalNumberInput.attr('data-terminal-device-id'); // ID устройства (DeviceRZA)
                    const maxDigits = 4  // Количество цифр после RZA_CODE

                    // Получаем введеное значение
                    let inputValue = terminalNumberInput.val().trim().replace(/^0+/, ''); // Удаляем ведущие нули

                    // Сбрасываем ошибки если поле пустое
                    if (inputValue === "") {
                        terminalNumberInput.removeClass('is-invalid');
                        $('#terminalNumberError').hide();
                        terminalFullNumber.val('');
                        return;
                    }

                    // Запрещаем ввод 0 и нечисловых символов
                    if (!/^[1-9]\d*$/.test(inputValue)) {
                        terminalNumberInput.addClass('is-invalid');
                        $('#terminalNumberError').text('Номер должен быть положительным числом (например: 1, 2, 100).').show();
                        terminalFullNumber.val('');
                        return;
                    }

                    // Проверяем, что число не превышает допустимое количество цифр
                    if (inputValue.length > maxDigits) {
                        terminalNumberInput.addClass('is-invalid');
                        $('#terminalNumberError').text(`Номер должен содержать не более ${maxDigits} цифр.`).show();
                        terminalFullNumber.val('');
                        return;
                    }

                    // Обновляем значение в поле (удалив ведущие нули)
                    terminalNumberInput.val(inputValue);

                    // Если все в порядке, убираем ошибку
                    terminalNumberInput.removeClass('is-invalid');
                    $('#terminalNumberError').hide();

                    // Дополняем введенное число нулями до 4 цифр
                    const paddedNumber = inputValue.padStart(maxDigits, '0');

                    // Формируем полный номер терминала
                    const fullNumber = rzaCode + paddedNumber;
                    terminalFullNumber.val(fullNumber);

                    // Проверка уникальности номера терминала через AJAX
                    $.ajax({
                        url: `/devices/check_terminal_number_uniqueness/`,
                        type: 'GET',
                        data: {
                            terminal_number: inputValue, // Проверяем уникальность номера
                            terminal_device_id: terminalDeviceId, // ID устройства (DeviceRZA)
                            current_terminal_id: terminalId // ID текущего редактируемого терминала, чтобы исключить его из проверки
                        },
                        success: function (response) {
                            if (response.exists) {
                                terminalNumberInput.addClass('is-invalid');
                                $('#terminalNumberError').text(`Терминал с номером ${fullNumber} уже существует.`).show();
                            } else {
                                terminalNumberInput.removeClass('is-invalid');
                                $('#terminalNumberError').hide();
                            }
                        },
                        error: function () {
                            console.error('Ошибка при проверке уникальности номера терминала.');
                        }
                    });
                });
            },
            error: function (xhr, status, error) {
                // Закрываем модальное окно при ошибке
                $('#editTerminalModal').modal('hide');
                console.error('Ошибка при загрузке данных терминала:', error);
                showToast('Ошибка при загрузке данных терминала: ' + error, false);
                
                
            }
        });
        
        // Сброс ошибок и полей при закрытии модального окна
        $('#editTerminalModal').on('hidden.bs.modal', function () {
            // Сброс ошибки валидации номера терминала
            $('#saveTerminalButton').popover('dispose');
            if (popoverTimeout) {
                console.log('Вижу таймаут')
                clearTimeout(popoverTimeout);
                popoverTimeout = null;
            }
            $('#terminalNumber').removeClass('is-invalid');
            $('#terminal-number-error').hide();
            
            // Сброс кнопки "Свернуть/развернуть все"
            areParametersCollapsed = false;
            $('#toggleAllParameters').text('Свернуть все');
            
            
        });
        
        // Обработчик для кнопки "Сохранить" в модальном окне редактирования терминала
        $('#saveTerminalButton').off('click').on('click', function () {
            saveTerminal(terminalId);
        });
    });
    
    // Функция для сброса модального окна
    function resetModal() {
        // Очистка полей формы
        const terminalNumberInput = $('#terminalNumber');
        terminalNumberInput.val('').removeClass('is-invalid');
        terminalNumberInput.removeAttr('data-rza-code');
        $('#terminal-number-error').hide();
        $('#parameters-container').empty();
        $('#parameters-container').data('parameters', null);
    }
    
    // Функция для создания и отображения toast-уведомления
    function showToast(message, isSuccess = true) {
        const toastContainer = $('.toast-container');
        const toastId = 'toast-' + Date.now();
        const toastHTML = `
            <div id="${toastId}" class="toast" role="alert" aria-live="assertive" aria-atomic="true">
                <div class="toast-header ${isSuccess ? 'bg-success' : 'bg-danger'} text-white">
                    <strong class="me-auto">${isSuccess ? 'Успешно' : 'Ошибка'}</strong>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Закрыть"></button>
                </div>
                <div class="toast-body">
                    ${message}
                </div>
            </div>
        `;
        toastContainer.append(toastHTML);
        const toastElement = $(`#${toastId}`);
        const toast = new bootstrap.Toast(toastElement[0], {
            autohide: true,
            delay: 2500
        });
        toast.show();
        
        // Удаляем toast из DOM после того, как он исчезнет
        toastElement.on('hidden.bs.toast', function () {
            $(this).remove();
        });
    }
    
    // Функция для показа Popover с ошибкой
    let popoverTimeout = null;  // Переменная для хранения таймера Popover
    function showValidationPopover(selector, message) {
        // Удаляем существующий Popover, если он есть
        $(selector).popover('dispose');
        
        // Очищаем предыдущий таймер, если он существует
        if (popoverTimeout) {
            clearTimeout(popoverTimeout);
            popoverTimeout = null;
        }
        
        // Создаем Popover
        $(selector).popover({
            content: message,
            placement: 'top',
            trigger: 'manual',
            template: '<div class="popover bs-popover-right" role="tooltip"><div class="popover-arrow"></div><div class="popover-body text-danger"></div></div>'
        }).popover('show');
        
        // Скрываем Popover через 3 секунды
        popoverTimeout = setTimeout(function () {
            $(selector).popover('dispose');
            popoverTimeout = null;  // Обнуляем таймер после завершения
        }, 3000);
    }
    
    // Функция для сохранения параметров терминала
    function saveTerminal(terminalId) {
        const terminalNumberInput = $('#terminalNumber');
        const inputValue = terminalNumberInput.val().trim(); // Берем значение из первого поля

        // Преобразуем в число или null, если поле пустое
        const terminalNumber = inputValue ? parseInt(inputValue, 10) : null;

        // Валидация только если значение не пустое
        if (inputValue !== "") {
            const maxDigits = 4;
            if (isNaN(terminalNumber) || terminalNumber < 1 || inputValue.length > maxDigits) {
                showValidationPopover(
                    '#saveTerminalButton',
                    `Номер должен быть положительным числом (1-${'9'.repeat(maxDigits)}).`
                );
                return;
            }
        }

        // Формируем данные для отправки
        let formData = {
            terminal_number: terminalNumber, // Используем номер из первого поля
            parameters: {}
        };

        $('.parameter-checkbox:checked').each(function () {
            let $this = $(this);
            let paramId = $this.data('param-id');
            formData.parameters[paramId] = $this.val();
        });

        console.log('Данные для отправки:', formData);
        $.ajax({
            url: `/devices/save_terminal_data/${terminalId}/`,
            type: 'POST',
            headers: {
                'X-CSRFToken': csrftoken
            },
            data: JSON.stringify(formData),
            contentType: 'application/json',
            success: function (response) {
                if (response.status === 'success') {
                    console.log('Данные успешно сохранены');
                    $('#editTerminalModal').modal('hide');  // Закрываем модальное окно
                    table.ajax.reload(null, false);
                    showToast(`Терминал успешно сохранен`, true);
                } else {
                    console.error('Ошибка:', response.message);
                    showValidationPopover('#saveTerminalButton', response.message || 'Произошла ошибка при сохранении терминала');
                }
            },
            error: function (xhr, status, error) {
                console.error('Ошибка при сохранении данных терминала:', error);
                console.log(xhr.responseText);
                showToast('Произошла ошибка при сохранении терминала', false);
            }
        });
    }
    
    // Переменная для отслеживания состояния
    let areParametersCollapsed = false;
    
    // Обработчик для кнопки "Свернуть/Развернуть все"
    $('#toggleAllParameters').off('click').on('click', function (e) {
        e.preventDefault();
        const $button = $(this);
        const $parameterContents = $('.parameter-content');
        const $toggleIcons = $('.parameter-header i');
        
        if (areParametersCollapsed) {
            // Если параметры свернуты, развернем их
            $parameterContents.slideDown();
            $toggleIcons.removeClass('fa-chevron-right').addClass('fa-chevron-down');
            $button.text('Свернуть все');
            areParametersCollapsed = false;
        } else {
            // Если параметры развернуты, свернем их
            $parameterContents.slideUp();
            $toggleIcons.removeClass('fa-chevron-down').addClass('fa-chevron-right');
            $button.text('Развернуть все');
            areParametersCollapsed = true;
        }
    });
    
    
    // Функция для обновления плавающей панели действий
    const $deviceTable = $('#device_table');
    const $deviceAccordion = $('#deviceTableCollapse .accordion-body');
    const $floatingActionBar = $('#floatingActionBar');
    
    function updateFloatingActionBar() {
        const selectedCount = $deviceTable.find('tbody .row-checkbox:checked').length;
        if (selectedCount > 0) {
            $('#selectedCount').text(selectedCount + ' выбрано');
            $floatingActionBar.fadeIn();
            
            // Позиционирование панели относительно таблицы
            const tableBottom = $deviceTable.offset().top + $deviceTable.outerHeight();
            const windowBottom = $(window).scrollTop() + $(window).height();
            const barTop = Math.min(tableBottom, windowBottom) - $floatingActionBar.outerHeight() - 20;
            
            $floatingActionBar.css({
                position: 'absolute',
                top: barTop,
                bottom: 'auto'
            });
        } else {
            $floatingActionBar.fadeOut();
        }
    }
    
    // Обработчик для чекбокса в заголовке таблицы
    $deviceTable.find('thead').on('change', '.header-checkbox', function () {
        const isChecked = $(this).is(':checked');
        $deviceTable.find('tbody .row-checkbox').prop('checked', isChecked);
        updateFloatingActionBar();
    });
    
    // Обработчик для чекбоксов в строках таблицы
    $deviceTable.find('tbody').on('change', '.row-checkbox', function () {
        const totalCheckboxes = $deviceTable.find('tbody .row-checkbox').length;
        const checkedCheckboxes = $deviceTable.find('tbody .row-checkbox:checked').length;
        $deviceTable.find('thead .header-checkbox').prop('checked', totalCheckboxes === checkedCheckboxes);
        updateFloatingActionBar();
    });
    
    table.on('draw', function () {
        updateFloatingActionBar();
    });
    
    
    // Обработчик для кнопки закрытия
    $('#closeActionBar').on('click', function () {
        $deviceTable.find('.row-checkbox, .header-checkbox').prop('checked', false);
        updateFloatingActionBar();
    });
    
    // Обработчики для остальных кнопок
    $('#moreActions').on('click', function () {
        console.log('Нажата кнопка "Ещё"');
    });
    
    $('#printSelected').on('click', function () {
        console.log('Нажата кнопка "Печать"');
    });
    
    $('#editSelected').on('click', function () {
        console.log('Нажата кнопка "Редактировать"');
        // Здесь можно добавить логику для редактирования выбранных элементов
    });
    
    $('#deleteSelected').on('click', function () {
        console.log('Нажата кнопка "Удалить"');
        // Здесь можно добавить логику для удаления выбранных элементов
    });
    
    // Обновление позиции при прокрутке
    $(window).on('scroll', updateFloatingActionBar);
    
    // Обновление при изменении размеров окна
    $(window).on('resize', updateFloatingActionBar);
    
    // Обновление размеров таблицы после разворачивания аккордеона
    $('#deviceTableCollapse').on('shown.bs.collapse', updateFloatingActionBar);
    
    // Сбрасываем выбор при сворачивании/разворачивании аккордеона
    $('#deviceTableCollapse').on('hide.bs.collapse show.bs.collapse', function () {
        $deviceTable.find('.row-checkbox, .header-checkbox').prop('checked', false);
        updateFloatingActionBar();
    });
    
    
    // Таблица шкафов
    // let cabinetsTableInitialized = false;
    // $('#cabinetsTableCollapse').on('shown.bs.collapse', function () {
    //     if (!cabinetsTableInitialized) {
    //         let cabinet_table = $('#cabinets_table').DataTable({
    //             processing: false,
    //             initComplete: function (settings, json) {
    //                 // Плавно отображаем таблицу
    //                 $('#cabinets_table').css('opacity', '1');
    //             },
    //             language: {
    //                 url: '{% static "json/datatables_ru.json" %}',
    //             },
    //             searching: true,
    //             paging: true,
    //             ordering: true,
    //             info: true,
    //             autoWidth: false,
    //             responsive: true,
    //
    //         })
    //         cabinetsTableInitialized = true; // предотвращаем повторную инициализацию
    //
    //         // Принудительно пересчитываем размеры столбцов
    //         cabinetsTable.columns.adjust().draw();
    //     } else {
    //         // Если таблица уже инициализирована, просто пересчитываем размеры при каждом открытии
    //         $('#cabinets_table').DataTable().columns.adjust().draw();
    //     }
    // });
});
