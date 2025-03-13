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
                    console.log('rzaCode= ', rzaCode)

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

        // Сбрасываем содержимое модального окна перед открытием
        resetModal();

        // Удаляем все предыдущие алерты
        $('#editTerminalModal .modal-body').find('.alert').remove();

        // Открываем модальное окно
        $('#editTerminalModal').modal('show');

        let modalBody = $('#editTerminalModal .modal-body');

        // Определяем, установлен ли номер терминала
        let terminalRow = $(this).closest('tr');
        let terminalNumber = terminalRow.find('.terminal-number').text().trim();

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

        // Загружаем данные терминала
        $.ajax({
            url: `/devices/get_terminal_data/${terminalId}/`,
            type: 'GET',
            beforeSend: function() {
                // Показываем анимацию загрузки
                $('#parameters-container').html(`
                    <div class="text-center p-5 text-muted">
                        <i class="fas fa-circle-notch fa-spin fa-2x mb-3"></i>
                        <p>Загрузка параметров...</p>
                    </div>
                `);
            },
            success: function (data) {
                // Обновляем модель данных терминала
                updateTerminalDataModel(data);

                let rzaCode = data.data.rza_code;

                let terminalFullNumber = $('#terminalFullNumber');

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

                // Устанавливаем значение номера терминала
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

                // Отображаем параметры
                let parametersContainer = $('#parameters-container');
                parametersContainer.empty();

                // Добавляем контейнер с анимацией скелетона (имитация загрузки)
                const skeletonHtml = Array(data.data.parameters.length)
                    .fill('')
                    .map(() => `
                        <div class="skeleton-parameter mb-3">
                            <div class="skeleton-header d-flex align-items-center p-2 bg-light">
                                <div class="skeleton-icon me-2" style="width: 15px; height: 15px; background-color: #e9ecef; border-radius: 50%;"></div>
                                <div class="skeleton-text" style="width: 70%; height: 18px; background-color: #e9ecef; border-radius: 4px;"></div>
                            </div>
                        </div>
                    `)
                    .join('');

                parametersContainer.html(skeletonHtml);

                // С небольшой задержкой заменяем скелетон на реальные данные
                setTimeout(() => {
                    parametersContainer.empty();
                    data.data.parameters.forEach(function(param) {
                        parametersContainer.append(createParameterGroup(param));
                    });
                }, 300);

                // Сохранение данных для дальнейшего использования
                $('#parameters-container').data('parameters', data.data.parameters);

                // Устанавливаем обработчики событий для параметров
                setupParameterHandlers();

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
                clearTimeout(popoverTimeout);
                popoverTimeout = null;
            }
            $('#terminalNumber').removeClass('is-invalid');
            $('#terminalNumberError').hide();

            // Сброс кнопки "Свернуть/развернуть все"
            areParametersCollapsed = false;
            $('#toggleAllParameters').text('Свернуть все');

            // Сбрасываем флаг изменений при полном закрытии окна
            hasUnsavedChanges = false;
        });

        // Обработчик для кнопки "Сохранить" в модальном окне редактирования терминала
        $('#saveTerminalButton').off('click').on('click', function () {
            saveTerminal(terminalId);
        });
    });

    // Функция создания группы параметров (рекурсивная)
    function createParameterGroup(param, level = 0, rootParam = null) {
        // Получаем текущий объект terminalData
        let terminalData = $('#editTerminalModal').data('terminalData') || { parameters: {}, compositeParameters: {} };

        // Запоминаем корневой параметр для группировки
        const currentRootParam = level === 0 ? param : rootParam;

        // Генерируем имя группы для радио-кнопок - используем ID корневого параметра
        // для всего дерева его подпараметров
        const groupName = `param-root-${currentRootParam.id}`;

        // Создаем элементы группы параметров
        let groupDiv = $('<div>')
            .addClass(`parameter-group level-${level} mb-3`)
            .attr('data-param-id', param.id)
            .attr('data-level', level)
            .attr('data-root-param-id', currentRootParam.id); // Добавляем атрибут для отслеживания

        let headerDiv = $('<div>')
            .addClass('parameter-header d-flex align-items-center cursor-pointer p-2 rounded')
            .addClass(level === 0 ? 'bg-light border-bottom' : '');

        let toggleIcon = $('<i>').addClass('fas fa-chevron-down me-2 text-secondary');

        let headerText = $('<span>')
            .addClass(level === 0 ? 'fw-bold' : '')
            .text(param.name);

        headerDiv.append(toggleIcon).append(headerText);
        groupDiv.append(headerDiv);

        let contentDiv = $('<div>').addClass('parameter-content mt-2 ms-4');

        // Добавляем вертикальную линию для вложенных уровней
        if (level > 0) {
            contentDiv.addClass('border-start border-secondary-subtle ps-3');
        }

        // Все параметры и их подпараметры изначально раскрыты
        contentDiv.show();
        toggleIcon.addClass('fa-chevron-down').removeClass('fa-chevron-right');

        // Рекурсивно добавляем дочерние параметры с передачей корневого параметра
        if (param.children && param.children.length > 0) {
            param.children.forEach(child => {
                contentDiv.append(createParameterGroup(child, level + 1, currentRootParam));
            });
        } else if (param.parameter_type === 'composite') {
            //Обработка составных параметров
            contentDiv.append(createCompositeParameterContent(param));
        } else if (param.values && param.values.length > 0) {
            // Получаем сохраненные данные для этого параметра
            let paramData = terminalData.parameters[param.id] || null;

            if (param.parameter_type === 'custom') {
                // === ОБРАБОТКА CUSTOM ПАРАМЕТРОВ ===

                // Проверяем, есть ли только одно значение с пользовательским вводом
                const hasOnlyCustomValue = param.values.length === 1 && param.values[0].is_custom_value === true;

                // КЛЮЧЕВОЕ ИЗМЕНЕНИЕ: Для подпараметров всегда показываем радиокнопки,
                // для основных параметров - следуем прежней логике
                if (hasOnlyCustomValue && level === 0) {
                    // Если это основной параметр (level=0) с одним пользовательским значением,
                    // сразу показываем поле ввода, без радиокнопки
                    let customInputGroup = $('<div>').addClass('custom-value-input input-group mb-2 mt-2');
                    let customInputIcon = $('<span>').addClass('input-group-text bg-light border-end-0')
                        .html('<i class="fas fa-keyboard text-secondary"></i>');
                    let customInput = $('<input>').attr({
                        type: 'text',
                        placeholder: 'Введите своё значение',
                        'data-param-id': param.id,
                        'data-root-param-id': currentRootParam.id,
                        'data-value-id': param.values[0].id
                    }).addClass('form-control border-start-0 custom-value-input');

                    // Устанавливаем значение если оно было
                    if (paramData && paramData.isCustom && paramData.value) {
                        customInput.val(paramData.value);
                    }

                    customInputGroup.append(customInputIcon).append(customInput);
                    contentDiv.append(customInputGroup);

                    // Обновляем данные модели
                    if (paramData && paramData.isCustom && paramData.value) {
                        // Данные уже установлены
                    } else {
                        // Данные не установлены, но мы всё равно обновляем модель, чтобы отметить,
                        // что это пользовательский ввод
                        updateParameterValue(param.id, null, true, '', param.values[0].id);
                    }
                } else {
                    // Для подпараметров (level > 0) ИЛИ параметров с несколькими вариантами,
                    // показываем радио-кнопки
                    let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2 mb-2');

                    // Определяем выбранное значение и его тип
                    let isCustomValueSelected = paramData && paramData.isCustom;
                    let selectedValue = paramData ? paramData.value : null;
                    let selectedValueId = paramData ? paramData.valueId : null;

                    // Создаем радиокнопки для всех возможных вариантов
                    param.values.forEach(item => {
                        let value = item.value;
                        let isCustomOption = item.is_custom_value === true;
                        let optionText = isCustomOption ? (value === null || value === '' ? 'Другое (по согласованию)' : value) : value;

                        // Для безопасного создания ID
                        let safeValue = value || (isCustomOption ? 'custom_empty_value' : 'default_empty_value');
                        let safeId = String(safeValue).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
                        if (!safeId) safeId = 'radio_' + Date.now();

                        let radioId = `${groupName}-${param.id}-${safeId}`;

                        let label = $('<label>').addClass('btn btn-outline-secondary position-relative');
                        let radio = $('<input>').attr({
                            type: 'radio',
                            name: groupName,
                            value: safeValue,
                            id: radioId,
                            'data-param-id': param.id,
                            'data-root-param-id': currentRootParam.id,
                            'data-level': level,
                            'data-param-type': 'custom',
                            'data-is-custom-option': isCustomOption,
                            'data-value-id': item.id
                        }).addClass('btn-check parameter-radio');

                        // Определяем, выбрана ли эта опция
                        let isSelected = false;

                        if (isCustomOption && isCustomValueSelected) {
                            // Если это "Другое" и выбрано пользовательское значение
                            isSelected = true;
                        } else if (!isCustomOption && !isCustomValueSelected && selectedValue === value) {
                            // Если это предустановленное значение, и оно совпадает с выбранным
                            isSelected = true;
                        }

                        if (isSelected) {
                            radio.prop('checked', true);
                            label.addClass('active');

                            // Добавляем оранжевую индикацию выбранного элемента
                            label.css('border-color', '#fd7e14');
                        }

                        label.append(radio).append(optionText);
                        radioGroup.append(label);
                    });

                    contentDiv.append(radioGroup);

                    // Для случаев с пользовательским вводом - создаем поле ввода
                    if (param.values.some(item => item.is_custom_value === true)) {
                        let customInputGroup = $('<div>').addClass('custom-value-input input-group mb-2 mt-2');
                        let customInputIcon = $('<span>').addClass('input-group-text bg-light border-end-0')
                            .html('<i class="fas fa-keyboard text-secondary"></i>');
                        let customInput = $('<input>').attr({
                            type: 'text',
                            placeholder: 'Введите своё значение',
                            'data-param-id': param.id,
                            'data-root-param-id': currentRootParam.id
                        }).addClass('form-control border-start-0 custom-value-input');

                        // Устанавливаем значение и видимость поля ввода
                        if (isCustomValueSelected && selectedValue) {
                            customInput.val(selectedValue);
                            customInputGroup.show();
                        } else {
                            customInputGroup.hide();
                        }

                        customInputGroup.append(customInputIcon).append(customInput);
                        contentDiv.append(customInputGroup);
                    }
                }
            } else if (param.parameter_type === 'select' || param.parameter_type === 'composite') {
                // === ОБРАБОТКА SELECT И COMPOSITE ПАРАМЕТРОВ ===
                let radioGroup = $('<div>').addClass('d-flex flex-wrap gap-2');

                // Определяем выбранное значение
                let selectedValue = paramData ? paramData.value : null;

                param.values.forEach(item => {
                    let valueText = item.value;
                    let label = $('<label>').addClass('btn btn-outline-secondary');
                    let radio = $('<input>').attr({
                        type: 'radio',
                        name: groupName, // Используем имя группы от корневого параметра
                        value: valueText,
                        id: `${groupName}-${param.id}-${valueText.replace(/\s+/g, '_')}`,
                        'data-param-id': param.id,
                        'data-root-param-id': currentRootParam.id, // Добавляем атрибут корневого параметра
                        'data-level': level,
                        'data-param-type': 'select'
                    }).addClass('btn-check parameter-radio');

                    // Определяем, выбран ли этот вариант
                    let isSelected = selectedValue === valueText;

                    if (isSelected) {
                        radio.prop('checked', true);
                        label.addClass('active');

                        // Добавляем оранжевую индикацию выбранного элемента
                        label.css('border-color', '#fd7e14');
                    }

                    label.append(radio).append(valueText);
                    radioGroup.append(label);
                });

                contentDiv.append(radioGroup);
            }
        }

        groupDiv.append(contentDiv);

        // Обработчик для сворачивания/разворачивания группы
        headerDiv.on('click', function (e) {
            e.stopPropagation();
            toggleIcon.toggleClass('fa-chevron-right fa-chevron-down');
            contentDiv.slideToggle();
        });

        return groupDiv;
    }

    // Функция создания содержимого составного параметра в виде таблицы
    function createCompositeParameterContent(param) {
        // Получаем текущий объект terminalData
        let terminalData = $('#editTerminalModal').data('terminalData') || { parameters: {}, compositeParameters: {} };

        // Получаем существующие группы значений для данного параметра
        const compositeValues = terminalData.compositeParameters[param.id] || {};

        // Контейнер для всего содержимого составного параметра
        let container = $('<div>').addClass('composite-parameter-container');

        // Создаем заголовок с информацией о количестве и кнопкой добавления
        let header = $('<div>').addClass('d-flex justify-content-between align-items-center mb-2');
        let counter = $('<small>').addClass('text-muted').text(`Всего элементов: ${Object.keys(compositeValues).length}`);
        header.append(counter);

        // Кнопка добавления
        if (param.can_add_multiple) {
            let addButton = $('<button>')
                .addClass('btn btn-sm btn-outline-secondary')
                .attr('type', 'button')
                .attr('data-param-id', param.id)
                .html('<i class="fas fa-plus me-1"></i>Добавить')
                .on('click', function() {
                    // Создаем новую строку в таблице
                    addNewCompositeRow(param, tableBody);

                    // Обновляем счетчик
                    const rowCount = tableBody.children().length;
                    counter.text(`Всего элементов: ${rowCount}`);
                });

            header.append(addButton);
        }

        container.append(header);

        // Создаем таблицу
        let tableWrapper = $('<div>').addClass('table-responsive');
        let table = $('<table>').addClass('table table-bordered table-sm composite-table');
        let tableHead = $('<thead>').addClass('table-light');
        let tableBody = $('<tbody>');

        // Создаем заголовки таблицы
        let headerRow = $('<tr>');

        // Добавляем колонку с действиями
        headerRow.append($('<th>').addClass('text-center').css('width', '60px').text('Действия'));

        // Добавляем заголовки для всех полей составного параметра
        if (param.composite_fields && param.composite_fields.length > 0) {
            param.composite_fields.forEach(field => {
                // Создаем сокращенное название и полное для всплывающей подсказки
                let shortName = shortenFieldName(field.name);

                let th = $('<th>')
                    .attr('data-bs-toggle', 'tooltip')
                    .attr('title', field.name)
                    .text(shortName);

                headerRow.append(th);
            });
        }

        tableHead.append(headerRow);
        table.append(tableHead).append(tableBody);
        tableWrapper.append(table);
        container.append(tableWrapper);

        // Добавляем существующие группы в таблицу
        for (const groupId in compositeValues) {
            addCompositeRowWithData(param, tableBody, groupId, compositeValues[groupId]);
        }

        // Если нет существующих групп и нельзя добавлять несколько, создаем одну группу
        if (Object.keys(compositeValues).length === 0) {
            addNewCompositeRow(param, tableBody);
        }

        // Инициализируем всплывающие подсказки
        $('[data-bs-toggle="tooltip"]').tooltip();

        return container;
    }

    // Функция для сокращения названия поля
    function shortenFieldName(fieldName) {
        // Словарь сокращений для типичных названий полей
        const abbreviations = {
            'Наименование присоединения': 'Наим. присоед.',
            'Коэффициент трансформации': 'Коэф. трансф.',
            'Фиксация присоединения': 'Фикс. присоед.',
            'Тип измерительного ТН': 'Тип ТН',
            'Номинальная мощность электродвигателя': 'Ном. мощн.',
            'Тип управления': 'Тип упр.',
            'Номинал резистора': 'Ном. резистора',
            'диапазон регулирования': 'Диап. рег.'
        };

        // Если есть в словаре - используем сокращение, иначе оставляем как есть
        return abbreviations[fieldName] || fieldName;
    }

    // Функция для добавления новой строки в таблицу
    function addNewCompositeRow(param, tableBody) {
        addCompositeRowWithData(param, tableBody, 'new', { field_values: {} });
    }

    // Функция для добавления строки с данными в таблицу
    function addCompositeRowWithData(param, tableBody, groupId, groupData) {
        const fieldValues = groupData.field_values || {};

        // Создаем строку таблицы
        let row = $('<tr>')
            .attr('data-param-id', param.id)
            .attr('data-group-id', groupId);

        // Добавляем ячейку с кнопками действий
        let actionsCell = $('<td>').addClass('text-center');

        // Кнопки действий (удаление и возможно другие)
        let actionsGroup = $('<div>').addClass('btn-group btn-group-sm');

        if (param.can_add_multiple) {
            let deleteButton = $('<button>')
                .addClass('btn btn-sm btn-outline-danger')
                .attr('type', 'button')
                .html('<i class="fas fa-trash-alt"></i>')
                .attr('data-bs-toggle', 'tooltip')
                .attr('title', 'Удалить')
                .on('click', function() {
                    // Запрашиваем подтверждение перед удалением
                    Swal.fire({
                        title: 'Удалить этот элемент?',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#dc3545',
                        cancelButtonColor: '#6c757d',
                        confirmButtonText: 'Да, удалить',
                        cancelButtonText: 'Отмена'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            // Удаляем строку из DOM
                            row.remove();

                            // Удаляем группу из модели данных
                            let terminalData = $('#editTerminalModal').data('terminalData');
                            if (terminalData && terminalData.compositeParameters[param.id]) {
                                delete terminalData.compositeParameters[param.id][groupId];
                                $('#editTerminalModal').data('terminalData', terminalData);
                                hasUnsavedChanges = true;
                            }

                            // Обновляем счетчик элементов
                            const rowCount = tableBody.children().length;
                            $(this).closest('.composite-parameter-container')
                                   .find('small.text-muted')
                                   .text(`Всего элементов: ${rowCount}`);
                        }
                    });
                });

            actionsGroup.append(deleteButton);
        }

        actionsCell.append(actionsGroup);
        row.append(actionsCell);

        // Добавляем ячейки для всех полей составного параметра
        if (param.composite_fields && param.composite_fields.length > 0) {
            param.composite_fields.forEach(field => {
                let cell = $('<td>');

                // Создаем соответствующий тип элемента управления в зависимости от типа поля
                if (field.field_type === 'text' || field.field_type === 'number') {
                    let inputType = field.field_type === 'number' ? 'number' : 'text';
                    let input = $('<input>')
                        .addClass('form-control form-control-sm')
                        .attr({
                            'type': inputType,
                            'data-param-id': param.id,
                            'data-group-id': groupId,
                            'data-field-id': field.id
                        })
                        .val(fieldValues[field.id] || '')
                        .on('input', function() {
                            updateCompositeFieldValue(param.id, groupId, field.id, $(this).val());
                        });

                    cell.append(input);
                } else if (field.field_type === 'select') {
                    // Для полей выбора создаем группу кнопок
                    if (field.values && field.values.length > 0) {
                        let valueContainer = $('<div>').addClass('btn-group btn-group-sm d-flex');

                        // Определяем тип выбора: radio или checkbox
                        const inputType = field.selection_type === 'checkbox' ? 'checkbox' : 'radio';

                        field.values.forEach(item => {
                            let value = item.value;
                            let label = $('<label>').addClass('btn btn-outline-secondary btn-sm flex-fill');
                            let input = $('<input>').attr({
                                'type': inputType,
                                'name': `composite-${param.id}-${groupId}-${field.id}`,
                                'value': value,
                                'id': `composite-${param.id}-${groupId}-${field.id}-${value.replace(/\s+/g, '_')}`,
                                'data-param-id': param.id,
                                'data-group-id': groupId,
                                'data-field-id': field.id
                            }).addClass('btn-check composite-field-input');

                            // Если это значение уже выбрано
                            const fieldValuesArray = (fieldValues[field.id] || '').split(',').map(v => v.trim());
                            if (fieldValuesArray.includes(value)) {
                                input.prop('checked', true);
                                label.addClass('active');
                                label.css('border-color', '#fd7e14');
                            }

                            input.on('change', function() {
                                if (inputType === 'radio') {
                                    updateCompositeFieldValue(param.id, groupId, field.id, value);

                                    // Обновляем стили радиокнопок
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]`).each(function() {
                                        const $label = $(this).closest('label');
                                        $label.toggleClass('active', $(this).is(':checked'));
                                        $label.css('border-color', $(this).is(':checked') ? '#fd7e14' : '');
                                    });
                                } else {
                                    // Для чекбоксов собираем все выбранные значения
                                    const selectedValues = [];
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]:checked`).each(function() {
                                        selectedValues.push($(this).val());
                                    });

                                    updateCompositeFieldValue(param.id, groupId, field.id, selectedValues.join(', '));

                                    // Обновляем стили чекбоксов
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]`).each(function() {
                                        const $label = $(this).closest('label');
                                        $label.toggleClass('active', $(this).is(':checked'));
                                        $label.css('border-color', $(this).is(':checked') ? '#fd7e14' : '');
                                    });
                                }
                            });

                            // Укорачиваем название для компактности
                            let shortValue = value.length > 10 ? value.substring(0, 10) : value;
                            label.append(input).append(shortValue);
                            label.attr('title', value); // Добавляем полное название как подсказку
                            valueContainer.append(label);
                        });

                        cell.append(valueContainer);
                    }
                }

                row.append(cell);
            });
        }

        tableBody.append(row);
    }

    // Функция создания группы составного параметра
    function createCompositeGroup(param, groupId, groupData) {
        const fieldValues = groupData.field_values || {};

        // Создаем карточку для группы в более компактном стиле
        let card = $('<div>')
            .addClass('card mb-2 composite-group')
            .attr('data-param-id', param.id)
            .attr('data-group-id', groupId);

        // Заголовок карточки (компактный)
        let cardHeader = $('<div>')
            .addClass('card-header d-flex justify-content-between align-items-center py-1 px-2');

        // Короткий заголовок с номером присоединения
        let groupTitle = $('<h6>')
            .addClass('mb-0 small')
            .text('№ ' + (fieldValues[1] || ''));

        cardHeader.append(groupTitle);

        // Кнопки управления (компактные)
        let controlButtons = $('<div>').addClass('btn-group btn-group-sm');

        // Кнопка редактирования/просмотра деталей
        let toggleButton = $('<button>')
            .addClass('btn btn-sm btn-outline-secondary toggle-details')
            .attr('type', 'button')
            .html('<i class="fas fa-chevron-down"></i>')
            .on('click', function() {
                const $cardBody = $(this).closest('.card').find('.card-body');
                const $icon = $(this).find('i');

                $cardBody.slideToggle(200);
                $icon.toggleClass('fa-chevron-down fa-chevron-up');
            });

        controlButtons.append(toggleButton);

        // Если можно добавлять несколько групп, добавляем кнопку удаления
        if (param.can_add_multiple) {
            let deleteButton = $('<button>')
                .addClass('btn btn-sm btn-outline-danger')
                .attr('type', 'button')
                .html('<i class="fas fa-trash-alt"></i>')
                .on('click', function(e) {
                    e.stopPropagation();
                    // Запрашиваем подтверждение перед удалением
                    Swal.fire({
                        title: 'Удалить этот элемент?',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#dc3545',
                        cancelButtonColor: '#6c757d',
                        confirmButtonText: 'Да, удалить',
                        cancelButtonText: 'Отмена'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            // Удаляем группу из DOM
                            card.remove();

                            // Удаляем группу из модели данных
                            let terminalData = $('#editTerminalModal').data('terminalData');
                            if (terminalData && terminalData.compositeParameters[param.id]) {
                                delete terminalData.compositeParameters[param.id][groupId];
                                $('#editTerminalModal').data('terminalData', terminalData);
                                hasUnsavedChanges = true;
                            }
                        }
                    });
                });

            controlButtons.append(deleteButton);
        }

        cardHeader.append(controlButtons);
        card.append(cardHeader);

        // Добавляем краткую информацию в заголовок, чтобы видеть основные данные без разворачивания
        let summaryInfo = $('<small>')
            .addClass('ms-2 text-muted d-none d-md-inline-block text-truncate')
            .css('max-width', '60%')
            .text(fieldValues[2] ? fieldValues[2] : ''); // Предполагаем, что поле с id 2 это "Наименование присоединения"

        groupTitle.append(summaryInfo);

        // Тело карточки с полями (по умолчанию скрыто)
        let cardBody = $('<div>').addClass('card-body py-2 px-3').hide();

        // Добавляем поля составного параметра в виде компактной сетки
        if (param.composite_fields && param.composite_fields.length > 0) {
            let fieldsContainer = $('<div>').addClass('row g-2');

            param.composite_fields.forEach(field => {
                let fieldContainer = $('<div>').addClass('col-md-6 mb-2');

                let label = $('<label>')
                    .addClass('form-label mb-1 small fw-bold')
                    .attr('for', `composite-${param.id}-${groupId}-${field.id}`)
                    .text(field.name);

                fieldContainer.append(label);

                // Создаем элементы управления в зависимости от типа поля
                if (field.field_type === 'text' || field.field_type === 'number') {
                    let inputType = field.field_type === 'number' ? 'number' : 'text';
                    let input = $('<input>')
                        .addClass('form-control form-control-sm')
                        .attr({
                            'type': inputType,
                            'id': `composite-${param.id}-${groupId}-${field.id}`,
                            'data-param-id': param.id,
                            'data-group-id': groupId,
                            'data-field-id': field.id
                        })
                        .val(fieldValues[field.id] || '')
                        .on('input', function() {
                            const value = $(this).val();
                            updateCompositeFieldValue(param.id, groupId, field.id, value);

                            // Для поля "№" обновляем также заголовок
                            if (field.id === 1) {
                                groupTitle.html('№ ' + value + '<small class="ms-2 text-muted d-none d-md-inline-block text-truncate">' + (fieldValues[2] || '') + '</small>');
                            }

                            // Для поля "Наименование" обновляем подзаголовок
                            if (field.id === 2) {
                                summaryInfo.text(value);
                            }
                        });

                    fieldContainer.append(input);
                } else if (field.field_type === 'select') {
                    // Для полей выбора создаем более компактную группу кнопок
                    if (field.values && field.values.length > 0) {
                        let valueContainer = $('<div>').addClass('btn-group btn-group-sm w-100');

                        // Определяем тип выбора: radio или checkbox
                        const inputType = field.selection_type === 'checkbox' ? 'checkbox' : 'radio';

                        field.values.forEach(item => {
                            let value = item.value;
                            let label = $('<label>').addClass('btn btn-outline-secondary btn-sm');
                            let input = $('<input>').attr({
                                'type': inputType,
                                'name': `composite-${param.id}-${groupId}-${field.id}`,
                                'value': value,
                                'id': `composite-${param.id}-${groupId}-${field.id}-${value.replace(/\s+/g, '_')}`,
                                'data-param-id': param.id,
                                'data-group-id': groupId,
                                'data-field-id': field.id
                            }).addClass('btn-check composite-field-input');

                            // Если это значение уже выбрано
                            const fieldValuesArray = (fieldValues[field.id] || '').split(',').map(v => v.trim());
                            if (fieldValuesArray.includes(value)) {
                                input.prop('checked', true);
                                label.addClass('active');
                                label.css('border-color', '#fd7e14');
                            }

                            input.on('change', function() {
                                if (inputType === 'radio') {
                                    updateCompositeFieldValue(param.id, groupId, field.id, value);

                                    // Обновляем стили радиокнопок
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]`).each(function() {
                                        const $label = $(this).closest('label');
                                        $label.toggleClass('active', $(this).is(':checked'));
                                        $label.css('border-color', $(this).is(':checked') ? '#fd7e14' : '');
                                    });
                                } else {
                                    // Для чекбоксов собираем все выбранные значения
                                    const selectedValues = [];
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]:checked`).each(function() {
                                        selectedValues.push($(this).val());
                                    });

                                    updateCompositeFieldValue(param.id, groupId, field.id, selectedValues.join(', '));

                                    // Обновляем стили чекбоксов
                                    $(`input[name="composite-${param.id}-${groupId}-${field.id}"]`).each(function() {
                                        const $label = $(this).closest('label');
                                        $label.toggleClass('active', $(this).is(':checked'));
                                        $label.css('border-color', $(this).is(':checked') ? '#fd7e14' : '');
                                    });
                                }
                            });

                            // Делаем текст кнопки короче для компактности
                            label.append(input).append(value.length > 10 ? value.substring(0, 10) + '...' : value);
                            valueContainer.append(label);
                        });

                        fieldContainer.append(valueContainer);
                    }
                }

                fieldsContainer.append(fieldContainer);
            });

            cardBody.append(fieldsContainer);
        }

        card.append(cardBody);
        return card;
    }

    // Функция для обновления значения поля составного параметра в модели
    function updateCompositeFieldValue(paramId, groupId, fieldId, value) {
        // Получаем текущий объект terminalData
        let terminalData = $('#editTerminalModal').data('terminalData');
        if (!terminalData) return;

        // Инициализируем объект compositeParameters, если его нет
        if (!terminalData.compositeParameters) {
            terminalData.compositeParameters = {};
        }

        // Инициализируем объект для данного параметра, если его нет
        if (!terminalData.compositeParameters[paramId]) {
            terminalData.compositeParameters[paramId] = {};
        }

        // Инициализируем объект для данной группы, если ее нет
        if (!terminalData.compositeParameters[paramId][groupId]) {
            terminalData.compositeParameters[paramId][groupId] = {
                field_values: {},
                modified: true
            };
        }

        // Обновляем значение поля
        terminalData.compositeParameters[paramId][groupId].field_values[fieldId] = value;
        terminalData.compositeParameters[paramId][groupId].modified = true;

        // Сохраняем обновленные данные
        $('#editTerminalModal').data('terminalData', terminalData);

        // Устанавливаем флаг несохраненных изменений
        hasUnsavedChanges = true;
    }

    // Флаг для отслеживания изменений в модальном окне редактирования
    let hasUnsavedChanges = false;

    // Функция для обновления значения параметра в модели данных
    function updateParameterValue(paramId, value, isCustom = false, customValue = null, valueId = null, shouldMarkAsModified = true) {
        // Получаем текущий объект terminalData
        let terminalData = $('#editTerminalModal').data('terminalData');
        if (!terminalData) return;

        // Определяем итоговое значение
        const finalValue = isCustom ? customValue : value;

        console.log(`Обновляем параметр ${paramId}: значение = ${finalValue}, isCustom = ${isCustom}, valueId = ${valueId}, shouldMarkAsModified = ${shouldMarkAsModified}`);

        // Проверяем, существует ли параметр уже в модели данных
        const existingParam = terminalData.parameters[paramId];

        // Определяем, изменилось ли значение
        const valueChanged = !existingParam ||
                             existingParam.value !== finalValue ||
                             existingParam.isCustom !== isCustom ||
                             existingParam.valueId !== valueId;

        // Определяем, нужно ли пометить параметр как измененный
        // Если параметр уже был помечен как измененный, сохраняем этот статус
        const modified = (valueChanged && shouldMarkAsModified) || (existingParam && existingParam.modified);

        // Обновляем значение параметра
        terminalData.parameters[paramId] = {
            value: finalValue,
            isCustom: isCustom,
            valueId: valueId,
            originalValue: existingParam?.originalValue || finalValue,
            modified: modified
        };

        // Сохраняем обновленные данные
        $('#editTerminalModal').data('terminalData', terminalData);

        // Выведем текущее состояние параметра для отладки
        console.log('Обновленное значение параметра:', terminalData.parameters[paramId]);

        // Устанавливаем флаг несохраненных изменений только если что-то действительно изменилось и помечено как измененное
        if (modified) {
            hasUnsavedChanges = true;
        }
    }

    // Перехватываем попытку закрыть модальное окно при несохраненных изменениях
    $('#editTerminalModal').on('hide.bs.modal', function(e) {
        if (hasUnsavedChanges) {
            // Предотвращаем закрытие модального окна до подтверждения
            e.preventDefault();

            // Показываем SweetAlert2 для подтверждения
            Swal.fire({
                title: 'Несохраненные изменения',
                text: 'У вас есть несохраненные изменения. Вы уверены, что хотите закрыть окно?',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#fd7e14',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Да, закрыть',
                cancelButtonText: 'Отмена'
            }).then((result) => {
                if (result.isConfirmed) {
                    // Сбрасываем флаг и закрываем модальное окно
                    hasUnsavedChanges = false;
                    $('#editTerminalModal').modal('hide');
                }
            });
        }
    });

    // Сбрасываем флаг при открытии модального окна
    $('#editTerminalModal').on('show.bs.modal', function() {
        hasUnsavedChanges = false;
    });

    // Функция установки обработчиков событий для параметров
    function setupParameterHandlers() {
        // Удаляем все предыдущие обработчики, чтобы избежать дублирования
        $('#parameters-container').off('change', '.parameter-radio');
        $('#parameters-container').off('input', '.custom-value-input');

        // Обработчик для радио-кнопок
        $('#parameters-container').on('change', '.parameter-radio', function() {
            const $radio = $(this);
            const paramId = $radio.data('param-id');
            const rootParamId = $radio.data('root-param-id');
            const value = $radio.val();
            const isCustomOption = $radio.data('is-custom-option') === true;
            const valueId = $radio.data('value-id');
            const $group = $radio.closest('.parameter-group');
            const $customInputGroup = $group.find('.custom-value-input');

            console.log(`Изменена радиокнопка: paramId=${paramId}, rootParamId=${rootParamId}, value=${value}, valueId=${valueId}`);

            // Когда выбирается новое значение в параметре, мы можем снять выделение
            // со всех других радио-кнопок из этого же корневого параметра
            if (rootParamId) {
                const groupName = $radio.attr('name');

                // Обновляем стили всех радио-кнопок в этой группе
                $(`input[name="${groupName}"]`).each(function() {
                    const $label = $(this).closest('label');
                    $label.toggleClass('active', $(this).is(':checked'));
                });
            }

            if (isCustomOption) {
                // Если выбран вариант "Другое", показываем поле ввода
                $customInputGroup.slideDown(200, function() {
                    const $input = $(this).find('input');

                    // Проверяем, что у поля ввода установлены атрибуты data-param-id и data-root-param-id
                    if (!$input.data('param-id')) {
                        $input.attr('data-param-id', paramId);
                    }
                    if (!$input.data('root-param-id')) {
                        $input.attr('data-root-param-id', rootParamId);
                    }

                    $input.focus();

                    // Сохраняем текущее значение поля - это пользовательское действие, поэтому отмечаем как изменение
                    updateParameterValue(paramId, value, true, $input.val(), valueId, true);
                });
            } else {
                // Для обычных опций просто сохраняем значение
                $customInputGroup.slideUp(200);
                console.log(`Сохраняем standard value: ${value}, valueId: ${valueId}`);
                updateParameterValue(paramId, value, false, null, valueId, true);
            }
        });

        // Обработчик для полей пользовательского ввода
        $('#parameters-container').on('input', 'input.custom-value-input', function() {
            const $input = $(this);
            const paramId = $input.data('param-id');
            const rootParamId = $input.data('root-param-id');
            const value = $input.val();

            // Проверяем наличие атрибутов data-param-id и data-root-param-id
            if (!paramId || !rootParamId) {
                console.warn('Не удалось получить paramId или rootParamId для поля ввода:', $input);
                return; // Прерываем выполнение, если нет этих атрибутов
            }

            console.log(`Ввод в поле: paramId=${paramId}, rootParamId=${rootParamId}, value=${value}`);

            // Получаем ID значения из связанной радиокнопки
            const radioSelector = `input[type="radio"][data-param-id="${paramId}"][data-is-custom-option="true"]`;
            const valueId = $(radioSelector).data('value-id');

            // Обновляем значение в модели данных - это пользовательский ввод, поэтому отмечаем как изменение
            updateParameterValue(paramId, null, true, value, valueId, true);
        });
    }

    // Функция для сбора данных для отправки на сервер
    function collectTerminalDataForSave() {
        // Получаем текущий объект terminalData
        let terminalData = $('#editTerminalModal').data('terminalData');
        if (!terminalData) return null;

        // Получаем номер терминала
        const terminalNumber = $('#terminalNumber').val().trim();

        // Формируем данные для отправки - ТОЛЬКО модифицированные
        let formData = {
            terminal_number: terminalNumber ? parseInt(terminalNumber, 10) : null,
            parameters: {},
            composite_parameters: {}
        };

        // Формируем данные обычных параметров в формате, ожидаемом сервером - ТОЛЬКО для измененных
        for (const [paramId, paramData] of Object.entries(terminalData.parameters)) {
            // Отправляем только измененные параметры и пропускаем параметры с некорректными ID
            if (paramId === 'undefined' || paramId === 'null' || !paramId) {
                continue;
            }

            if (paramData.modified) {
                // Преобразуем paramId в число, так как сервер ожидает числовой ID
                const numericParamId = parseInt(paramId, 10);

                if (isNaN(numericParamId)) {
                    continue;
                }

                if (paramData.isCustom) {
                    formData.parameters[numericParamId] = {
                        selected_value: '',
                        custom_value: paramData.value || '',
                        value_id: paramData.valueId,  // Добавляем ID значения
                        is_modified: true
                    };
                } else {
                    formData.parameters[numericParamId] = {
                        selected_value: paramData.value || '',
                        value_id: paramData.valueId,  // Добавляем ID значения
                        is_modified: true
                    };
                }
            }
        }

        // Формируем данные составных параметров
        if (terminalData.compositeParameters) {
            for (const [paramId, groups] of Object.entries(terminalData.compositeParameters)) {
                const numericParamId = parseInt(paramId, 10);

                if (isNaN(numericParamId)) {
                    continue;
                }

                formData.composite_parameters[numericParamId] = {};

                for (const [groupId, groupData] of Object.entries(groups)) {
                    // Отправляем только измененные группы или новые
                    if (groupData.modified || groupId === 'new') {
                        formData.composite_parameters[numericParamId][groupId] = {
                            field_values: groupData.field_values,
                            terminal_parameter_id: groupData.terminal_parameter_id
                        };
                    }
                }
            }
        }

        console.log('Окончательные данные для отправки:', formData);
        return formData;
    }

    // Функция для обновления модели данных из данных с сервера
    function updateTerminalDataModel(serverData) {
        // Создаем новый объект данных терминала
        let terminalData = {
            id: serverData.data.id,
            number: serverData.data.terminal_number,
            deviceId: serverData.data.terminal_device_id,
            parameters: {},
            compositeParameters: {}
        };

        // Преобразуем значения обычных параметров с сервера в наш внутренний формат
        for (const [paramId, paramValue] of Object.entries(serverData.data.terminal_param_values)) {
            terminalData.parameters[paramId] = {
                value: paramValue.value,
                isCustom: paramValue.is_custom || false,
                valueId: paramValue.value_id,  // Сохраняем ID значения
                originalValue: paramValue.value,
                modified: false
            };
        }

        // Преобразуем значения составных параметров
        if (serverData.data.composite_param_values) {
            for (const [paramId, groups] of Object.entries(serverData.data.composite_param_values)) {
                terminalData.compositeParameters[paramId] = {};

                for (const [groupId, groupData] of Object.entries(groups)) {
                    terminalData.compositeParameters[paramId][groupId] = {
                        field_values: groupData.field_values,
                        terminal_parameter_id: groupData.terminal_parameter_id,
                        modified: false
                    };
                }
            }
        }

        // Сохраняем данные терминала в модальном окне
        $('#editTerminalModal').data('terminalData', terminalData);

        return terminalData;
    }

    // Функция для сохранения параметров терминала
    function saveTerminal(terminalId) {
        const terminalNumberInput = $('#terminalNumber');
        const inputValue = terminalNumberInput.val().trim();

        // Валидация номера терминала
        if (inputValue !== "") {
            const maxDigits = 4;
            const terminalNumber = parseInt(inputValue, 10);

            if (isNaN(terminalNumber) || terminalNumber < 1 || inputValue.length > maxDigits) {
                showValidationPopover(
                    '#saveTerminalButton',
                    `Номер должен быть положительным числом (1-${'9'.repeat(maxDigits)}).`
                );
                return;
            }
        }

        // Собираем данные для отправки
        const formData = collectTerminalDataForSave();
        if (!formData) {
            showValidationPopover('#saveTerminalButton', 'Ошибка сбора данных формы');
            return;
        }

        // Перед отправкой данных на сервер, обрабатываем пустые значения
        for (const [paramId, paramData] of Object.entries(formData.parameters)) {
            // Если это пользовательское значение и оно пустое,
            // исключаем его из отправки
            if (paramData.custom_value !== undefined &&
                (!paramData.custom_value || paramData.custom_value.trim() === '')) {
                console.log(`Исключаем пустой параметр: ${paramId}`);
                delete formData.parameters[paramId];
            }
        }

        // Отправляем данные на сервер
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
                    hasUnsavedChanges = false;
                    $('#editTerminalModal').modal('hide');
                    table.ajax.reload(null, false);
                    showToast('Терминал успешно сохранен', true);
                } else {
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

    // Добавляем функционал копирования номера терминала
    $('#copyTerminalNumber').on('click', function() {
        const fullNumber = $('#terminalFullNumber').val();
        if (!fullNumber) return;

        navigator.clipboard.writeText(fullNumber).then(() => {
            const $btn = $(this);

            // Меняем иконку на время для индикации успешного копирования
            const originalHtml = $btn.html();
            $btn.html('<i class="fas fa-check text-success"></i>');

            setTimeout(() => $btn.html(originalHtml), 1500);
        });
    });

    // Добавляем функционал для кнопки сброса
    $('#resetTerminalButton').on('click', function() {
        // Показываем диалог подтверждения
        Swal.fire({
            title: 'Сбросить изменения?',
            text: 'Все несохраненные изменения будут потеряны',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Да, сбросить',
            cancelButtonText: 'Отмена',
            reverseButtons: true
        }).then((result) => {
            if (result.isConfirmed) {
                // Перезагружаем данные терминала
                let terminalId = $('#editTerminalModal').data('terminalData').id;
                $('#order-button-edit[data-id="' + terminalId + '"]').trigger('click');
            }
        });
    });

    // Функция для сброса модального окна
    function resetModal() {
        // Очистка полей формы
        const terminalNumberInput = $('#terminalNumber');
        terminalNumberInput.val('').removeClass('is-invalid');
        terminalNumberInput.removeAttr('data-rza-code');
        $('#terminalNumberError').hide();
        $('#terminalFullNumber').val('');
        $('#parameters-container').empty();

        // Сбрасываем данные терминала
        $('#editTerminalModal').data('terminalData', null);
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
            $button.html('<i class="fas fa-chevron-up me-2"></i>Свернуть все');
            areParametersCollapsed = false;
        } else {
            // Если параметры развернуты, свернем их
            $parameterContents.slideUp();
            $toggleIcons.removeClass('fa-chevron-down').addClass('fa-chevron-right');
            $button.html('<i class="fas fa-chevron-down me-2"></i>Развернуть все');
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
