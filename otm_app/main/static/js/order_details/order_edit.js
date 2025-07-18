$(document).ready(function () {
    const isSuperUser = window.isSuperUser === true || window.isSuperUser === 'true';
    
    const csrfToken = $('input[name="csrfmiddlewaretoken"]').val();
    let currentOrderData = null;
    const orderNumber = $('#editModalLabel_update').data('order_number');
    const url = $('#editOrderForm_update').data('url');
    var checkbox = $('#check_objects_order');
    
    // Инициализация модального окна
    function initEditModal() {
        console.log('вызов initEditModal');
        $('#edit_customer').prop("disabled", true);
        $('#edit_affiliates').prop("disabled", true);
        $('#edit_divisions').prop("disabled", true);
        $('#edit_objects_order').prop("disabled", true);
        
        // создание выпадающего списка select2 для поля "Страна" и функционал по добавлению новой страны
        // через кнопку с всплывающим модальным окном
        $('#edit_country').select2({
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
            dropdownParent: $('#edit_country').parent(),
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
                    var enteredCountry = $('#edit_country').val();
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
            if (isDataLoading) return; // Пропустить при загрузке данных
            var countryId = $(this).val();
            console.log('Выбрана страна:', countryId)
            if (countryId) {
                $('#edit_customer').prop("disabled", false);
                // Load cities for the selected country
                $.ajax({
                    url: 'get_customers',  // Replace with your URL to retrieve cities based on countryId
                    dataType: 'json',
                    type: 'GET',
                    data: {
                        countryId: countryId
                    },
                    success: function (data) {
                        $('#edit_customer').html('<option value="">Выберите заказчика... </option>');
                        $.each(data, function (index, item) {
                            $('#edit_customer').append('<option value="' + item.id + '">' + item.customer + '</option>');
                        });
                    },
                    error: function () {
                        // Handle any error that may occur
                    }
                });
            } else {
                $('#edit_customer').prop("disabled", true).val(null).trigger('change')
                console.log('страна не выбрана');
            }
        });
        
        
        // создание выпадающего списка select2 для поля "Заказчик" и функционал по добавлению нового заказчика
        // через кнопку с всплывающим модальным окном
        $('#edit_customer').select2({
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
            dropdownParent: $('#edit_customer').parent(),
            placeholder: 'Выберите заказчика... ',
            minimumInputLength: 1,
            allowClear: true
        }).on('change', function () {
            if (isDataLoading) return; // Пропустить при загрузке данных
            var customerIds = $(this).val();
            console.log('Выбран заказчик:', customerIds)
            if (customerIds) {
                $('#edit_affiliates').prop("disabled", false);
                $.ajax({
                    url: 'get_affiliates',
                    dataType: 'json',
                    type: 'GET',
                    data: {
                        customerIds: customerIds
                    },
                    success: function (data) {
                        $('#edit_affiliates').html('');
                        $.each(data, function (index, item) {
                            $('#edit_affiliates').append('<option value="' + item.id + '">' + item.affiliate + '</option>');
                        });
                    },
                    error: function () {
                        // Handle any error that may occur
                    }
                });
            } else {
                $('#edit_affiliates').prop("disabled", true).val(null).trigger('change');
                console.log('заказчик не выбран')
            }
        });
        
        
        // создание выпадающего списка select2 для поля "Филиал" и функционал по добавлению нового филиала
        // через кнопку с всплывающим модальным окном
        $('#edit_affiliates').select2({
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
            dropdownParent: $('#edit_affiliates').parent(),
            placeholder: 'Выберите филиал... ',
            minimumInputLength: 1,
            allowClear: true
        }).on('change', function () {
            if (isDataLoading) return; // Пропустить при загрузке данных
            var affiliateIds = $(this).val().filter(id => id !== '');
            console.log('выбран филиал:', affiliateIds)
            if (affiliateIds.length > 0) {
                console.log('длина массива филиалов больше 1')
                $('#edit_divisions').prop("disabled", false);
                // Assuming you have an endpoint or function to retrieve districts based on cityIds
                $.ajax({
                    url: 'get_divisions',
                    dataType: 'json',
                    type: 'GET',
                    data: {
                        affiliateIds: affiliateIds
                    },
                    success: function (data) {
                        $('#edit_divisions').html('');
                        $.each(data, function (index, item) {
                            $('#edit_divisions').append('<option value="' + item.id + '">' + item.division + '</option>');
                        });
                        
                        // Populate the modalAffiliateSelect field with selected affiliates
                        var selectedAffiliateIds = $('#edit_affiliates').val();
                        $('#modalAffiliateSelect').html('');
                        $.each(selectedAffiliateIds, function (index, affiliateId) {
                            var affiliateName = $('#edit_affiliates option[value="' + affiliateId + '"]').text();
                            $('#modalAffiliateSelect').append('<option value="' + affiliateId + '">' + affiliateName + '</option>');
                        });
                    },
                    error: function () {
                        // Handle any error that may occur
                    }
                });
            } else {
                $('#edit_divisions').prop("disabled", true).val(null).trigger('change');
                console.log('филиал не выбран')
            }
        });
        
        // создание выпадающего списка select2 для поля "Отдел" и функционал по добавлению нового филиала
        // через кнопку с всплывающим модальным окном
        $('#edit_divisions').select2({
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
            dropdownParent: $('#edit_divisions').parent(),
            placeholder: 'Выберите отдел филиала... ',
            allowClear: true,
            minimumInputLength: 1
        }).on('change', function () {
            if (isDataLoading) return; // Пропустить при загрузке данных
            var divisionIds = $(this).val().filter(id => id !== '');
            console.log('выбран отдел:', divisionIds)
            if (divisionIds.length > 0) {
                console.log('длина массива отделов больше 1')
                $('#edit_objects_order').prop("disabled", false);
                $.ajax({
                    url: 'get_objects',
                    dataType: 'json',
                    type: 'GET',
                    data: {
                        divisionIds: divisionIds
                    },
                    success: function (data) {
                        console.log('объекты загружены')
                        $('#edit_objects_order').html('');
                        $.each(data, function (index, item) {
                            console.log('объект:', item.object);
                            $('#edit_objects_order').append('<option value="' + item.id + '">' + item.object + '</option>');
                        });
                        
                        // Populate the modalDivisionSelect field with selected divisions
                        var selectedDivisionIds = $('#edit_divisions').val();
                        $('#modalDivisionSelect').html('');
                        $.each(selectedDivisionIds, function (index, divisionId) {
                            var divisionName = $('#edit_divisions option[value="' + divisionId + '"]').text();
                            $('#modalDivisionSelect').append('<option value="' + divisionId + '">' + divisionName + '</option>');
                        });
                    },
                    error: function () {
                        console.log('ошибка загрузки объектов')
                    }
                });
            } else {
                if (checkbox.is(':checked')) {
                    console.log('отдел не выбран и чекбокс отмечен');
                    $('#edit_objects_order').prop("disabled", false)
                } else {
                    console.log('отдел не выбран и чекбокс не отмечен');
                    var objectsOrderEdit = $('#edit_objects_order').val().filter(id => id !== '');
                    if (objectsOrderEdit.length > 0) {
                        checkbox.prop('checked', true).trigger('change')
                        $('#edit_objects_order').prop("disabled", false)
                        
                    } else {
                        console.log('отдел не выбран и чекбокс не отмечен и объект не выбран');
                        $('#edit_objects_order').prop("disabled", true).val(null).trigger('change');
                    }
                }
            }
        });
        
        // функционал модального окна добавления нового объекта без привязки к отделу
        $('#edit_objects_order').select2({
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
                                  class="btn btn-primary btn-sm mt-2 create-new-order-object">
                            Добавить «${term}»
                          </button>
                        </div>
                      `);
                }
            },
            dropdownParent: $('#edit_objects_order').parent(),
            placeholder: 'Выберите Объект... ',
            allowClear: true,
            minimumInputLength: 1,
        });
        
        
        checkbox.on('change', function () {
            var objectsOrder = $('#edit_objects_order');
            var divisions = $('#edit_divisions');
            
            if (checkbox.prop('checked')) {
                
                objectsOrder.prop("disabled", false).trigger('change');
                objectsOrder.select2({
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
                                          class="btn btn-primary btn-sm mt-2 create-new-order-object-d">
                                    Добавить «${term}»
                                  </button>
                                </div>
                              `);
                        }
                    },
                    dropdownParent: objectsOrder.parent(),
                    placeholder: 'Выберите Объект... ',
                    allowClear: true,
                    minimumInputLength: 1,
                    ajax: {
                        url: 'get_all_objects',
                        dataType: 'json',
                        type: "GET",
                        delay: 250,
                        processResults: function (data) {
                            return {
                                results: data.map(function (item) {
                                    return {id: item.id, text: item.object};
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
            } else {
                if (divisions.val().filter(id => id !== '').length > 0) {
                    objectsOrder.select2('destroy');
                    objectsOrder.empty();
                    objectsOrder.select2({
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
                                              class="btn btn-primary btn-sm mt-2 create-new-order-object">
                                        Добавить «${term}»
                                      </button>
                                    </div>
                                  `);
                            }
                        },
                        dropdownParent: objectsOrder.parent(),
                        placeholder: 'Выберите Объект... ',
                        allowClear: true,
                        minimumInputLength: 1,
                        ajax: {
                            url: 'get_objects',
                            dataType: 'json',
                            type: 'GET',
                            data: {
                                divisionIds: divisions.val()
                            },
                            processResults: function (data) {
                                return {
                                    results: data.map(function (item) {
                                        return {id: item.id, text: item.object};
                                    })
                                };
                            }
                        }
                    });
                } else {
                    objectsOrder.prop("disabled", true).val(null).trigger('change');
                }
            }
        });
        
        
        $('#edit_equipments').select2({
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
            dropdownParent: $('#edit_equipments').parent(),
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
        
        $('#edit_equipments_zip').select2({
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
            dropdownParent: $('#edit_equipments_zip').parent(),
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
        
        $('#edit_pqs').select2({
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
            dropdownParent: $('#edit_pqs').parent(),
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
        
        $('#edit_works').select2({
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
            dropdownParent: $('#edit_works').parent(),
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
        
        $('#edit_intermediary').select2({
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
            dropdownParent: $('#edit_intermediary').parent(),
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
        
        $('#edit_designer').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $('#edit_designer').parent(),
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
        
        $('#edit_manager').select2({
            theme: 'bootstrap-5',
            language: 'ru',
            width: "100%",
            dropdownParent: $('#edit_manager').parent(),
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
        
        $('#edit_related_orders').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $('#edit_related_orders').parent(),
            placeholder: 'Выберите связанные заказы... ',
            allowClear: true,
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
        
        // кнопка добавления новой страны и функционал модального окна добавления новой страны
        $(document).on('click', '.create-new-country', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_country').select2('close');
            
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
                url: '/orders/check_country',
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
                            url: '/orders/add_country',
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
                                $('#edit_country').append(newOption).val(newCountryId);
                                console.log('New country added:', response);
                                $('#edit_country').trigger('change');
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
        
        // кнопка добавления нового заказчика
        $(document).on('click', '.create-new-customer', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_customer').select2('close');
            
            // 2.3 Открываем ваше модальное окно добавления новой страны
            $('#addCustomerModal').modal('show');
            
            // 2.4 Проставляем в него введённый термин
            $('#newCustomerInput').val(term).trigger('input');
        });
        
        // функционал модального окна добавления нового заказчика
        $('#saveCustomerBtn').on('click', function () {
            var selectedCountryId = $('#edit_country').val();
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
                    url: '/orders/check_customer',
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
                                url: '/orders/add_customer',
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
                                    $('#edit_customer').append(newOption).val(newCustomerId);
                                    $('#edit_customer').trigger('change');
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
        
        // кнопка добавления нового филиала
        $(document).on('click', '.create-new-affiliate', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_affiliates').select2('close');
            
            // 2.3 Открываем ваше модальное окно добавления новой страны
            $('#addAffiliateModal').modal('show');
            
            // 2.4 Проставляем в него введённый термин
            $('#newAffiliateInput').val(term).trigger('input');
        });
        
        // функционал модального окна добавления нового филиала
        $('#saveAffiliateBtn').on('click', function () {
            var selectedCustomerId = $('#edit_customer').val();
            console.log(selectedCustomerId)
            var enteredAffiliate = $('#newAffiliateInput').val();
            console.log(enteredAffiliate)
            $('#newAffiliateInput').on('input', function () {
                // Clear the error message and remove the red border color when the input field is modified
                $('#newAffiliateInput').removeClass('is-invalid');
                $('#affiliateErrorMessage').remove();
            });
            
            if (selectedCustomerId && enteredAffiliate) {
                // Make an AJAX request to check if the affiliate already exists in the database
                $.ajax({
                    url: '/orders/check_affiliate',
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
                                url: '/orders/add_affiliate',
                                type: 'POST',
                                data: {
                                    customerId: selectedCustomerId,
                                    affiliateName: enteredAffiliate,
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
                                    $('#edit_affiliates').append(newOption);
                                    
                                    // Получение текущих выбранных значений
                                    var currentSelection = $('#edit_affiliates').val() || [];
                                    // Добавление нового филиала к выбранным
                                    currentSelection.push(newAffiliateId);
                                    // Установление обновленного списка выбранных филиалов
                                    $('#edit_affiliates').val(currentSelection).trigger('change');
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
        
        // кнопка добавления нового отдела
        $(document).on('click', '.create-new-division', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_divisions').select2('close');
            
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
                    url: '/orders/check_division',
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
                                url: '/orders/add_division',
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
                                    $('#edit_divisions').append(newOption);
                                    // Получение текущих выбранных значений
                                    var currentSelection = $('#edit_divisions').val() || [];
                                    // Добавление нового отдела к выбранным
                                    currentSelection.push(newDivisionId);
                                    // Установление обновленного списка выбранных филиалов
                                    $('#edit_divisions').val(currentSelection).trigger('change');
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
        
        // кнопка добавления нового объекта
        $(document).on('click', '.create-new-order-object', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_objects_order').select2('close');
            
            // 2.3 Открываем ваше модальное окно добавления новой страны
            $('#addOrderObjectModal').modal('show');
            
            // 2.4 Проставляем в него введённый термин
            $('#newOrderObjectInput').val(term).trigger('input');
        });
        
        $(document).on('click', '.create-new-order-object-d', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_objects_order').select2('close');
            
            // 2.3 Открываем ваше модальное окно добавления новой страны
            $('#addOrderObjectModal_d').modal('show');
            
            // 2.4 Проставляем в него введённый термин
            $('#newOrderObjectInput_d').val(term).trigger('input');
        });
        
        // функционал модального окна добавления нового объекта с привязкой к отделу
        $('#saveOrderObjectBtn').on('click', function () {
            var selectedDivisionId = $('#modalDivisionSelect').val();
            console.log(selectedDivisionId)
            var enteredOrderObject = $('#newOrderObjectInput').val();
            console.log(enteredOrderObject)
            $('#newOrderObjectInput').on('input', function () {
                // Clear the error message and remove the red border color when the input field is modified
                $('#newOrderObjectInput').removeClass('is-invalid');
                $('#OrderObjectErrorMessage').remove();
            });
            if (checkbox.is(':checked') && enteredOrderObject) {
                $.ajax({
                    url: '/orders/check_order_object',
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
                            $.ajax({
                                url: '/orders/add_order_object',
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
                                    $('#edit_objects_order').append(newOption);
                                    // Получение текущих выбранных значений
                                    var currentSelection = $('#edit_objects_order').val() || [];
                                    // Добавление нового объекта к выбранным
                                    currentSelection.push(newOrderObjectId);
                                    // Установление обновленного списка выбранных филиалов
                                    $('#edit_objects_order').val(currentSelection).trigger('change');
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
            } else if (enteredOrderObject) {
                $.ajax({
                    url: '/orders/check_order_object',
                    type: 'POST',
                    data: {
                        divisionId: selectedDivisionId,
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
                                url: '/orders/add_order_object',
                                type: 'POST',
                                data: {
                                    divisionId: selectedDivisionId,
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
                                    $('#edit_objects_order').append(newOption);
                                    // Получение текущих выбранных значений
                                    var currentSelection = $('#edit_objects_order').val() || [];
                                    // Добавление нового объекта к выбранным
                                    currentSelection.push(newOrderObjectId);
                                    // Установление обновленного списка выбранных филиалов
                                    $('#edit_objects_order').val(currentSelection).trigger('change');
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
                $('#newOrderObjectInput').after('<p class="text-danger" id="OrderObjectErrorMessage">Название объекта не введено</p>');
            }
        })
        
        // функционал модального окна добавления нового объекта без привязки к отделу
        $('#saveOrderObjectBtn_d').on('click', function () {
            var enteredOrderObject = $('#newOrderObjectInput_d').val();
            $('#newOrderObjectInput_d').on('input', function () {
                // Clear the error message and remove the red border color when the input field is modified
                $('#newOrderObjectInput_d').removeClass('is-invalid');
                $('#OrderObjectErrorMessage_d').remove();
            });
            if (enteredOrderObject) {
                $.ajax({
                    url: '/orders/check_order_object',
                    type: 'POST',
                    data: {
                        OrderObject: enteredOrderObject,
                        csrfmiddlewaretoken: csrfToken
                    },
                    success: function (response) {
                        if (response.exists) {
                            // Add red border color to the input field
                            $('#newOrderObjectInput_d').addClass('is-invalid');
                            // Display the message in red and smaller font size
                            $('#newOrderObjectInput_d').after('<p class="text-danger" id="OrderObjectErrorMessage_d">Данный объект существует в базе данных</p>');
                            console.log('OrderObject already exists in the database');
                        } else {
                            // Make an AJAX request to save the new customer to the database
                            $.ajax({
                                url: '/orders/add_order_object',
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
                                    $('#edit_objects_order').append(newOption);
                                    // Получение текущих выбранных значений
                                    var currentSelection = $('#edit_objects_order').val() || [];
                                    // Добавление нового объекта к выбранным
                                    currentSelection.push(newOrderObjectId);
                                    // Установление обновленного списка выбранных объектов
                                    $('#edit_objects_order').val(currentSelection).trigger('change');
                                    $('#addOrderObjectModal_d').modal('hide');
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
                $('#newOrderObjectInput_d').addClass('is-invalid');
                $('#newOrderObjectInput_d').after('<p class="text-danger" id="OrderObjectErrorMessage_d">Название объекта не введено</p>');
            }
        })
        
        // кнопка добавления нового оборудования и функционал модального окна добавления нового оборудования
        $(document).on('click', '.create-new-order-equipment', function () {
            // 2.1 Берём то, что пользователь вводит в поле поиска Select2
            const term = $('.select2-container--open .select2-search__field').val();
            
            // 2.2 Закрываем Select2 dropdown
            $('#edit_equipments').select2('close');
            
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
                url: '/orders/check_equipment',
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
                            url: '/orders/add_equipment',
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
                                $('#edit_equipments').append(newOption);
                                // Получение текущих выбранных значений
                                var currentSelection = $('#edit_equipments').val() || [];
                                // Добавление нового оборудования к выбранным
                                currentSelection.push(newEquipmentId);
                                // Установление обновленного списка выбранных филиалов
                                $('#edit_equipments').val(currentSelection).trigger('change');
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
            $('#edit_equipments').select2('close');
            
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
            $('#edit_pqs').select2('close');
            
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
                // Clear the error message and remove the red border color when the input field is modified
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
                url: '/orders/check_pq',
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
                            url: '/orders/add_pq',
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
                                $('#edit_pqs').append(newOption);
                                // Получение текущих выбранных значений
                                var currentSelection = $('#edit_pqs').val() || [];
                                // Добавление нового участника запроса к выбранным
                                currentSelection.push(newPqId);
                                // Установление обновленного списка выбранных филиалов
                                $('#edit_pqs').val(currentSelection).trigger('change');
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
            $('#edit_works').select2('close');
            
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
                url: '/orders/check_work',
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
                            url: '/orders/add_work',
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
                                $('#edit_works').append(newOption);
                                // Получение текущих выбранных значений
                                var currentSelection = $('#edit_works').val() || [];
                                // Добавление нового типа работ к выбранным
                                currentSelection.push(newWorkId);
                                // Установление обновленного списка выбранных филиалов
                                $('#edit_works').val(currentSelection).trigger('change');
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
            $('#edit_intermediaries').select2('close');
            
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
                url: '/orders/check_intermediary',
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
                            url: '/orders/add_intermediary',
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
                                $('#edit_intermediary').append(newOption).val(newIntermediaryId);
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
                url: '/orders/check_designer',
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
                            url: '/orders/add_designer',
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
                                $('#edit_designer').append(newOption).val(newDesignerId);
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
        
    }
    
    // Функция загрузки данных заказа
    function loadOrderData(orderNumber) {
        console.log('Вызов loadOrderData');
        $.ajax({
            url: url,
            type: 'GET',
            success: function (response) {
                console.log('Server response:', response);
                currentOrderData = response;
                populateFormData(response);
            }
        });
    }
    
    let isDataLoading = false;
    
    // Заполнение формы данными
    function populateFormData(data) {
        console.log('Вызов populateFormData');
        isDataLoading = true; // Блокируем обработчики
        
        // Простые поля
        $('#edit_order_number').val(data.order_number);
        $('#edit_order_status').val(data.order_status);
        $('#edit_start_date').val(data.start_date);
        $('#edit_ship_date').val(data.ship_date);
        $('#edit_tender_number').val(data.tender_number);
        $('#edit_note').val(data.note);
        
        // Страна → запускаем загрузку заказчиков
        // Добавляем опцию и выбираем страну
        setSelect2Value('#edit_country', {
            id: data.country,
            text: data.country_text
        });
        
        // AJAX для загрузки всех клиентов выбранной страны
        $.ajax({
            url: 'get_customers',
            type: 'GET',
            dataType: 'json',
            data: {countryId: data.country},
            success: function (customers) {
                // 3) Заполняем селект «Заказчик» всеми опциями
                var $cust = $('#edit_customer');
                $cust.empty().append('<option value="">Выберите заказчика...</option>');
                customers.forEach(function (c) {
                    $cust.append('<option value="' + c.id + '">' + c.customer + '</option>');
                });
                
                // 4) Ставим в нём выбранного
                setSelect2Value('#edit_customer', {
                    id: data.customer,
                    text: data.customer_text
                });
                
                // 5) Загружаем филиалы
                $.ajax({
                    url: 'get_affiliates',
                    type: 'GET',
                    dataType: 'json',
                    data: {customerIds: data.customer},
                    success: function (affiliates) {
                        var $aff = $('#edit_affiliates');
                        $aff.empty();
                        affiliates.forEach(function (a) {
                            $aff.append('<option value="' + a.id + '">' + a.affiliate + '</option>');
                        });
                        
                        // 6) Выбираем нужные филиалы (массив)
                        setMultiSelect2('#edit_affiliates', data.affiliates);
                        
                        // 7) Загружаем отделения
                        var affiliateIds = data.affiliates.map(i => i.id);
                        $.ajax({
                            url: 'get_divisions',
                            type: 'GET',
                            dataType: 'json',
                            data: {affiliateIds: affiliateIds},
                            success: function (divs) {
                                var $div = $('#edit_divisions');
                                $div.empty();
                                divs.forEach(function (d) {
                                    $div.append('<option value="' + d.id + '">' + d.division + '</option>');
                                });
                                
                                // 8) Выбираем нужные отделения
                                setMultiSelect2('#edit_divisions', data.divisions);
                                
                                // 9) Загружаем объекты (с учётом чекбокса без привязки)
                                var $obj = $('#edit_objects_order');
                                $obj.empty();
                                
                                if (checkbox.is(':checked')) {
                                    // без привязки: запросим всё
                                    $.ajax({
                                        url: 'get_all_objects',
                                        dataType: 'json',
                                        success: function (objs) {
                                            objs.forEach(o => {
                                                $obj.append('<option value="' + o.id + '">' + o.object + '</option>');
                                            });
                                            setMultiSelect2('#edit_objects_order', data.objects_order);
                                        }
                                    });
                                } else {
                                    // по отделениям
                                    $.ajax({
                                        url: 'get_objects',
                                        dataType: 'json',
                                        data: {divisionIds: affiliateIds}, // здесь можно передать те же IDs, что выше
                                        success: function (objs) {
                                            objs.forEach(o => {
                                                $obj.append('<option value="' + o.id + '">' + o.object + '</option>');
                                            });
                                            setMultiSelect2('#edit_objects_order', data.objects_order);
                                        }
                                    });
                                }
                            }
                        });
                    }
                });
            }
        });
        
        setSelect2Value('#edit_intermediary', {id: data.intermediary, text: data.intermediary_text});
        setMultiSelect2('#edit_related_orders', data.related_orders);
        setMultiSelect2('#edit_manager', data.managers);
        setMultiSelect2('#edit_equipments', data.equipments);
        setMultiSelect2('#edit_equipments_zip', data.equipments_zip);
        setMultiSelect2('#edit_works', data.works);
        setMultiSelect2('#edit_pqs', data.pqs);
        
        setTimeout(() => {
            isDataLoading = false; // Разблокируем после завершения
            const countryId = $('#edit_country').val();
            const customerId = $('#edit_customer').val();
            const affiliateIds = $('#edit_affiliates').val().filter(id => id !== '');
            const divisionIds = $('#edit_divisions').val().filter(id => id !== '');
            const objectIds = $('#edit_objects_order').val().filter(id => id !== '');
            if (countryId && !customerId) {
                $('#edit_country').trigger('change');
            }
            if (customerId && !(affiliateIds.length > 0)) {
                $('#edit_customer').trigger('change');
            }
            if (affiliateIds && !(divisionIds.length > 0)) {
                $('#edit_affiliates').trigger('change');
            }
            if (objectIds.length > 0) {
                $('#edit_objects_order').trigger('change');
            }
        }, 500);
        
        // Автоматическая активация полей на основе данных
        updateFieldsState(data);
    }
    
    // Функция активации/блокировки полей
    function updateFieldsState(data) {
        console.log('Вызов updateFieldsState');
        // Проверяем наличие данных для каждого уровня
        const hasCountry = Boolean(data.country); // Проверяем объект страны
        console.log('hasCountry:', hasCountry);
        const hasCustomer = Boolean(data.customer); // Проверяем объект заказчика
        console.log('hasCustomer:', hasCustomer);
        const hasAffiliates = checkValidIds(data.affiliates); // Проверяем массив филиалов
        console.log('hasAffiliates:', hasAffiliates);
        const hasDivisions = checkValidIds(data.divisions); // Проверяем массив отделов
        console.log('hasDivisions:', hasDivisions);
        const hasObjects = checkValidIds(data.objects_order); // Проверяем массив объектов
        
        // Активируем/блокируем поля
        $('#edit_country').prop('disabled', false); // Страна всегда активна
        $('#edit_customer').prop('disabled', !hasCountry);
        $('#edit_affiliates').prop('disabled', !hasCustomer);
        $('#edit_divisions').prop('disabled', !hasAffiliates);
        $('#edit_objects_order').prop('disabled', !hasDivisions);
        
        if (hasObjects) {
            $('#check_objects_order').prop('checked', true);
            $('#edit_objects_order').prop('disabled', false);
        }
        
        // Вспомогательная функция для проверки массива
        function checkValidIds(items) {
            if (!items) return false;
            const ids = Array.isArray(items)
                ? items.map(item => item?.id || item).filter(Boolean) // Извлекаем ID
                : [items?.id || items].filter(Boolean); // Обрабатываем одиночные значения
            return ids.length > 0;
        }
    }
    
    // Установка значения для обычного Select2
    function setSelect2Value(selector, item) {
        if (item && item.id != null) {
            // создаём новый option, если его ещё нет
            if ($(selector).find('option[value="' + item.id + '"]').length === 0) {
                var newOption = new Option(item.text, item.id, true, true);
                $(selector).append(newOption);
            }
            $(selector).val(item.id).trigger('change');
        }
    }
    
    // Установка значений для множественного Select2
    function setMultiSelect2(selector, items) {
        if (Array.isArray(items) && items.length) {
            // для каждого элемента создаём option
            items.forEach(function (item) {
                if ($(selector).find('option[value="' + item.id + '"]').length === 0) {
                    var newOption = new Option(item.text, item.id, true, true);
                    $(selector).append(newOption);
                }
            });
            // ставим все значения
            $(selector).val(items.map(i => i.id)).trigger('change');
        }
    }
    
    // Обработчик открытия модального окна
    $(document).on('click', '#edit-mainInfo-orderInfo', function () {
        const orderNumber = $(this).data('order_number');
        initEditModal();
        loadOrderData(orderNumber);
        $('#modalEditOrder_update').modal('show');
    });
    
})