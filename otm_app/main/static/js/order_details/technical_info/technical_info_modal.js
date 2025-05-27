/**
 * Modal - модуль для работы с модальным окном редактирования терминала
 */
TerminalSystem.Modal = {
    // Данные текущего редактируемого терминала
    terminalData: null,

    init: function() {
        const self = this;

        // Обработчик для кнопки "Сохранить" в модальном окне
        $('#saveTerminalButton').off('click').on('click', function () {
            self.saveTerminal();
        });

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

        // Кнопка сброса изменений
        $('#resetTerminalButton').on('click', function() {
            self.confirmReset();
        });

        // Обработчики для закрытия/открытия модального окна
        $('#editTerminalModal').on('hide.bs.modal', function(e) {
            self.onModalHide(e);
        });

        $('#editTerminalModal').on('show.bs.modal', function() {
            TerminalSystem.data.hasUnsavedChanges = false;
        });

        $('#editTerminalModal').on('hidden.bs.modal', function () {
            self.onModalHidden();
        });

        // Обработчик для кнопки "Закрыть" в модальном окне
        $('#closeModalButton').on('click', function() {
            if (TerminalSystem.data.hasUnsavedChanges && self.checkForRealChanges()) {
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
                        TerminalSystem.data.hasUnsavedChanges = false;
                        $('#editTerminalModal').modal('hide');
                    }
                });
            } else {
                $('#editTerminalModal').modal('hide');
            }
        });

        $('#modalCloseBtn').on('click', function() {
            // Используем ту же логику, что и для кнопки "Закрыть"
            if (TerminalSystem.data.hasUnsavedChanges && self.checkForRealChanges()) {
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
                        TerminalSystem.data.hasUnsavedChanges = false;
                        $('#editTerminalModal').modal('hide');
                    }
                });
            } else {
                $('#editTerminalModal').modal('hide');
            }
        });
    },

    // Открытие модального окна
    openEditModal: function(terminalId) {
        const self = this;

        // Сбрасываем содержимое модального окна перед открытием
        this.resetModal();

        // Удаляем все предыдущие алерты
        $('#editTerminalModal .modal-body').find('.alert').remove();

        // Открываем модальное окно
        $('#editTerminalModal').modal('show');

        // Загружаем данные терминала
        this.loadTerminalData(terminalId);
    },

    // Загрузка данных терминала
    loadTerminalData: function(terminalId) {
        const self = this;
        const terminalNumberInput = $('#terminalNumber');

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
                console.log(data);
                // Обновляем модель данных терминала
                self.updateTerminalDataModel(data);

                // Обработка данных и заполнение полей формы
                self.populateModalForm(data);

                // Установка обработчика валидации номера терминала
                self.setupTerminalNumberValidation(terminalId);
            },
            error: function (xhr, status, error) {
                $('#editTerminalModal').modal('hide');
                console.error('Ошибка при загрузке данных терминала:', error);
                TerminalSystem.utils.showToast('Ошибка при загрузке данных терминала: ' + error, false);
            }
        });
    },

    // Заполнение формы данными
    populateModalForm: function(data) {
        const terminalNumberInput = $('#terminalNumber');
        const terminalFullNumber = $('#terminalFullNumber');
        let modalBody = $('#editTerminalModal .modal-body');
        let rzaCode = data.data.rza_code;

        // Проверка на отсутствие номера терминала
        this.checkTerminalNumber();

        // Обработка модификации "00"
        if (data.data.mod_00_created) {
            this.showModificationAlert(modalBody);
        }

        // Установка номера терминала и кода RZA
        terminalNumberInput.val(data.data.terminal_number);
        terminalNumberInput.attr('data-terminal-device-id', data.data.terminal_device_id);
        if (!terminalNumberInput.attr('data-rza-code')) {
            terminalNumberInput.attr('data-rza-code', data.data.rza_code);
        }

        // Обновление полного номера терминала
        this.updateFullTerminalNumber();

        // Отображение параметров с анимацией загрузки
        this.renderParameters(data.data.parameters);
    },

    // Проверка на наличие номера терминала
    checkTerminalNumber: function() {
        let terminalRow = $(`#order-button-edit[data-id="${this.terminalData.id}"]`).closest('tr');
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
            $('#editTerminalModal .modal-body').prepend(alertHtml);
        }
    },

    // Показ уведомления о создании базовой модификации
    showModificationAlert: function(modalBody) {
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
    },

    // Обновление отображения полного номера терминала
    updateFullTerminalNumber: function() {
        const terminalNumberInput = $('#terminalNumber');
        const terminalFullNumber = $('#terminalFullNumber');
        const rzaCode = terminalNumberInput.attr('data-rza-code');

        const inputValue = terminalNumberInput.val().trim();
        if (inputValue === '') {
            terminalFullNumber.val('');
        } else {
            const paddedNumber = inputValue.padStart(4, '0');
            const fullNumber = rzaCode + paddedNumber;
            terminalFullNumber.val(fullNumber);
        }
    },

    // Отрисовка параметров с анимацией загрузки
    renderParameters: function(parameters) {
        let parametersContainer = $('#parameters-container');
        parametersContainer.empty();

        // Добавляем скелетон анимацию
        const skeletonHtml = Array(parameters.length)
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
            parameters.forEach(function(param) {
                parametersContainer.append(TerminalSystem.Parameter.createParameterGroup(param));
            });

            // Сохранение данных для дальнейшего использования
            $('#parameters-container').data('parameters', parameters);

            // Устанавливаем обработчики событий для параметров
            TerminalSystem.Parameter.setupParameterHandlers();
        }, 300);

        setTimeout(() => {
            // Активируем правильные вкладки на основе active_tab
            parameters.forEach(function(param) {
                if (param.active_tab && param.active_tab !== 'base') {
                    // Находим вкладку, которую нужно активировать
                    const tabBtn = $(`#${param.active_tab}`);
                    if (tabBtn.length) {
                        // Программное нажатие на вкладку
                        const tab = new bootstrap.Tab(tabBtn[0]);
                        tab.show();
                    }
                }
            });
        }, 400); // Небольшая задержка, чтобы DOM успел обновиться
    },

    // Установка валидации номера терминала
    setupTerminalNumberValidation: function(terminalId) {
        const self = this;
        const terminalNumberInput = $('#terminalNumber');

        terminalNumberInput.off('input').on('input', function () {
            self.validateTerminalNumber($(this), terminalId);
        });
    },

    // Валидация номера терминала
    validateTerminalNumber: function(terminalNumberInput, terminalId) {
        const terminalFullNumber = $('#terminalFullNumber');
        const rzaCode = terminalNumberInput.attr('data-rza-code');
        const terminalDeviceId = terminalNumberInput.attr('data-terminal-device-id');
        const maxDigits = 4;  // Количество цифр после RZA_CODE

        // Получаем введенное значение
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

        // Проверяем, изменился ли номер терминала от исходного значения
        const originalNumber = this.terminalData?.number;
        const currentNumber = parseInt(inputValue, 10);

        if (originalNumber !== currentNumber) {
            TerminalSystem.data.hasUnsavedChanges = true;
        }

        // Проверка уникальности номера терминала через AJAX
        this.checkTerminalNumberUniqueness(inputValue, terminalDeviceId, terminalId, fullNumber);
    },

    // Проверка уникальности номера терминала
    checkTerminalNumberUniqueness: function(inputValue, terminalDeviceId, terminalId, fullNumber) {
        $.ajax({
            url: `/devices/check_terminal_number_uniqueness/`,
            type: 'GET',
            data: {
                terminal_number: inputValue,
                terminal_device_id: terminalDeviceId,
                current_terminal_id: terminalId
            },
            success: function (response) {
                const terminalNumberInput = $('#terminalNumber');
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
    },

    // Обработчик для сброса изменений
    confirmReset: function() {
        const self = this;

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
                let terminalId = self.terminalData.id;
                self.openEditModal(terminalId);
            }
        });
    },

    // Обработчик при попытке закрытия модального окна
    onModalHide: function(e) {
        // Если данных нет или изменений нет, позволяем закрыть окно
        if (!this.terminalData || !TerminalSystem.data.hasUnsavedChanges) {
            return;
        }

        // Проверяем, действительно ли были внесены изменения
        const hasRealChanges = this.checkForRealChanges();

        // Если реальных изменений нет, не показываем подтверждение
        if (!hasRealChanges) {
            TerminalSystem.data.hasUnsavedChanges = false;
            return;
        }

        // Показываем диалог подтверждения при наличии несохраненных изменений
        if (TerminalSystem.data.hasUnsavedChanges) {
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
                    TerminalSystem.data.hasUnsavedChanges = false;
                    $('#editTerminalModal').modal('hide');
                }
            });
        }
    },

    // Проверка на наличие реальных изменений
    checkForRealChanges: function() {
        let realChanges = false;

        // 1. Проверяем изменение номера терминала
        const originalNumber = this.terminalData.number;
        const currentNumber = parseInt($('#terminalNumber').val().trim(), 10) || null;
        if (originalNumber !== currentNumber) {
            console.log('Обнаружено изменение номера терминала:', originalNumber, '->', currentNumber);
            realChanges = true;
        }

        // 2. Проходим по всем параметрам и проверяем, действительно ли они изменились
        if (!realChanges) {
            for (const paramId in this.terminalData.parameters) {
                const param = this.terminalData.parameters[paramId];
                if (param.modified || param.value !== param.originalValue) {
                    console.log('Обнаружено изменение параметра:', paramId, param.originalValue, '->', param.value);
                    realChanges = true;
                    break;
                }
            }
        }

        // 3. Проходим по всем составным параметрам
        if (!realChanges && this.terminalData.compositeParameters) {
            for (const paramId in this.terminalData.compositeParameters) {
                for (const groupId in this.terminalData.compositeParameters[paramId]) {
                    const group = this.terminalData.compositeParameters[paramId][groupId];
                    if (group.modified || group.is_new || group.is_deleted) {
                        console.log('Обнаружено изменение составного параметра:', paramId, groupId);
                        realChanges = true;
                        break;
                    }
                }
                if (realChanges) break;
            }
        }

        // 4. Дополнительно проверяем: есть ли отмеченные радиокнопки, которые не соответствуют сохраненным значениям
        if (!realChanges) {
            // Проходим по всем выбранным радиокнопкам
            $('.parameter-radio:checked').each((index, elem) => {
                const $radio = $(elem);
                const paramId = $radio.data('param-id');
                const value = $radio.val();
                const isCustomOption = $radio.data('is-custom-option') === true;

                // Проверяем, соответствует ли выбранное значение сохраненному
                const paramData = this.terminalData.parameters[paramId];
                if (paramData) {
                    const savedValue = paramData.value;
                    const savedIsCustom = paramData.isCustom;

                    if ((savedValue !== value) || (savedIsCustom !== isCustomOption)) {
                        console.log('Обнаружено несоответствие в выбранной радиокнопке:', paramId, savedValue, '->', value);
                        realChanges = true;
                        return false; // прерываем цикл .each()
                    }
                } else {
                    // Если в terminalData нет сведений о параметре, но радиокнопка выбрана - это изменение
                    console.log('Обнаружена выбранная радиокнопка для параметра, не имеющего данных:', paramId);
                    realChanges = true;
                    return false; // прерываем цикл .each()
                }
            });
        }

        return realChanges;
    },

    // Обработчик после полного закрытия модального окна
    onModalHidden: function() {
        // Сброс ошибки валидации номера терминала
        $('#saveTerminalButton').popover('dispose');
        if (TerminalSystem.data.popoverTimeout) {
            clearTimeout(TerminalSystem.data.popoverTimeout);
            TerminalSystem.data.popoverTimeout = null;
        }
        $('#terminalNumber').removeClass('is-invalid');
        $('#terminalNumberError').hide();

        // Сброс кнопки "Свернуть/развернуть все"
        TerminalSystem.data.areParametersCollapsed = false;
        $('#toggleAllParameters').text('Свернуть все');

        // Сбрасываем флаг изменений при полном закрытии окна
        TerminalSystem.data.hasUnsavedChanges = false;
    },

    // Функция для обновления модели данных из данных с сервера
    updateTerminalDataModel: function(serverData) {
        // Создаем новый объект данных терминала
        this.terminalData = {
            id: serverData.data.id,
            number: serverData.data.terminal_number,
            deviceId: serverData.data.terminal_device_id,
            parameters: {},
            compositeParameters: {}
        };

        // Преобразуем значения обычных параметров с сервера в наш внутренний формат
        for (const [paramId, paramValue] of Object.entries(serverData.data.terminal_param_values)) {
            this.terminalData.parameters[paramId] = {
                value: paramValue.value,
                isCustom: paramValue.is_custom || false,
                valueId: paramValue.value_id,
                originalValue: paramValue.value,
                modified: false
            };
        }

        // Преобразуем значения составных параметров
        if (serverData.data.composite_param_values) {
            for (const [paramId, groups] of Object.entries(serverData.data.composite_param_values)) {
                this.terminalData.compositeParameters[paramId] = {};

                for (const [groupId, groupData] of Object.entries(groups)) {
                    this.terminalData.compositeParameters[paramId][groupId] = {
                        field_values: groupData.field_values,
                        terminal_parameter_id: groupData.terminal_parameter_id,
                        modified: false
                    };
                }
            }
        }

        return this.terminalData;
    },

    // Функция для сброса модального окна
    resetModal: function() {
        // Очистка полей формы
        const terminalNumberInput = $('#terminalNumber');
        terminalNumberInput.val('').removeClass('is-invalid');
        terminalNumberInput.removeAttr('data-rza-code');
        $('#terminalNumberError').hide();
        $('#terminalFullNumber').val('');
        $('#parameters-container').empty();

        // Полная очистка составных параметров
        if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.resetCompositeParameters) {
            TerminalSystem.CompositeParameters.resetCompositeParameters();
        }

        // Сбрасываем данные терминала
        this.terminalData = null;
    },

    // Функция для сохранения параметров терминала
    saveTerminal: function() {
        const terminalId = this.terminalData?.id;
        if (!terminalId) {
            TerminalSystem.utils.showValidationPopover('#saveTerminalButton', 'Ошибка: ID терминала не найден');
            return;
        }

        // Валидация номера терминала
        if (!this.validateTerminalNumberForSave()) {
            return;
        }

        // Тихо очищаем удаленные И пустые новые группы перед сохранением
        if (TerminalSystem.CompositeParameters && TerminalSystem.CompositeParameters.cleanupDeletedAndEmptyNewGroups) {
            TerminalSystem.CompositeParameters.cleanupDeletedAndEmptyNewGroups();
        }

        // Собираем данные для отправки
        const formData = this.collectTerminalDataForSave();
        if (!formData) {
            TerminalSystem.utils.showValidationPopover('#saveTerminalButton', 'Ошибка сбора данных формы');
            return;
        }

        console.log("Данные для отправки:", formData);

        // Отправка данных на сервер
        this.sendTerminalData(terminalId, formData);
    },

    // Валидация номера терминала перед сохранением
    validateTerminalNumberForSave: function() {
        const terminalNumberInput = $('#terminalNumber');
        const inputValue = terminalNumberInput.val().trim();

        // Валидация номера терминала
        if (inputValue !== "") {
            const maxDigits = 4;
            const terminalNumber = parseInt(inputValue, 10);

            if (isNaN(terminalNumber) || terminalNumber < 1 || inputValue.length > maxDigits) {
                TerminalSystem.utils.showValidationPopover(
                    '#saveTerminalButton',
                    `Номер должен быть положительным числом (1-${'9'.repeat(maxDigits)}).`
                );
                return false;
            }

            // Проверяем, не отображается ли сообщение об ошибке
            if ($('#terminalNumberError').is(':visible')) {
                TerminalSystem.utils.showValidationPopover(
                    '#saveTerminalButton',
                    $('#terminalNumberError').text()
                );
                return false;
            }
        }

        return true;
    },

    // Функция для сбора данных для отправки на сервер
    collectTerminalDataForSave: function() {
        // Получаем номер терминала
        const terminalNumber = $('#terminalNumber').val().trim();

        // Формируем данные для отправки
        let formData = {
            terminal_number: terminalNumber ? parseInt(terminalNumber, 10) : null,
            parameters: {},
            composite_parameters: {}
        };

        // Обрабатываем ВСЕ измененные параметры без фильтрации по вкладкам
        for (const [paramId, paramData] of Object.entries(this.terminalData.parameters)) {
            // Проверка на корректные ID
            if (paramId === 'undefined' || paramId === 'null' || !paramId) {
                continue;
            }

            if (paramData.modified) {
                // Преобразуем paramId в число
                const numericParamId = parseInt(paramId, 10);

                if (isNaN(numericParamId)) {
                    continue;
                }

                if (paramData.isCustom) {
                    // Если это пользовательское значение и оно пустое, пропускаем
                    if (!paramData.value || paramData.value.trim() === '') {
                        continue;
                    }

                    formData.parameters[numericParamId] = {
                        selected_value: '',
                        custom_value: paramData.value || '',
                        value_id: paramData.valueId,
                        is_modified: true
                    };
                } else {
                    formData.parameters[numericParamId] = {
                        selected_value: paramData.value || '',
                        value_id: paramData.valueId,
                        is_modified: true
                    };
                }

                // console.log(`📤 Добавлен параметр ${numericParamId}:`, formData.parameters[numericParamId]);
            }
        }

        // Формируем данные составных параметров
        this.collectCompositeParametersData(formData);

        return formData;
    },

    // Сбор данных составных параметров
    collectCompositeParametersData: function(formData) {
        if (!this.terminalData.compositeParameters) return;

        for (const [paramId, groups] of Object.entries(this.terminalData.compositeParameters)) {
            const numericParamId = parseInt(paramId, 10);

            if (isNaN(numericParamId)) {
                continue;
            }

            formData.composite_parameters[numericParamId] = {};

            // Отправляем все группы (пустые уже удалены в cleanupDeletedAndEmptyNewGroups)
            for (const [groupId, groupData] of Object.entries(groups)) {
                // Пропускаем только новые удаленные группы (пустые уже удалены)
                if (groupData.is_deleted && groupData.is_new) {
                    console.log(`🚫 Пропускаем новую удаленную группу ${groupId} при отправке на сервер`);
                    continue;
                }

                // Для новых групп используем специальный ключ 'new'
                const key = groupData.is_new ? 'new' : groupId;

                // Обработка случая, когда уже есть запись с ключом 'new'
                if (groupData.is_new && formData.composite_parameters[numericParamId]['new']) {
                    // Создаем уникальный ключ для дополнительных новых групп
                    const newKey = `new_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
                    formData.composite_parameters[numericParamId][newKey] = {
                        field_values: groupData.field_values || {},
                        is_new: true
                    };
                    // console.log(`📤 Отправляем новую группу ${groupId} как ${newKey} на сервер`);
                } else {
                    formData.composite_parameters[numericParamId][key] = {
                        field_values: groupData.field_values || {},
                        terminal_parameter_id: groupData.terminal_parameter_id
                    };

                    // Добавляем дополнительные флаги
                    if (groupData.is_new) {
                        formData.composite_parameters[numericParamId][key].is_new = true;
                        // console.log(`📤 Отправляем новую группу ${groupId} на сервер`);
                    }

                    if (groupData.is_deleted) {
                        formData.composite_parameters[numericParamId][key].is_deleted = true;
                        console.log(`📤 Отправляем существующую удаленную группу ${groupId} на сервер для удаления`);
                    }
                }
            }

            // Если после фильтрации параметр стал пустым, удаляем его из отправки
            if (Object.keys(formData.composite_parameters[numericParamId]).length === 0) {
                delete formData.composite_parameters[numericParamId];
                console.log(`🚫 Параметр ${numericParamId} не отправляется - нет валидных групп`);
            }
        }
    },

    // Отправка данных на сервер
    sendTerminalData: function(terminalId, formData) {
        $.ajax({
            url: `/devices/save_terminal_data/${terminalId}/`,
            type: 'POST',
            headers: {
                'X-CSRFToken': TerminalSystem.data.csrfToken
            },
            data: JSON.stringify(formData),
            contentType: 'application/json',
            success: function (response) {
                if (response.status === 'success') {
                    TerminalSystem.data.hasUnsavedChanges = false;
                    $('#editTerminalModal').modal('hide');
                    TerminalSystem.DataTables.reloadTable();

                    // Добавляем проверку наличия терминалов без номеров после сохранения
                    if (TerminalSystem.AssignNumbers && typeof TerminalSystem.AssignNumbers.checkTerminalsWithoutNumbers === 'function') {
                        TerminalSystem.AssignNumbers.checkTerminalsWithoutNumbers();
                    }

                    TerminalSystem.utils.showToast('Терминал успешно сохранен', true);
                } else {
                    TerminalSystem.utils.showValidationPopover('#saveTerminalButton', response.message || 'Произошла ошибка при сохранении терминала');
                }
            },
            error: function (xhr, status, error) {
                console.error('Ошибка при сохранении данных терминала:', error);
                console.log(xhr.responseText);
                TerminalSystem.utils.showToast('Произошла ошибка при сохранении терминала', false);
            }
        });
    }
}
