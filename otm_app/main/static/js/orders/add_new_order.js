$(document).ready(function () {
    const isSuperUser = window.isSuperUser === true || window.isSuperUser === 'true';
    
    var csrfToken = $('input[name="csrfmiddlewaretoken"]').val();
    
    $('#customer').prop("disabled", true);
    $('#affiliates').prop("disabled", true);
    $('#divisions').prop("disabled", true);
    
    // кнопка добавления новой страны и функционал модального окна добавления новой страны
    $(document).on('click', '.create-new-country', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#country').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addCountryModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newCountryInput').val(term).trigger('input');
    });
    $('#saveCountryBtn').on('click', function () {
        var enteredCountry = $('#newCountryInput').val();
        $('#newCountryInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newCountryInput').removeClass('is-invalid');
            $('#countryErrorMessage').remove();
        });
        // Make an AJAX request to check if the country already exists in the database
        $.ajax({
            url: 'check_country',
            type: 'POST',
            data: {
                country: enteredCountry,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newCountryInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newCountryInput').after('<p class="text-danger" id="countryErrorMessage">Данная страна существует в базе данных</p>');
                    console.log('Country already exists in the database');
                } else {
                    // If the country doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_country',
                        type: 'POST',
                        data: {
                            country: enteredCountry,
                            csrfmiddlewaretoken: csrfToken
                        },
                        success: function (response) {
                            var newCountryId = response.id;
                            var newCountryName = response.country;
                            var newOption = $('<option>', {
                                value: newCountryId,
                                text: newCountryName
                            });
                            $('#country').append(newOption).val(newCountryId);
                            console.log('New country added:', response);
                            $('#country').trigger('change');
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new country:', errorThrown);
                        }
                    });
                    $('#addCountryModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check country:', errorThrown);
            }
        });
    });
    
    
    // создание выпадающего списка select2 для поля "Страна" и функционал по добавлению новой страны
    // через кнопку с всплывающим модальным окном
    $('#country').select2({
        theme: 'bootstrap-5',
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-country">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        allowClear: true,
        minimumInputLength: 1,
        dropdownParent: $('#country').parent(),
        width: "100%",
        placeholder: 'Выберите страну... ',
        ajax: {
            url: 'get_countries',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                var results = $.map(data, function (item) {
                    return {id: item.id, text: item.country};
                });
                
                // Проверка, нет ли введенной страны в результатах
                var enteredCountry = $('#country').val();
                var countryExists = results.some(function (item) {
                    return item.text.toLowerCase() === enteredCountry.toLowerCase();
                });
                
                // Если введенная страна не существует, добавьте ее в результаты
                if (enteredCountry && !countryExists) {
                    results.push({id: enteredCountry, text: enteredCountry});
                }
                
                return {results: results};
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('AJAX request failed:', errorThrown);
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
        },
    }).on('change', function () {
        var countryId = $(this).val();
        console.log('Выбрана страна:', countryId)
        if (countryId) {
            console.log('Выбрана страна:', countryId)
            $('#customer').prop("disabled", false);
            $('#customer').val(null);
            // Load cities for the selected country
            $.ajax({
                url: 'get_customers',  // Replace with your URL to retrieve cities based on countryId
                dataType: 'json',
                type: 'GET',
                data: {
                    countryId: countryId
                },
                success: function (data) {
                    $('#customer').html('<option value="">Выберите заказчика... </option>');
                    $.each(data, function (index, item) {
                        $('#customer').append('<option value="' + item.id + '">' + item.customer + '</option>');
                    });
                },
                error: function () {
                    // Handle any error that may occur
                }
            });
        } else {
            $('#customer').prop("disabled", true).val(null).trigger('change');
        }
    });
    
    $('#modalAddOrder_update').on('show.bs.modal', function () {
        const defaultCountry = {id: 29, text: 'Россия'};
        // Создаём <option> и сразу помечаем selected, но это ещё не запускает change
        const defaultOption = new Option(defaultCountry.text, defaultCountry.id, true, true);
        $('#country')
            .append(defaultOption)             // добавили пункт
            .val(defaultCountry.id)            // сделали его значением селекта
            .trigger('change');                // <-- здесь запускается ваш handler!
    });
    
    // кнопка добавления нового заказчика
    $(document).on('click', '.create-new-customer', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#customer').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addCustomerModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newCustomerInput').val(term).trigger('input');
    });
    
    // функционал модального окна добавления нового заказчика
    $('#saveCustomerBtn').on('click', function () {
        var selectedCountryId = $('#country').val();
        console.log(selectedCountryId)
        var enteredCustomer = $('#newCustomerInput').val();
        var enteredCustomerFull = $('#newCustomerInputFull').val();
        console.log(enteredCustomer)
        $('#newCustomerInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newCustomerInput').removeClass('is-invalid');
            $('#customerErrorMessage').remove();
        });
        
        if (selectedCountryId && enteredCustomer) {
            // Make an AJAX request to check if the customer already exists in the database
            $.ajax({
                url: 'check_customer',
                type: 'POST',
                data: {
                    customer: enteredCustomer,
                    csrfmiddlewaretoken: csrfToken
                },
                success: function (response) {
                    if (response.exists) {
                        // Add red border color to the input field
                        $('#newCustomerInput').addClass('is-invalid');
                        // Display the message in red and smaller font size
                        $('#newCustomerInput').after('<p class="text-danger" id="customerErrorMessage">Данный заказчик существует в базе данных</p>');
                        console.log('Customer already exists in the database');
                    } else {
                        // Make an AJAX request to save the new customer to the database
                        $.ajax({
                            url: 'add_customer',
                            type: 'POST',
                            data: {
                                countryId: selectedCountryId,
                                customerName: enteredCustomer,
                                customerFullName: enteredCustomerFull,
                                csrfmiddlewaretoken: csrfToken
                            },
                            success: function (response) {
                                console.log('New customer added:', response);
                                var newCustomerId = response.id;
                                var newCustomerName = response.customer;
                                var newOption = $('<option>', {
                                    value: newCustomerId,
                                    text: newCustomerName
                                });
                                $('#customer').append(newOption).val(newCustomerId);
                                $('#customer').trigger('change');
                                // Optionally, you can update the customer dropdown here
                                $('#addCustomerModal').modal('hide');
                            },
                            error: function (xhr, textStatus, errorThrown) {
                                console.error('Failed to add new customer:', errorThrown);
                            }
                        });
                    }
                },
                error: function (xhr, textStatus, errorThrown) {
                    console.error('Failed to check customer:', errorThrown);
                }
            });
        }
    });
    
    
    // создание выпадающего списка select2 для поля "Заказчик" и функционал по добавлению нового заказчика
    // через кнопку с всплывающим модальным окном
    $('#customer').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-customer">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#customer').parent(),
        placeholder: 'Выберите заказчика... ',
        minimumInputLength: 1,
        allowClear: true
    }).on('change', function () {
        var customerIds = $(this).val();
        console.log('Выбран заказчик:', customerIds)
        if (customerIds) {
            $('#affiliates').prop("disabled", false);
            $('#affiliates').val(null);
            $.ajax({
                url: 'get_affiliates',
                dataType: 'json',
                type: 'GET',
                data: {
                    customerIds: customerIds
                },
                success: function (data) {
                    $('#affiliates').html('');
                    $.each(data, function (index, item) {
                        $('#affiliates').append('<option value="' + item.id + '">' + item.affiliate + '</option>');
                    });
                },
                error: function () {
                    // Handle any error that may occur
                }
            });
        } else {
            $('#affiliates').prop("disabled", true).val(null).trigger('change');
            console.log('заказчик не выбран')
        }
    });
    
    
    // кнопка добавления нового филиала
    $(document).on('click', '.create-new-affiliate', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#affiliates').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addAffiliateModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newAffiliateInput').val(term).trigger('input');
    });
    
    // функционал модального окна добавления нового филиала
    $('#saveAffiliateBtn').on('click', function () {
        var selectedCustomerId = $('#customer').val();
        console.log(selectedCustomerId)
        var enteredAffiliate = $('#newAffiliateInput').val();
        var enteredAffiliateFull = $('#newAffiliateInputFull').val();
        console.log(enteredAffiliate)
        $('#newAffiliateInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newAffiliateInput').removeClass('is-invalid');
            $('#affiliateErrorMessage').remove();
        });
        
        if (selectedCustomerId && enteredAffiliate) {
            // Make an AJAX request to check if the affiliate already exists in the database
            $.ajax({
                url: 'check_affiliate',
                type: 'POST',
                data: {
                    affiliate: enteredAffiliate,
                    csrfmiddlewaretoken: csrfToken
                },
                success: function (response) {
                    if (response.exists) {
                        // Add red border color to the input field
                        $('#newAffiliateInput').addClass('is-invalid');
                        // Display the message in red and smaller font size
                        $('#newAffiliateInput').after('<p class="text-danger" id="affiliateErrorMessage">Данный филиал существует в базе данных</p>');
                        console.log('Affiliate already exists in the database');
                    } else {
                        // Make an AJAX request to save the new customer to the database
                        $.ajax({
                            url: 'add_affiliate',
                            type: 'POST',
                            data: {
                                customerId: selectedCustomerId,
                                affiliateName: enteredAffiliate,
                                affiliateFullName: enteredAffiliateFull,
                                csrfmiddlewaretoken: csrfToken
                            },
                            success: function (response) {
                                console.log('New affiliate added:', response);
                                var newAffiliateId = response.id;
                                var newAffiliateName = response.affiliate;
                                var newOption = $('<option>', {
                                    value: newAffiliateId,
                                    text: newAffiliateName
                                });
                                $('#affiliates').append(newOption);
                                
                                // Получение текущих выбранных значений
                                var currentSelection = $('#affiliates').val() || [];
                                // Добавление нового филиала к выбранным
                                currentSelection.push(newAffiliateId);
                                // Установление обновленного списка выбранных филиалов
                                $('#affiliates').val(currentSelection).trigger('change');
                                // Закрытие модального окна
                                $('#addAffiliateModal').modal('hide');
                            },
                            error: function (xhr, textStatus, errorThrown) {
                                console.error('Failed to add new affiliate:', errorThrown);
                            }
                        });
                    }
                },
                error: function (xhr, textStatus, errorThrown) {
                    console.error('Failed to check affiliate:', errorThrown);
                }
            });
        }
    });
    
    
    // создание выпадающего списка select2 для поля "Филиал" и функционал по добавлению нового филиала
    // через кнопку с всплывающим модальным окном
    $('#affiliates').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-affiliate">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#affiliates').parent(),
        placeholder: 'Выберите филиал... ',
        minimumInputLength: 1,
        allowClear: true
    }).on('change', function () {
        var affiliateIds = $(this).val().filter(id => id !== '');
        console.log('выбран филиал:', affiliateIds)
        if (affiliateIds.length > 0) {
            console.log('длина филиалов больше 0')
            $('#divisions').prop("disabled", false);
            // Assuming you have an endpoint or function to retrieve districts based on cityIds
            $.ajax({
                url: 'get_divisions',
                dataType: 'json',
                type: 'GET',
                data: {
                    affiliateIds: affiliateIds
                },
                success: function (data) {
                    // Сохранить текущие выбранные значения (строки)
                    var prevSelected = $('#divisions').val() || [];
                    
                    // Очистить и заполнить новыми опциями
                    $('#divisions').html('');
                    $.each(data, function (index, item) {
                        var idStr = String(item.id);
                        // отмечаем option selected, если он был выбран до этого
                        var isSelected = prevSelected.indexOf(idStr) !== -1;
                        $('#divisions').append(
                            $('<option>', {value: idStr, text: item.division, selected: isSelected})
                        );
                    });
                    
                    // Populate the modalAffiliateSelect field with selected affiliates
                    var selectedAffiliateIds = $('#affiliates').val();
                    $('#modalAffiliateSelect').html('');
                    $.each(selectedAffiliateIds, function (index, affiliateId) {
                        var affiliateName = $('#affiliates option[value="' + affiliateId + '"]').text();
                        $('#modalAffiliateSelect').append('<option value="' + affiliateId + '">' + affiliateName + '</option>');
                    });
                },
                error: function () {
                    // Handle any error that may occur
                }
            });
        } else {
            $('#divisions').prop("disabled", true).val(null).trigger('change');
            console.log('филиал не выбран')
        }
    });
    
    
    // кнопка добавления нового отдела
    $(document).on('click', '.create-new-division', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#divisions').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addDivisionModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newDivisionInput').val(term).trigger('input');
    });
    
    // функционал модального окна добавления нового отдела
    $('#saveDivisionBtn').on('click', function () {
        var selectedAffiliateId = $('#modalAffiliateSelect').val();
        console.log(selectedAffiliateId)
        var enteredDivision = $('#newDivisionInput').val();
        console.log(enteredDivision)
        $('#newDivisionInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newDivisionInput').removeClass('is-invalid');
            $('#divisionErrorMessage').remove();
        });
        
        if (selectedAffiliateId && enteredDivision) {
            // Make an AJAX request to check if the affiliate already exists in the database
            $.ajax({
                url: 'check_division',
                type: 'POST',
                data: {
                    affiliateId: selectedAffiliateId,
                    division: enteredDivision,
                    csrfmiddlewaretoken: csrfToken
                },
                success: function (response) {
                    if (response.exists) {
                        // Add red border color to the input field
                        $('#newDivisionInput').addClass('is-invalid');
                        // Display the message in red and smaller font size
                        $('#newDivisionInput').after('<p class="text-danger" id="divisionErrorMessage">Данный отдел существует в базе данных</p>');
                        console.log('Division already exists in the database');
                    } else {
                        // Make an AJAX request to save the new customer to the database
                        $.ajax({
                            url: 'add_division',
                            type: 'POST',
                            data: {
                                affiliateId: selectedAffiliateId,
                                divisionName: enteredDivision,
                                csrfmiddlewaretoken: csrfToken
                            },
                            success: function (response) {
                                console.log('New division added:', response);
                                var newDivisionId = response.id;
                                var newDivisionName = response.division;
                                var newOption = $('<option>', {
                                    value: newDivisionId,
                                    text: newDivisionName
                                });
                                $('#divisions').append(newOption);
                                // Получение текущих выбранных значений
                                var currentSelection = $('#divisions').val() || [];
                                // Добавление нового отдела к выбранным
                                currentSelection.push(newDivisionId);
                                // Установление обновленного списка выбранных филиалов
                                $('#divisions').val(currentSelection).trigger('change');
                                // Закрытие модального окна
                                $('#addDivisionModal').modal('hide');
                            },
                            error: function (xhr, textStatus, errorThrown) {
                                console.error('Failed to add new division:', errorThrown);
                            }
                        });
                    }
                },
                error: function (xhr, textStatus, errorThrown) {
                    console.error('Failed to check division:', errorThrown);
                }
            });
        }
    });
    
    
    // создание выпадающего списка select2 для поля "Отдел" и функционал по добавлению нового филиала
    // через кнопку с всплывающим модальным окном
    $('#divisions').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-division">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#divisions').parent(),
        placeholder: 'Выберите отдел филиала... ',
        allowClear: true,
        minimumInputLength: 1
    });
    
    function initSelect2WithAjax(selector, url, placeholder, createNewButtonClass) {
        return $(selector).select2({
            placeholder: placeholder,
            allowClear: true,
            theme: 'bootstrap-5',
            width: "100%",
            language: {
                noResults: function () {
                    // Берём текущее значение из строки поиска Select2
                    const term = $('.select2-container--open .select2-search__field').val() || '';
                    // Формируем HTML разметку
                    return $(`
                        <div class="text-center py-2">
                          <div>Совпадений не найдено</div>
                          <button type="button"
                                  class="btn btn-primary btn-sm mt-2 ${createNewButtonClass}">
                            Добавить «${term}»
                          </button>
                        </div>
                      `);
                }
            },
            dropdownParent: $(selector).parent(),
            ajax: {
                url: url,
                dataType: 'json',
                delay: 250,
                data: function (params) {
                    return {
                        search: params.term,
                        page: params.page || 1
                    };
                },
                processResults: function (data, params) {
                    params.page = params.page || 1;
                    return {
                        results: data.results,
                        pagination: {
                            more: data.pagination.more
                        }
                    };
                },
                cache: true
            },
            dropdownCssClass: "bigdrop",
            escapeMarkup: function (m) {
                return m;
            }
        });
    }
    
    const objectSelect2 = initSelect2WithAjax(
        '#objects_order',
        'get_all_objects',
        'Все объекты',
        'create-new-order-object'
    );
    
    // кнопка добавления нового объекта
    $(document).on('click', '.create-new-order-object', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#objects_order').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addOrderObjectModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newOrderObjectInput').val(term).trigger('input');
    });
    
    
    // функционал модального окна добавления нового объекта без привязки к отделу
    $('#saveOrderObjectBtn').on('click', function () {
        var enteredOrderObject = $('#newOrderObjectInput').val();
        $('#newOrderObjectInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newOrderObjectInput').removeClass('is-invalid');
            $('#OrderObjectErrorMessage').remove();
        });
        if (enteredOrderObject) {
            $.ajax({
                url: 'check_order_object',
                type: 'POST',
                data: {
                    OrderObject: enteredOrderObject,
                    csrfmiddlewaretoken: csrfToken
                },
                success: function (response) {
                    if (response.exists) {
                        // Add red border color to the input field
                        $('#newOrderObjectInput').addClass('is-invalid');
                        // Display the message in red and smaller font size
                        $('#newOrderObjectInput').after('<p class="text-danger" id="OrderObjectErrorMessage">Данный объект существует в базе данных</p>');
                        console.log('OrderObject already exists in the database');
                    } else {
                        // Make an AJAX request to save the new customer to the database
                        $.ajax({
                            url: 'add_order_object',
                            type: 'POST',
                            data: {
                                divisionId: '',
                                OrderObjectName: enteredOrderObject,
                                csrfmiddlewaretoken: csrfToken
                            },
                            success: function (response) {
                                console.log('Новый объект добавлен:', response);
                                var newOrderObjectId = response.id;
                                var newOrderObjectName = response.object;
                                var newOption = $('<option>', {
                                    value: newOrderObjectId,
                                    text: newOrderObjectName
                                });
                                $('#objects_order').append(newOption);
                                // Получение текущих выбранных значений
                                var currentSelection = $('#objects_order').val() || [];
                                // Добавление нового объекта к выбранным
                                currentSelection.push(newOrderObjectId);
                                // Установление обновленного списка выбранных объектов
                                $('#objects_order').val(currentSelection).trigger('change');
                                // Закрытие модального окна
                                $('#addOrderObjectModal').modal('hide');
                            },
                            error: function (xhr, textStatus, errorThrown) {
                                console.error('Failed to add new order object:', errorThrown);
                            }
                        });
                    }
                },
                error: function (xhr, textStatus, errorThrown) {
                    console.error('Failed to check OrderObject:', errorThrown);
                }
            });
        } else {
            $('#newOrderObjectInput').addClass('is-invalid');
            $('#newOrderObjectInput').after('<p class="text-danger" id="OrderObjectErrorMessage_d">Название объекта не введено</p>');
        }
    })
    
    
    $('#equipments').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                if (!isSuperUser) {
                    // Обычным пользователям показываем только текст
                    return $('<div class="text-center py-2">Совпадений не найдено</div>');
                }
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-order-equipment">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#equipments').parent(),
        placeholder: 'Выберите Оборудование... ',
        allowClear: true,
        minimumInputLength: 1,
        ajax: {
            url: 'get_equipments',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.equipment};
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
    
    $('#equipments_zip').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                if (!isSuperUser) {
                    // Обычным пользователям показываем только текст
                    return $('<div class="text-center py-2">Совпадений не найдено</div>');
                }
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-order-equipment-zip">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#equipments_zip').parent(),
        placeholder: 'Выберите Оборудование ЗИП... ',
        allowClear: true,
        minimumInputLength: 1,
        ajax: {
            url: 'get_equipments',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.equipment + ' [ЗИП]'};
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
    
    $('#pqs').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-order-pq">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#pqs').parent(),
        placeholder: 'Выберите Участников запроса... ',
        allowClear: true,
        minimumInputLength: 1,
        ajax: {
            url: 'get_pqs',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.pq};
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
    $('#works').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                if (!isSuperUser) {
                    // Обычным пользователям показываем только текст
                    return $('<div class="text-center py-2">Совпадений не найдено</div>');
                }
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-order-work">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#works').parent(),
        placeholder: 'Выберите Тип работ... ',
        allowClear: true,
        minimumInputLength: 1,
        ajax: {
            url: 'get_works',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.TypeOfWork};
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
    
    $('#intermediary').select2({
        theme: 'bootstrap-5',
        width: "100%",
        language: {
            noResults: function () {
                // Берём текущее значение из строки поиска Select2
                const term = $('.select2-container--open .select2-search__field').val() || '';
                if (!isSuperUser) {
                    // Обычным пользователям показываем только текст
                    return $('<div class="text-center py-2">Совпадений не найдено</div>');
                }
                // Формируем HTML разметку
                return $(`
                <div class="text-center py-2">
                  <div>Совпадений не найдено</div>
                  <button type="button"
                          class="btn btn-primary btn-sm mt-2 create-new-order-intermediary">
                    Добавить «${term}»
                  </button>
                </div>
              `);
            }
        },
        dropdownParent: $('#intermediary').parent(),
        placeholder: 'Выберите фирму-контрагента... ',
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
    $('#designer').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#designer').parent(),
        placeholder: 'Выберите Проектировщика... ',
        allowClear: true,
        minimumInputLength: 1,
        ajax: {
            url: 'get_designer',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.designer};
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
    
    $('#manager').select2({
        theme: 'bootstrap-5',
        language: 'ru',
        width: "100%",
        dropdownParent: $('#manager').parent(),
        placeholder: 'Выберите менеджера... ',
        allowClear: true,
        ajax: {
            url: 'get_manager',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.first_name + " " + item.last_name};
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
    
    
    $('#related_orders').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#related_orders').parent(),
        placeholder: 'Выберите связанные заказы... ',
        // allowClear: true,
        ajax: {
            url: 'get_related_orders',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.order_number};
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
    
    
    // кнопка добавления нового оборудования и функционал модального окна добавления нового оборудования
    $(document).on('click', '.create-new-order-equipment', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#equipments').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addEquipmentModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newEquipmentInput').val(term).trigger('input');
    });
    $('#saveEquipmentBtn').on('click', function () {
        var enteredEquipment = $('#newEquipmentInput').val();
        $('#newEquipmentInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newEquipmentInput').removeClass('is-invalid');
            $('#equipmentErrorMessage').remove();
        });
        // Make an AJAX request to check if the equipment already exists in the database
        $.ajax({
            url: 'check_equipment',
            type: 'POST',
            data: {
                equipment: enteredEquipment,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newEquipmentInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newEquipmentInput').after('<p class="text-danger" id="equipmentErrorMessage">Данное оборудование существует в базе данных</p>');
                    console.log('Equipment already exists in the database');
                } else {
                    // If the equipment doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_equipment',
                        type: 'POST',
                        data: {
                            equipment: enteredEquipment,
                            csrfmiddlewaretoken: csrfToken
                        },
                        success: function (response) {
                            var newEquipmentId = response.id;
                            var newEquipmentName = response.equipment;
                            var newOption = $('<option>', {
                                value: newEquipmentId,
                                text: newEquipmentName
                            });
                            $('#equipments').append(newOption);
                            // Получение текущих выбранных значений
                            var currentSelection = $('#equipments').val() || [];
                            // Добавление нового оборудования к выбранным
                            currentSelection.push(newEquipmentId);
                            // Установление обновленного списка выбранных филиалов
                            $('#equipments').val(currentSelection).trigger('change');
                            console.log('New equipment added:', response);
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new equipment:', errorThrown);
                        }
                    });
                    $('#addEquipmentModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check country:', errorThrown);
            }
        });
    });
    
    // кнопка добавления нового оборудования и функционал модального окна добавления нового оборудования
    $(document).on('click', '.create-new-order-equipment-zip', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#equipments').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addEquipmentModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newEquipmentInput').val(term).trigger('input');
    });
    
    // кнопка добавления нового участника запроса и функционал модального окна добавления нового участника запроса
    $(document).on('click', '.create-new-order-pq', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#pqs').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addPqModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newPqInput').val(term).trigger('input');
    });
    let contactIndex = 0;
    
    // Шаблон карточки контакта
    function getContactCard(idx) {
        return $(`
          <div class="contact-card" data-idx="${idx}">
            <span class="remove-contact">&times;</span>
            <div class="row g-2">
              <div class="col-md-6">
                <label class="form-label">ФИО</label>
                <input type="text" class="form-control contact-name" placeholder="ФИО">
              </div>
              <div class="col-md-6">
                <label class="form-label">Должность</label>
                <input type="text" class="form-control contact-post" placeholder="Должность">
              </div>
              <div class="col-md-6">
                <label class="form-label">Эл. почта</label>
                <input type="email" class="form-control contact-email" placeholder="Email">
              </div>
              <div class="col-md-6">
                <label class="form-label">Телефон</label>
                <input type="text" class="form-control contact-phone" placeholder="Телефон">
              </div>
              <div class="col">
                <label class="form-label">Адрес</label>
                <input type="text" class="form-control contact-address" placeholder="Адрес">
              </div>
            </div>
          </div>
        `);
    }
    
    // добавить новую контактную карточку
    $('#addContactBtn').on('click', function () {
        const card = getContactCard(contactIndex++);
        $('#contactsContainer').append(card);
    });
    
    // удалить карточку контакта
    $('#contactsContainer').on('click', '.remove-contact', function () {
        $(this).closest('.contact-card').remove();
    });
    
    $('#savePqBtn').on('click', function () {
        var enteredPq = $('#newPqInput').val();
        var enteredPqFull = $('#newPqInputFull').val();
        $('#newPqInput').on('input', function () {
            $('#newPqInput').removeClass('is-invalid');
            $('#pqErrorMessage').remove();
        });
        // собираем контакты
        const contacts = [];
        $('#contactsContainer .contact-card').each(function () {
            const $c = $(this);
            contacts.push({
                name: $c.find('.contact-name').val().trim(),
                post: $c.find('.contact-post').val().trim(),
                email: $c.find('.contact-email').val().trim(),
                phone: $c.find('.contact-phone').val().trim(),
                address: $c.find('.contact-address').val().trim(),
            });
        });
        $.ajax({
            url: 'check_pq',
            type: 'POST',
            data: {
                pq: enteredPq,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newPqInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newPqInput').after('<p class="text-danger" id="pqErrorMessage">Данный участник запроса существует в базе данных</p>');
                    console.log('Pq already exists in the database');
                } else {
                    // If the PQ doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_pq',
                        type: 'POST',
                        contentType: 'application/json',
                        data: JSON.stringify({
                            pq: enteredPq,
                            pq_full: enteredPqFull,
                            contacts: contacts
                        }),
                        headers: {'X-CSRFToken': csrfToken},
                        success: function (response) {
                            var newPqId = response.id;
                            var newPqName = response.pq;
                            var newOption = $('<option>', {
                                value: newPqId,
                                text: newPqName
                            });
                            $('#pqs').append(newOption);
                            // Получение текущих выбранных значений
                            var currentSelection = $('#pqs').val() || [];
                            // Добавление нового участника запроса к выбранным
                            currentSelection.push(newPqId);
                            // Установление обновленного списка выбранных филиалов
                            $('#pqs').val(currentSelection).trigger('change');
                            console.log('New pq added:', response);
                            // очистить форму
                            $('#addPqModal input').val('');
                            $('#contactsContainer').empty();
                            contactIndex = 0;
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new pq:', errorThrown);
                        }
                    });
                    $('#addPqModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check pq:', errorThrown);
            }
        });
    });
    
    // кнопка добавления нового типа работ и функционал модального окна добавления нового типа работ
    $(document).on('click', '.create-new-order-work', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#works').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addWorkModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newWorkInput').val(term).trigger('input');
    });
    $('#saveWorkBtn').on('click', function () {
        var enteredWork = $('#newWorkInput').val();
        $('#newWorkInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newWorkInput').removeClass('is-invalid');
            $('#workErrorMessage').remove();
        });
        // Make an AJAX request to check if the Work already exists in the database
        $.ajax({
            url: 'check_work',
            type: 'POST',
            data: {
                TypeOfWork: enteredWork,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newWorkInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newWorkInput').after('<p class="text-danger" id="workErrorMessage">Данный тип работ существует в базе данных</p>');
                    console.log('Work already exists in the database');
                } else {
                    // If the work doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_work',
                        type: 'POST',
                        data: {
                            TypeOfWork: enteredWork,
                            csrfmiddlewaretoken: csrfToken
                        },
                        success: function (response) {
                            var newWorkId = response.id;
                            var newWorkName = response.TypeOfWork;
                            var newOption = $('<option>', {
                                value: newWorkId,
                                text: newWorkName
                            });
                            $('#works').append(newOption);
                            // Получение текущих выбранных значений
                            var currentSelection = $('#works').val() || [];
                            // Добавление нового типа работ к выбранным
                            currentSelection.push(newWorkId);
                            // Установление обновленного списка выбранных филиалов
                            $('#works').val(currentSelection).trigger('change');
                            console.log('New work added:', response);
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new work:', errorThrown);
                        }
                    });
                    $('#addWorkModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check work:', errorThrown);
            }
        });
    });
    
    // кнопка добавления нового типа работ и функционал модального окна добавления нового типа работ
    $(document).on('click', '.create-new-order-intermediary', function () {
        // 2.1 Берём то, что пользователь вводит в поле поиска Select2
        const term = $('.select2-container--open .select2-search__field').val();
        
        // 2.2 Закрываем Select2 dropdown
        $('#intermediaries').select2('close');
        
        // 2.3 Открываем ваше модальное окно добавления новой страны
        $('#addIntermediaryModal').modal('show');
        
        // 2.4 Проставляем в него введённый термин
        $('#newIntermediaryInput').val(term).trigger('input');
    });
    $('#saveIntermediaryBtn').on('click', function () {
        var enteredIntermediary = $('#newIntermediaryInput').val();
        $('#newIntermediaryInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newIntermediaryInput').removeClass('is-invalid');
            $('#intermediaryErrorMessage').remove();
        });
        // Make an AJAX request to check if the Intermediary already exists in the database
        $.ajax({
            url: 'check_intermediary',
            type: 'POST',
            data: {
                intermediary: enteredIntermediary,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newIntermediaryInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newIntermediaryInput').after('<p class="text-danger" id="intermediaryErrorMessage">Данная фирма-контрагент существует в базе данных</p>');
                    console.log('Intermediary already exists in the database');
                } else {
                    // If the Intermediary doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_intermediary',
                        type: 'POST',
                        data: {
                            intermediary: enteredIntermediary,
                            csrfmiddlewaretoken: csrfToken
                        },
                        success: function (response) {
                            var newIntermediaryId = response.id;
                            var newIntermediaryName = response.intermediary;
                            var newOption = $('<option>', {
                                value: newIntermediaryId,
                                text: newIntermediaryName
                            });
                            $('#intermediary').append(newOption).val(newIntermediaryId);
                            console.log('New Intermediary added:', response);
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new Intermediary:', errorThrown);
                        }
                    });
                    $('#addIntermediaryModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check Intermediary:', errorThrown);
            }
        });
    });
    
    // кнопка добавления нового типа работ и функционал модального окна добавления нового типа работ
    $('#addDesignerBtn').on('click', function () {
        $('#addDesignerModal').modal('show');
    });
    $('#saveDesignerBtn').on('click', function () {
        var enteredDesigner = $('#newDesignerInput').val();
        $('#newDesignerInput').on('input', function () {
            // Clear the error message and remove the red border color when the input field is modified
            $('#newDesignerInput').removeClass('is-invalid');
            $('#designerErrorMessage').remove();
        });
        // Make an AJAX request to check if the Designer already exists in the database
        $.ajax({
            url: 'check_designer',
            type: 'POST',
            data: {
                designer: enteredDesigner,
                csrfmiddlewaretoken: csrfToken
            },
            success: function (response) {
                if (response.exists) {
                    // Add red border color to the input field
                    $('#newDesignerInput').addClass('is-invalid');
                    // Display the message in red and smaller font size
                    $('#newDesignerInput').after('<p class="text-danger" id="designerErrorMessage">Данный дизайнер существует в базе данных</p>');
                    console.log('Designer already exists in the database');
                } else {
                    // If the Designer doesn't exist, make another AJAX request to add it to the database
                    $.ajax({
                        url: 'add_designer',
                        type: 'POST',
                        data: {
                            designer: enteredDesigner,
                            csrfmiddlewaretoken: csrfToken
                        },
                        success: function (response) {
                            var newDesignerId = response.id;
                            var newDesignerName = response.designer;
                            var newOption = $('<option>', {
                                value: newDesignerId,
                                text: newDesignerName
                            });
                            $('#designer').append(newOption).val(newDesignerId);
                            console.log('New designer added:', response);
                        },
                        error: function (xhr, textStatus, errorThrown) {
                            console.error('Failed to add new designer:', errorThrown);
                        }
                    });
                    $('#addDesignerModal').modal('hide');
                }
            },
            error: function (xhr, textStatus, errorThrown) {
                console.error('Failed to check designer:', errorThrown);
            }
        });
    });
    
})

