$(document).ready(function () {
    const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;
    
    $('#id_intermediary').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#id_intermediary').parent(),
        placeholder: 'Выберите Посредника... ',
        minimumInputLength: 1,
        allowClear: true,
        ajax: {
            url: 'get_intermediary',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.intermediary};
                    })
                };
            }
        },
        templateResult: function (data) {
            if (data.loading) {
                return "Loading...";
            }
            return data.text;
        },
        dropdownCssClass: "bigdrop",
        escapeMarkup: function (m) {
            return m;
        }
    });
    
    // Логика работы блока расчёта суммы аванса, оплаты перед отгрузкой и постоплаты от числа процентов
    
    const contractAmount = document.getElementById('contract-amount');
    const advancePercent = document.getElementById('contract-advance-percent');
    const advanceAmount = document.getElementById('contract-advance-amount');
    const IntermediatePaymentPercent = document.getElementById('contract-intermediate-payment-percent');
    const IntermediatePaymentAmount = document.getElementById('contract-intermediate-payment-amount');
    const PostPaymentPercent = document.getElementById('contract-post-payment-percent');
    const PostPaymentAmount = document.getElementById('contract-post-payment-amount');
    
    function formatNumberWithSpaces(x) {
        var parts = parseFloat(x).toFixed(2).split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        return parts.join(".");
    }
    
    function parseFormattedNumber(value) {
        return parseFloat(value.replace(/\s/g, '')) || 0;
    }
    
    function calculateAdvanceAmount() {
        const amount = parseFormattedNumber(contractAmount.value);
        const percent = parseFloat(advancePercent.value) || 0;
        const calculatedAmount = (amount * percent / 100).toFixed(2);
        advanceAmount.value = formatNumberWithSpaces(calculatedAmount);
    }
    
    function calculateIntermediatePaymentAmount() {
        const amount = parseFormattedNumber(contractAmount.value);
        const percent = parseFloat(IntermediatePaymentPercent.value) || 0;
        const calculatedAmount = (amount * percent / 100).toFixed(2);
        IntermediatePaymentAmount.value = formatNumberWithSpaces(calculatedAmount);
    }
    
    function calculatePostPaymentAmount() {
        const amount = parseFormattedNumber(contractAmount.value);
        const percent = parseFloat(PostPaymentPercent.value) || 0;
        const calculatedAmount = (amount * percent / 100).toFixed(2);
        PostPaymentAmount.value = formatNumberWithSpaces(calculatedAmount);
    }
    
    function formatInputValue(input) {
        const value = parseFormattedNumber(input.value);
        input.value = formatNumberWithSpaces(value);
    }
    
    // Форматирование суммы договора при загрузке страницы
    if (contractAmount) {
        formatInputValue(contractAmount);
    }
    
    // Обработчики событий
    contractAmount.addEventListener('input', function () {
        //    formatInputValue(this);
        calculateAdvanceAmount();
        calculateIntermediatePaymentAmount();
        calculatePostPaymentAmount();
    });
    
    advancePercent.addEventListener('input', calculateAdvanceAmount);
    IntermediatePaymentPercent.addEventListener('input', calculateIntermediatePaymentAmount);
    PostPaymentPercent.addEventListener('input', calculatePostPaymentAmount);
    
    // Инициализация расчета при загрузке страницы
    calculateAdvanceAmount();
    calculateIntermediatePaymentAmount();
    calculatePostPaymentAmount();
    
    // Глобальная переменная для отслеживания текущего статуса
    var currentStatus = '{{ contract.contract_status }}';
    
    // Логика работы блока заполнения поля с номером договора
    
    var $contractNumber = $('#contract-number');
    var $contractDate = $('#contract-date');
    var $contractAmount = $('#contract-amount');
    var $orderIntermediary = $('#order-intermediary');
    var $orderShipDate = $('#order-ship-date');
    var $editBtn = $('#edit-contract-main');
    var $saveBtn = $('#save-contract-main');
    var $cancelBtn = $('#cancel-contract-main');
    
    // Переменная для хранения начального значения поля
    var initialContractNumber = $contractNumber.val();
    var initialContractDate = $contractDate.val();
    var initialContractAmount = $contractAmount.val();
    var initialOrderIntermediary = $orderIntermediary.val();
    var $orderIntermediarySelect = $('#order-intermediary-select')
    var initialOrderShipDate = $orderShipDate.val();
    
    $editBtn.on('click', function () {
        initialContractNumber = $contractNumber.val();
        initialContractDate = $contractDate.val();
        initialContractAmount = $contractAmount.val();
        initialOrderIntermediary = $orderIntermediary.val();
        initialOrderShipDate = $orderShipDate.val();
        $contractNumber.prop('readonly', false);
        $contractNumber.prop('disabled', false);
        $contractDate.prop('readonly', false);
        $contractDate.prop('disabled', false);
        $contractAmount.prop('readonly', false);
        $contractAmount.prop('disabled', false);
        $orderIntermediary.hide();
        $orderIntermediarySelect.show();
        $orderIntermediary.focus();
        $orderShipDate.prop('readonly', false);
        $orderShipDate.prop('disabled', false);
        $editBtn.hide();
        $saveBtn.show();
        $cancelBtn.show();
    });
    
    $cancelBtn.on('click', function () {
        $contractNumber.val(initialContractNumber);
        $contractDate.val(initialContractDate);
        $contractAmount.val(initialContractAmount);
        $orderIntermediary.val(initialOrderIntermediary);
        $orderShipDate.val(initialContractDate);
        $contractNumber.prop('readonly', true);
        $contractNumber.prop('disabled', true);
        $contractDate.prop('readonly', true);
        $contractDate.prop('disabled', true);
        $contractAmount.prop('readonly', true);
        $contractAmount.prop('disabled', true);
        $orderIntermediary.show();
        $orderIntermediarySelect.hide();
        $orderShipDate.prop('readonly', true);
        $orderShipDate.prop('disabled', true);
        $editBtn.show();
        $saveBtn.hide();
        $cancelBtn.hide();
        
    });
    
    $saveBtn.on('click', function () {
        var data = {
            new_number: $contractNumber.val(),
            new_date: $contractDate.val(),
            new_amount: parseFormattedNumber($contractAmount.val()).toString(), // Удаляем пробелы и преобразуем в строку
            new_ship_date: $orderShipDate.val()
        };
        
        // Добавляем сериализованные данные формы
        var formDataArray = $orderIntermediarySelect.serializeArray();
        $.each(formDataArray, function () {
            data[this.name] = this.value;
        });
        
        $.ajax({
            url: `update-contract-main`,
            method: 'POST',
            headers: {
                'X-CSRFToken': csrftoken
            },
            data: data,
            success: function (response) {
                console.log('Received response:', response);
                if (response.success) {
                    console.log('Contract updated successfully');
                    $contractNumber.prop('readonly', true);
                    $contractNumber.prop('disabled', true);
                    $contractDate.prop('readonly', true);
                    $contractDate.prop('disabled', true);
                    $contractAmount.prop('readonly', true);
                    $contractAmount.prop('disabled', true);
                    $orderIntermediary.val($('#id_intermediary option:selected').text());
                    $orderIntermediary.show();
                    $orderIntermediarySelect.hide();
                    $orderShipDate.prop('readonly', true);
                    $orderShipDate.prop('disabled', true);
                    $editBtn.show();
                    $saveBtn.hide();
                    $cancelBtn.hide();
                    
                    // Обновляем отображаемую сумму контракта
                    if (response.contract.contract_amount) {
                        $contractAmount.val(formatNumberWithSpaces(response.contract.contract_amount));
                    }
                    
                    // Обновляем статусы контракта
                    updateContractStatuses(response.contract);
                    
                    // Обновляем глобальную переменную currentStatus
                    currentStatus = response.contract.contract_status;
                    
                    // Переинициализируем обработчики событий для статусов
                    initializeStatusEventListeners();
                } else {
                    console.error('Error updating contract:', response.error);
                    Swal.fire({
                        icon: 'error',
                        title: 'Ошибка',
                        text: 'Произошла ошибка при обновлении договора',
                    });
                }
            },
            error: function (xhr, status, error) {
                console.error('AJAX error:', status, error);
                console.log('Response text:', xhr.responseText);
                let errorMessage = 'Произошла ошибка при отправке запроса';
                if (xhr.responseJSON && xhr.responseJSON.error) {
                    errorMessage = xhr.responseJSON.error;
                }
                Swal.fire({
                    icon: 'error',
                    title: 'Ошибка',
                    text: errorMessage,
                });
            }
        });
    });
    
    function updateContractStatuses(contract) {
        console.log('Updating contract statuses:', contract);
        const $contractContainer = $('#contract-status-container');
        
        if (contract && contract.STATUS_CHOICES) {
            let statusListHtml = '<ul class="status-list" id="contract-status-list">';
            for (let [status, label] of Object.entries(contract.STATUS_CHOICES)) {
                statusListHtml += `
                <li class="status-item" data-status="${status}">
                    <input type="checkbox" class="status-checkbox me-2"
                           style="display: none;"
                           ${status === contract.contract_status ? 'checked' : ''}>
                    <span class="status-text">${label}</span>
                    <span class="status-icon"><i class="fas fa-check"></i></span>
                </li>
            `;
            }
            statusListHtml += '</ul>';
            
            console.log('New status HTML:', statusListHtml);
            $contractContainer.html(statusListHtml);
            
            // Обновляем отображение статуса
            updateStatusDisplay(contract.contract_status);
            
            // Показываем кнопку редактирования статуса
            $('#edit-contract-status').show();
        } else {
            console.error('Contract or STATUS_CHOICES not found:', contract);
            $contractContainer.html('<p id="no-contract-message">Договор не создан</p>');
        }
        
        // Переинициализируем обработчики событий для статусов
        setTimeout(initializeStatusEventListeners, 0);
    }
    
    function updateStatusDisplay(currentStatus) {
        const $statusItems = $('.status-item');
        let currentReached = false;
        
        $statusItems.each(function () {
            const $item = $(this);
            const itemStatus = $item.data('status');
            $item.removeClass('status-current status-completed');
            
            if (itemStatus === currentStatus) {
                $item.addClass('status-current');
                currentReached = true;
            } else if (!currentReached) {
                $item.addClass('status-completed');
            }
        });
    }
    
    function resetStatusDisplay() {
        const $statusItems = $('.status-item');
        $statusItems.removeClass('status-current status-completed');
    }
    
    function initializeStatusEventListeners() {
        const $editButton = $('#edit-contract-status');
        const $saveButton = $('#save-contract-status');
        const $cancelButton = $('#cancel-contract-status');
        const $statusList = $('#contract-status-list');
        const $statusActions = $('#status-actions');
        const $statusCheckboxes = $statusList.find('.status-checkbox');
        
        // Удаляем предыдущие обработчики событий
        $editButton.off('click');
        $cancelButton.off('click');
        $saveButton.off('click');
        $statusList.off('change', '.status-checkbox');
        
        $editButton.on('click', function () {
            resetStatusDisplay();
            $statusCheckboxes.show().prop('checked', false);
            $statusActions.show();
            $editButton.hide();
        });
        
        $cancelButton.on('click', function () {
            $statusCheckboxes.hide();
            $statusActions.hide();
            $editButton.show();
            updateStatusDisplay(currentStatus);
        });
        
        $saveButton.on('click', function () {
            const selectedStatus = $statusCheckboxes.filter(':checked').closest('.status-item').data('status');
            console.log('Selected status:', selectedStatus);
            if (!selectedStatus) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Предупреждение',
                    text: 'Пожалуйста выберите статус',
                });
                return;
            }
            
            $.ajax({
                url: 'update_contract_status',
                method: 'POST',
                headers: {
                    'X-CSRFToken': csrftoken
                },
                data: JSON.stringify({
                    new_status: selectedStatus
                }),
                contentType: 'application/json',
                success: function (data) {
                    if (data.success) {
                        $statusCheckboxes.hide();
                        $statusActions.hide();
                        $editButton.show();
                        updateStatusDisplay(selectedStatus);
                        currentStatus = selectedStatus;
                    } else {
                        Swal.fire({
                            icon: 'error',
                            title: 'Ошибка',
                            text: 'Не удалось обновить статус',
                        });
                    }
                },
                error: function () {
                    Swal.fire({
                        icon: 'error',
                        title: 'Ошибка',
                        text: 'Произошла ошибка при обновлении статуса',
                    });
                }
            });
        });
        
        $statusList.on('change', '.status-checkbox', function () {
            $statusCheckboxes.not(this).prop('checked', false);
        });
    }
    
    // Инициализация обработчиков событий при загрузке страницы
    $(document).ready(function () {
        if (currentStatus) {
            updateStatusDisplay(currentStatus);
        }
        initializeStatusEventListeners();
    });
    
    // Логика работы блока "Условия договора"
    
    var $contractAdvancePercent = $('#contract-advance-percent');
    var $contractIntermediatePaymentPercent = $('#contract-intermediate-payment-percent');
    var $contractPostPaymentPercent = $('#contract-post-payment-percent');
    var $contractPaymentDeadline = $('#contract-payment-deadline');
    
    var $editConditionBtn = $('#edit-contract-condition');
    var $saveConditionBtn = $('#save-contract-condition');
    var $cancelConditionBtn = $('#cancel-contract-condition');
    
    // Переменная для хранения начального значения поля
    var initialContractAdvancePercent = $contractAdvancePercent.val();
    var initialContractIntermediatePaymentPercent = $contractIntermediatePaymentPercent.val();
    var initialContractPostPaymentPercent = $contractPostPaymentPercent.val();
    var initialContractPaymentDeadline = $contractPaymentDeadline.val();
    
    $editConditionBtn.on('click', function () {
        initialContractAdvancePercent = $contractAdvancePercent.val();
        initialContractIntermediatePaymentPercent = $contractIntermediatePaymentPercent.val();
        initialContractPostPaymentPercent = $contractPostPaymentPercent.val();
        initialContractPaymentDeadline = $contractPaymentDeadline.val();
        $contractAdvancePercent.prop('readonly', false);
        $contractAdvancePercent.prop('disabled', false);
        $contractIntermediatePaymentPercent.prop('readonly', false);
        $contractIntermediatePaymentPercent.prop('disabled', false);
        $contractPostPaymentPercent.prop('readonly', false);
        $contractPostPaymentPercent.prop('disabled', false);
        $contractPaymentDeadline.prop('readonly', false);
        $contractPaymentDeadline.prop('disabled', false);
        $editConditionBtn.hide();
        $saveConditionBtn.show();
        $cancelConditionBtn.show();
    });
    
    $cancelConditionBtn.on('click', function () {
        $contractAdvancePercent.val(initialContractAdvancePercent);
        $contractAdvancePercent.prop('readonly', true);
        $contractAdvancePercent.prop('disabled', true);
        $contractIntermediatePaymentPercent.val(initialContractIntermediatePaymentPercent);
        $contractIntermediatePaymentPercent.prop('readonly', true);
        $contractIntermediatePaymentPercent.prop('disabled', true);
        $contractPostPaymentPercent.val(initialContractPostPaymentPercent);
        $contractPostPaymentPercent.prop('readonly', true);
        $contractPostPaymentPercent.prop('disabled', true);
        $contractPaymentDeadline.val(initialContractPaymentDeadline);
        $contractPaymentDeadline.prop('readonly', true);
        $contractPaymentDeadline.prop('disabled', true);
        $editConditionBtn.show();
        $saveConditionBtn.hide();
        $cancelConditionBtn.hide();
        calculateAdvanceAmount();
        calculateIntermediatePaymentAmount();
        calculatePostPaymentAmount();
        
    });
    
    $saveConditionBtn.on('click', function () {
        var newAdvancePercent = $contractAdvancePercent.val();
        calculateAdvanceAmount();
        var newIntermediatePaymentPercent = $contractIntermediatePaymentPercent.val();
        calculateIntermediatePaymentAmount();
        var newPostPaymentPercent = $contractPostPaymentPercent.val();
        calculatePostPaymentAmount();
        var newPaymentDeadline = $contractPaymentDeadline.val();
        
        $.ajax({
            url: `update-contract-condition`,
            method: 'POST',
            headers: {
                'X-CSRFToken': csrftoken
            },
            data: {
                new_advance: newAdvancePercent,
                new_intermediate_payment: newIntermediatePaymentPercent,
                new_post_payment: newPostPaymentPercent,
                new_payment_deadline: newPaymentDeadline
            },
            success: function (response) {
                console.log('Received response:', response);
                if (response.success) {
                    console.log('Contract updated successfully');
                    $contractAdvancePercent.prop('readonly', true);
                    $contractAdvancePercent.prop('disabled', true);
                    $contractIntermediatePaymentPercent.prop('readonly', true);
                    $contractIntermediatePaymentPercent.prop('disabled', true);
                    $contractPostPaymentPercent.prop('readonly', true);
                    $contractPostPaymentPercent.prop('disabled', true);
                    $contractPaymentDeadline.prop('readonly', true);
                    $contractPaymentDeadline.prop('disabled', true);
                    $editConditionBtn.show();
                    $saveConditionBtn.hide();
                    $cancelConditionBtn.hide();
                } else {
                    console.error('Error updating contract:', response.error);
                    Swal.fire({
                        icon: 'error',
                        title: 'Ошибка',
                        text: response.error,
                    });
                }
            },
            error: function (xhr, status, error) {
                console.error('AJAX error:', status, error);
                console.log('Response text:', xhr.responseText);
                let errorMessage = 'Произошла ошибка при отправке запроса';
                if (xhr.responseJSON && xhr.responseJSON.error) {
                    errorMessage = xhr.responseJSON.error;
                }
                Swal.fire({
                    icon: 'error',
                    title: 'Ошибка',
                    text: errorMessage,
                });
            }
        });
    });
    
});