$(document).ready(function () {
    $('.select2-multiple').select2({
        width: "100%",
        allowClear: true
    });
});

function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            // Does this cookie string begin with the name we want?
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('addOrderForm_update');
    const url = form.dataset.url;
    const csrfToken = document.querySelector('input[name="csrfmiddlewaretoken"]').value;
    
    // ---- Добавленный блок: обработка Enter в модалке ----
    (function attachEnterSave() {
        const modalEl = document.getElementById('modalAddOrder_update');

        // вспомогательная проверка на Select2-элемент
        function isInSelect2(active) {
            if (!active) return false;
            try {
                return (active.closest && active.closest('.select2-container') !== null) ||
                       active.classList.contains('select2-search__field') ||
                       active.classList.contains('select2-selection') ||
                       active.classList.contains('select2-selection__rendered');
            } catch (err) {
                return false;
            }
        }

        // где вешаем — на модалку (предпочтительно) или на сам form
        const target = modalEl || form || document;
        target.addEventListener('keydown', function(event) {
            // Проверяем Enter
            if (event.key !== 'Enter' && event.keyCode !== 13) return;

            const activeElement = document.activeElement;

            // Не сабмитим, если фокус в textarea или внутри Select2
            if (activeElement && activeElement.tagName === 'TEXTAREA') return;
            if (isInSelect2(activeElement)) return;

            // Не хотим срабатывать при нажатии Enter на кнопках/линках/элементах, закрывающих модалку
            const tag = activeElement && activeElement.tagName;
            const type = activeElement && activeElement.type;
            if (activeElement && (activeElement.hasAttribute && activeElement.hasAttribute('data-bs-dismiss'))) return;
            if (type === 'button' || type === 'submit' || tag === 'A' || tag === 'BUTTON') return;

            // Если модалка закрыта — не реагируем
            if (modalEl && !modalEl.classList.contains('show')) return;

            // Предотвратить дефолт и инициировать submit формы
            event.preventDefault();
            event.stopPropagation();

            // Надежно инициируем submit так, чтобы ваш обработчик form.addEventListener('submit', ...) сработал
            if (typeof form.requestSubmit === 'function') {
                form.requestSubmit();
            } else {
                // fallback: найдём кнопку submit и кликнем, либо диспатчим событие submit
                const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
                if (submitBtn) {
                    submitBtn.click();
                } else {
                    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                }
            }
        }, true); // use capture to catch Enter earlier (опционально)
    })();
    // ---- Конец добавленного блока ----
    
    const multiClean = selector => {
        const v = $(selector).val();
        if (!v) return [];
        // если single value, превратить в массив и отфильтровать
        const arr = Array.isArray(v) ? v : [v];
        return arr.filter(x => x !== '' && x != null);
    };
    const singleClean = selector => {
        const v = $(selector).val();
        return (v === '' || v == null) ? null : v;
    };
    
    form.addEventListener('submit', async e => {
        e.preventDefault();
        
        // Собираем payload, но используем чистые версии для select-ов
        const payload = {
            related_orders: multiClean('#related_orders'),
            order_status: singleClean('#order_status') || 'N',
            managers: multiClean('#manager'),
            start_date: $('#start_date').val() || '',
            ship_date: $('#ship_date').val() || '',
            country: singleClean('#country'),
            customer: singleClean('#customer'),
            affiliates: multiClean('#affiliates'),
            divisions: multiClean('#divisions'),
            objects_order: multiClean('#objects_order'),
            equipments: multiClean('#equipments'),
            equipments_zip: multiClean('#equipments_zip'),
            works: multiClean('#works'),
            tender_number: $('#tender_number').val() || '',
            pqs: multiClean('#pqs'),
            intermediary: singleClean('#intermediary'),
            note: $('#note').val() || ''
        };
        
        // Ещё дополнительная страховка: удаляем пустые строки из массивов
        Object.keys(payload).forEach(k => {
            if (Array.isArray(payload[k])) {
                payload[k] = payload[k].filter(x => x !== '' && x != null);
            }
        });
        
        console.log('Payload:', payload);
        
        try {
            const resp = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': csrfToken
                },
                body: JSON.stringify(payload)
            });
            
            if (resp.ok) {
                // Закрываем модалку
                const modalEl = document.getElementById('modalAddOrder_update');
                const modal = bootstrap.Modal.getInstance(modalEl)
                    || new bootstrap.Modal(modalEl);
                modal.hide();
                
                form.reset();
                
                ['#related_orders', '#manager', '#affiliates', '#divisions',
                    '#objects_order', '#equipments', '#equipments_zip',
                    '#works', '#pqs', '#intermediary', '#country', '#customer'
                ].forEach(selector => {
                    // если это multiple
                    if ($(selector).prop('multiple')) {
                        $(selector).val([]).trigger('change');
                    } else {
                        // single‐select (например country/customer/intermediary)
                        $(selector).val(null).trigger('change');
                    }
                });
                
                // 3) Очистить date/text-поля, если они не сбросились нормально
                $('#start_date, #ship_date, #note, #tender_number').val('');
                
                // Генерим кастомное событие, передаём текст сообщения
                const evt = new CustomEvent('OrderListChanged', {
                    detail: {message: 'Заказ успешно добавлен!'}
                });
                // Рассылаем его по body — ваш DataTables-скрипт вешает слушатель на document.body
                document.body.dispatchEvent(evt);
            } else {
                // Ошибки валидации: показываем возле полей
                const data = await resp.json();
                // Сброс предыдущих ошибок
                form.querySelectorAll('.is-invalid').forEach(el => {
                    el.classList.remove('is-invalid');
                    const fb = el.nextElementSibling;
                    if (fb && fb.classList.contains('invalid-feedback')) fb.remove();
                });
                // Выводим новые
                for (const [field, errs] of Object.entries(data.errors || {})) {
                    const input = form.querySelector(`[name="${field}"]`);
                    if (!input) continue;
                    input.classList.add('is-invalid');
                    const div = document.createElement('div');
                    div.classList.add('invalid-feedback');
                    div.textContent = errs.join('; ');
                    input.after(div);
                }
            }
        } catch (err) {
            console.error('Ошибка запроса:', err);
            alert('Не удалось отправить форму, проверьте соединение.');
        }
    });
});