document.addEventListener('DOMContentLoaded', function () {
    function initSelect2WithAjax(selector, url, placeholder) {
        return $(selector).select2({
            placeholder: placeholder,
            allowClear: true,
            theme: 'bootstrap-5',
            width: "100%",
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
            }
        });
    }

    // Инициализация фильтров
    const tcoSelect2 = initSelect2WithAjax(
        '#tcoFilter',
        '/api/tcos/',
        'Все ТКП'
    );
    
    const participantSelect2 = initSelect2WithAjax(
        '#participantFilter',
        '/api/participants/',
        'Все участники'
    );
    
    const orderSelect2 = initSelect2WithAjax(
        '#orderFilter',
        '/api/orders/',
        'Все заказы'
    );
    
    let tcoFilter = null;
    let participantFilter = null;
    let orderFilter = null;
    // Обработчики событий для Select2
    $('#tcoFilter').on('change', function() {
        tcoFilter = $(this).val();
        console.log('TCO selected:', tcoFilter, typeof tcoFilter);
        filterSpecifications();
    });
    $('#participantFilter').on('change', function() {
        participantFilter = $(this).val();
        console.log('PQ selected:', participantFilter, typeof participantFilter);
        filterSpecifications();
    });
    $('#orderFilter').on('change', function() {
        orderFilter = $(this).val();
        console.log('Order selected:', orderFilter, typeof orderFilter);
        filterSpecifications();
    });
    
    // Получение текущего номера заказа по URL-адресу
    const url = window.location.pathname;
    const orderNumber = url.split('/').filter(segment => segment !== '')[1];
    
    // Caches for data to avoid redundant fetches
    let cachedSpecifications = [];
    let cachedSchemes = [];
    let selectedSpecificationId = null;
    let selectedSchemeId = null;
    
    // Инициализация обработчиков для кнопок выбора варианта создания
    initializeSpecOptionButtons();
    
    // Извлекаем исходные данные при открытии модального режима
    document.addEventListener('show.bs.modal', function (event) {
        if (event.target.id === 'addNewSpecificationToTCOModal') {
            loadInitialData();
        }
    });
    
    function initializeSpecOptionButtons() {
        document.getElementById('schemeSearch').addEventListener('input', filterSchemes);
        
        document.querySelectorAll('.spec-option').forEach(button => {
            button.addEventListener('click', function () {
                // Сброс активного класса у всех кнопок и назначение его на текущую
                document.querySelectorAll('.spec-option').forEach(btn => btn.classList.remove('active'));
                this.classList.add('active');
                
                // Сброс выбранных значений и скрытие панели ввода имени
                selectedSpecificationId = null;
                selectedSchemeId = null;
                document.getElementById('specNameContainer').style.display = 'none';
                document.getElementById('createSpecification').disabled = true;
                
                // Скрыть все панели вариантов
                document.querySelectorAll('.spec-panel').forEach(panel => panel.style.display = 'none');
                
                // Показать панель в зависимости от выбранного варианта
                let option = this.getAttribute('data-option');
                if (option === 'existing') {
                    document.getElementById('existing-spec-panel').style.display = 'block';
                    loadSpecifications();
                } else if (option === 'scheme') {
                    document.getElementById('scheme-spec-panel').style.display = 'block';
                    loadTypicalSchemes();
                } else if (option === 'new') {
                    document.getElementById('new-spec-panel').style.display = 'block';
                    document.getElementById('specNameContainer').style.display = 'block';
                    document.getElementById('createSpecification').disabled = false;
                }
            });
        });
    }
    
    function loadInitialData() {
        // По умолчанию открываем вариант "Выбрать существующую"
        document.querySelector('.spec-option[data-option="existing"]').click();
        
        // Если номер заказа есть, устанавливаем его в фильтре
        if (orderNumber) {
            fetch('/api/orders/')
                .then(response => response.json())
                .then(data => {
                    populateOrderFilter(data);
                });
        }
    }
    
    function loadSpecifications() {
        fetch('/api/specifications/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
            .then(response => response.json())
            .then(data => {
                cachedSpecifications = data;
                populateSpecificationsTable(data);
            })
            .catch(error => console.error('Error loading specifications:', error));
    }
    
    function loadTypicalSchemes() {
        fetch('/api/typical-schemes/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
            .then(response => response.json())
            .then(data => {
                cachedSchemes = data;
                populateSchemesTable(data);
            })
            .catch(error => console.error('Error loading typical schemes:', error));
    }
    
    function loadSchemeDevices(schemeId) {
        fetch(`/api/typical-schemes/${schemeId}/devices/`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
            .then(response => response.json())
            .then(data => {
                // Заполняем предпросмотр схемы (если требуется)
                populateSchemePreview(schemeId, data);
                // Переносим устройства в таблицу расчёта
                populateCalculationTable(data);
            })
            .catch(error => console.error('Error loading scheme devices:', error));
    }
    
    function populateOrderFilter(orders) {
        const select = document.getElementById('orderFilter');
        select.innerHTML = '<option value=""></option>';
        // Получаем массив заказов из структуры ответа
        const ordersData = orders.results ? orders.results : orders;
        ordersData.forEach(order => {
            const option = document.createElement('option');
            option.value = order.id;
            option.textContent = `Заказ №${order.order_number}`;
            select.appendChild(option);
        });
        
        // Предварительный выбор заказа, если нужно
        const preselect = select.getAttribute('data-preselect');
        if (preselect) {
            select.value = preselect;
            select.dispatchEvent(new Event('change'));
            select.removeAttribute('data-preselect');
        }
        
        $(select).trigger('change.select2');
    }
    
    function populateSpecificationsTable(specifications) {
        const tbody = document.querySelector('#existingSpecificationsTable tbody');
        tbody.innerHTML = '';
        
        if (specifications.length === 0) {
            const row = document.createElement('tr');
            row.innerHTML = '<td colspan="6" class="text-center">Нет доступных спецификаций</td>';
            tbody.appendChild(row);
            return;
        }
        
        specifications.forEach(spec => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${spec.id}</td>
                <td>${spec.name}</td>
                <td>${spec.tco ? spec.tco.name || `ТКП №${spec.tco.id}` : '-'}</td>
                <td>${spec.participant ? spec.participant.name : '-'}</td>
                <td>${spec.order ? `Заказ №${spec.order.order_number}` : '-'}</td>
                <td>
                    <button class="btn btn-sm btn-outline-secondary select-specification"
                            data-spec-id="${spec.id}">
                        Выбрать
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        // Добавить прослушиватели щелчков для кнопок выбора
        document.querySelectorAll('.select-specification').forEach(button => {
            button.addEventListener('click', async function () {
                // Проверяем наличие данных в таблице
                if (!(await confirmOverride())) return;
                
                // Сброс активного класса у всех кнопок и назначение его на текущую
                document.querySelectorAll('.select-specification').forEach(btn => btn.classList.remove('active'));
                this.classList.add('active');
                
                selectedSpecificationId = this.getAttribute('data-spec-id');
                
                // Выделите выбранную строку
                document.querySelectorAll('#existingSpecificationsTable tbody tr').forEach(row => {
                    row.classList.remove('table-primary');
                });
                this.closest('tr').classList.add('table-primary');
                
                // Отобразить ввод имени спецификации и включить кнопку создания
                document.getElementById('specNameContainer').style.display = 'block';
                document.getElementById('createSpecification').disabled = false;
                
                // Предварительно введите предложенное название, основанное на выбранной спецификации
                const selectedSpec = cachedSpecifications.find(spec => spec.id == selectedSpecificationId);
                document.getElementById('newSpecificationName').value = `Копия ${selectedSpec.name}`;
                
                const specId = this.getAttribute('data-spec-id');
                
                fetch(`/api/specifications/${specId}/devices/`, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    }
                })
                    .then(response => response.json())
                    .then(devices => {
                        // Здесь devices — массив объектов устройств, полученных из API
                        populateCalculationTable(devices);
                    })
                    .catch(error => console.error('Error loading devices for specification:', error));
            });
        });
    }
    
    function populateSchemesTable(schemes) {
        const tbody = document.querySelector('#typicalSchemesTable tbody');
        tbody.innerHTML = '';
        
        if (schemes.length === 0) {
            const row = document.createElement('tr');
            row.innerHTML = '<td colspan="5" class="text-center">Нет доступных типовых схем</td>';
            tbody.appendChild(row);
            return;
        }
        
        schemes.forEach(scheme => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${scheme.id}</td>
                <td>${scheme.name}</td>
                <td>${scheme.device_count || 0}</td>
                <td>
                    <button class="btn btn-sm btn-outline-secondary select-scheme"
                            data-scheme-id="${scheme.id}">
                        Выбрать
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
        
        // Добавить прослушиватели щелчков для кнопок выбора
        document.querySelectorAll('.select-scheme').forEach(button => {
            button.addEventListener('click', async function () {
                // Проверяем наличие данных в таблице
                if (!(await confirmOverride())) return;
                
                // Сброс активного класса у всех кнопок и назначение его на текущую
                document.querySelectorAll('.select-scheme').forEach(btn => btn.classList.remove('active'));
                this.classList.add('active');
                
                selectedSchemeId = this.getAttribute('data-scheme-id');
                
                // Выделите выбранную строку
                document.querySelectorAll('#typicalSchemesTable tbody tr').forEach(row => {
                    row.classList.remove('table-primary');
                });
                this.closest('tr').classList.add('table-primary');
                
                // Загрузка и отображение устройств схемы
                loadSchemeDevices(selectedSchemeId);
                
                // Отобразить ввод имени спецификации и включить кнопку создания
                document.getElementById('specNameContainer').style.display = 'block';
                document.getElementById('createSpecification').disabled = false;
                
                // Предварительно заполните предложенное название на основе выбранной схемы
                const selectedScheme = cachedSchemes.find(scheme => scheme.id == selectedSchemeId);
                document.getElementById('newSpecificationName').value = `Спецификация на основе ${selectedScheme.name}`;
            });
        });
    }
    
    // Добавляем новую функцию-помощник для подтверждения
    function confirmOverride() {
        const tbody = document.getElementById('calculationBody');
        if (tbody.children.length > 0) {
            return new Promise((resolve) => {
                Swal.fire({
                    title: 'Внимание!',
                    text: 'Вы действительно хотите выбрать? Действие перезапишет данные в таблице.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#3085d6',
                    cancelButtonColor: '#d33',
                    confirmButtonText: 'Да, продолжить',
                    cancelButtonText: 'Отмена'
                }).then((result) => {
                    resolve(result.isConfirmed);
                });
            });
        }
        return Promise.resolve(true);
    }
    
    function populateSchemePreview(schemeId, devices) {
        const previewContainer = document.getElementById('selectedSchemePreview');
        const devicesList = document.getElementById('previewSchemeDevices');
        const schemeTitle = document.getElementById('previewSchemeTitle');
        
        previewContainer.style.display = 'block';
        const scheme = cachedSchemes.find(s => s.id == schemeId);
        schemeTitle.textContent = scheme ? scheme.name : `Схема #${schemeId}`;
        
        devicesList.innerHTML = '';
        
        if (devices.length === 0) {
            devicesList.innerHTML = '<tr><td colspan="2" class="text-center">Нет устройств в этой схеме</td></tr>';
            return;
        }
        
        // Группируем устройства по типу
        const grouped = devices.reduce((acc, dev) => {
            acc[dev.type] = acc[dev.type] || [];
            acc[dev.type].push(dev);
            return acc;
        }, {});
        
        // Сначала выводим терминалы
        if (grouped.terminal) {
            grouped.terminal.forEach(device => {
                const row = document.createElement('tr');
                row.innerHTML = `
                        <td>${device.name}</td>
                        <td>${device.count}</td>
                    `;
                devicesList.appendChild(row);
            });
        }
        
        // Затем выводим шкафы
        if (grouped.cabinet) {
            grouped.cabinet.forEach(device => {
                const row = document.createElement('tr');
                row.innerHTML = `
                        <td>${device.name}</td>
                        <td>${device.count}</td>
                    `;
                devicesList.appendChild(row);
            });
        }
    }
    
    // Функции фильтра
    function filterSpecifications() {
        const tcoId = tcoFilter;
        console.log('tcoId',tcoId, typeof tcoId);
        const participantId = participantFilter;
        const orderNumber = orderFilter;
        
        let filteredSpecs = cachedSpecifications;
        
        if (tcoId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.tco && spec.tco.id == tcoId);
            console.log('if tcoId - filteredSpecs', filteredSpecs);
        }
        
        if (participantId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.participant && spec.participant.id == participantId);
        }
        
        if (orderNumber) {
            filteredSpecs = filteredSpecs.filter(spec => spec.order && spec.order.id == orderNumber);
        }
        
        console.log('filteredSpecs', filteredSpecs);
        
        populateSpecificationsTable(filteredSpecs);
    }
    
    function filterSchemes() {
        const searchQuery = document.getElementById('schemeSearch').value.toLowerCase();
        let filteredSchemes = cachedSchemes;
        
        if (searchQuery) {
            filteredSchemes = filteredSchemes.filter(scheme =>
                scheme.name.toLowerCase().includes(searchQuery)
            );
        }
        
        populateSchemesTable(filteredSchemes);
    }
    
    // Создать спецификацию
    function createSpecification() {
        const specificationName = document.getElementById('newSpecificationName').value.trim();
        
        if (!specificationName) {
            alert('Пожалуйста, введите название для новой спецификации');
            return;
        }
        
        const activeOption = document.querySelector('.spec-option.active').getAttribute('data-option');
        let requestData = {
            name: specificationName,
            order_number: orderNumber
        };
        
        if (activeOption === 'existing') {
            requestData.source_specification_id = selectedSpecificationId;
            requestData.creation_type = 'from_existing';
        } else if (activeOption === 'scheme') {
            requestData.source_scheme_id = selectedSchemeId;
            requestData.creation_type = 'from_scheme';
        } else {
            alert('Пожалуйста, выберите спецификацию или схему');
            return;
        }
        
        // Отправить запрос на создание спецификации
        fetch('/api/create-specification/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify(requestData)
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                return response.json();
            })
            .then(data => {
                // Закрыть модальное окно добавления спецификации
                const modal = bootstrap.Modal.getInstance(document.getElementById('addNewSpecificationToTCOModal'));
                modal.hide();
                
                // Показать сообщение об успешном создании спецификации
                alert('Спецификация успешно создана!');
                
                // После успешного создания спецификации перезагрузите страницу
                window.location.reload();
            })
            .catch(error => {
                console.error('Error creating specification:', error);
                alert('Произошла ошибка при создании спецификации');
            });
    }
    
    // Функция для заполнения таблицы расчёта на правой панели
    function populateCalculationTable(devices) {
        const tbody = document.getElementById('calculationBody');
        tbody.innerHTML = ''; // Очищаем предыдущие данные
        
        // Удаляем placeholder, если он существует
        const placeholder = document.getElementById('calculationPlaceholder');
        if (placeholder) {
            placeholder.remove();
        }
        
        devices.forEach(device => {
            const row = document.createElement('tr');
            // Сохраняем в data-атрибутах необходимые значения
            row.setAttribute('data-creation-type', device.creation_type); // "from_specification", "from_scheme" или "from_manual"
            row.setAttribute('data-device-type', device.type);  // "terminal" или "cabinet"
            row.setAttribute('data-source-id', device.id);        // исходный id устройства из API
            
            row.innerHTML = `
                <td>${device.name}</td>
                <td>
                    <input type="number" class="form-control price-input" value="0" step="0.01">
                </td>
                <td>
                    <input type="number" class="form-control discount-input" value="0" step="0.01" min="0" max="100">
                </td>
                <td>
                    <input type="number" class="form-control device-quantity-input" value="${device.count || 0}" min="1">
                </td>
                <td class="row-sum">0.00</td>
                <td>
                    <button type="button" class="btn btn-sm btn-outline-danger remove-row">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
            
            // Добавляем обработчики для пересчёта суммы при изменении цены, скидки или количества
            const priceInput = row.querySelector('.price-input');
            priceInput.addEventListener('input', () => recalcRow(row));
            priceInput.addEventListener('change', () => recalcRow(row));
            
            const discountInput = row.querySelector('.discount-input');
            discountInput.addEventListener('input', () => recalcRow(row));
            discountInput.addEventListener('change', () => recalcRow(row));
            
            const quantityInput = row.querySelector('.device-quantity-input');
            quantityInput.addEventListener('input', () => recalcRow(row));
            quantityInput.addEventListener('change', () => recalcRow(row));
            
            // Обработчик для кнопки удаления строки
            row.querySelector('.remove-row').addEventListener('click', function () {
                row.remove();
                updatePositionsCount();
                // Если после удаления строк таблица пуста, показываем placeholder
                if (!tbody.hasChildNodes()) {
                    const scrollableContent = document.querySelector('.scrollable-content');
                    scrollableContent.appendChild(createCalculationPlaceholder());
                }
            });
        });
        
        updatePositionsCount();
    }
    
    // Функция создания элемента placeholder для таблицы расчёта
    function createCalculationPlaceholder() {
        const placeholder = document.createElement('div');
        placeholder.id = "calculationPlaceholder";
        placeholder.className = "d-flex align-items-center justify-content-center h-100 w-100 position-absolute top-0 start-0";
        placeholder.innerHTML = `
        <div class="text-center text-muted py-4">
            Выберите спецификацию или схему для начала работы
        </div>
    `;
        return placeholder;
    }
    
    // Функция пересчёта суммы для конкретной строки
    function recalcRow(row) {
        const price = parseFloat(row.querySelector('.price-input').value) || 0;
        const discount = parseFloat(row.querySelector('.discount-input').value) || 0;
        // Получаем количество из input, так как поле теперь редактируемое
        const quantity = parseFloat(row.querySelector('.device-quantity-input').value) || 0;
        // Считаем сумму по формуле: (price - price * (discount / 100)) * quantity
        const sum = (price - price * (discount / 100)) * quantity;
        row.querySelector('.row-sum').textContent = sum.toFixed(2);
    }
    
    // Функция обновления счетчика позиций (отображается в футере справа)
    function updatePositionsCount() {
        const tbody = document.getElementById('calculationBody');
        const count = tbody.childElementCount;
        // Предполагается, что в футере есть элемент, где указан счетчик, например:
        // <span class="small text-muted">Позиций: <b>0</b></span>
        // Обновляем содержимое <b>:
        const footerCount = document.querySelector('.modal-body-container .mt-auto b');
        if (footerCount) {
            footerCount.textContent = count;
        }
    }
    
    // Обработчик для кнопки "Очистить" в футере правой колонки
    document.querySelector('.btn-outline-danger').addEventListener('click', function () {
        const tbody = document.getElementById('calculationBody');
        tbody.innerHTML = '';
        updatePositionsCount();
        // Показываем placeholder, если таблица пуста
        const scrollableContent = document.querySelector('.scrollable-content');
        scrollableContent.appendChild(createCalculationPlaceholder());
    });
    
    // Полезная функция для получения токена CSRF из файлов cookie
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
    
    // При клике на addDeviceButton открываем модальное окно
    document.getElementById('addDeviceButton').addEventListener('click', function () {
        const addDeviceModal = new bootstrap.Modal(document.getElementById('addDeviceModal'));
        addDeviceModal.show();
        loadDeviceTypes();
    });
    
    // Загружаем типы устройств через API (модальное окно добавления устройства)
    function loadDeviceTypes() {
        fetch('/api/get_device_types/')
            .then(response => response.json())
            .then(data => {
                const select = document.getElementById('deviceTypeSelect');
                select.innerHTML = '<option value="">-- Выберите тип устройства --</option>';
                data.device_types.forEach(dt => {
                    const opt = document.createElement('option');
                    opt.value = dt.id;
                    opt.textContent = dt.device_type;
                    select.appendChild(opt);
                });
            });
    }
    
    // При выборе типа устройства отображаем соответствующую форму (модальное окно добавления устройства)
    document.getElementById('deviceTypeSelect').addEventListener('change', function () {
        const selectedText = this.options[this.selectedIndex].text.toLowerCase();
        if (selectedText.indexOf('терминал') !== -1) {
            document.getElementById('terminal-form').style.display = 'block';
            document.getElementById('cabinet-form').style.display = 'none';
        } else if (selectedText.indexOf('шкаф') !== -1) {
            document.getElementById('cabinet-form').style.display = 'block';
            document.getElementById('terminal-form').style.display = 'none';
        } else {
            document.getElementById('terminal-form').style.display = 'none';
            document.getElementById('cabinet-form').style.display = 'none';
        }
    });
    
    // Добавление нового блока терминала в составе шкафа (модальное окно добавления устройства)
    document.getElementById('addCabinetTerminal').addEventListener('click', function () {
        const container = document.getElementById('cabinetTerminalsContainer');
        const newEntry = document.createElement('div');
        newEntry.className = 'cabinet-terminal-entry mb-2';
        newEntry.innerHTML = `
          <div class="row">
             <div class="col-md-6">
               <label class="form-label">Функциональный код терминала</label>
               <select class="form-select cabinetTerminalRzaCode">
                 <!-- Опции загрузятся динамически -->
               </select>
             </div>
             <div class="col-md-6">
               <label class="form-label">Код модификации терминала</label>
               <select class="form-select cabinetTerminalModCode">
                 <!-- Опции загрузятся динамически -->
               </select>
             </div>
          </div>
        `;
        container.appendChild(newEntry);
        // При необходимости можно загрузить опции для новых select-ов
        
        $(newEntry).find('.cabinetTerminalModCode').prop("disabled", true);
        
        // Инициализируем Select2 для функционального кода терминала
        $(newEntry).find('.cabinetTerminalRzaCode').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $(newEntry),
            placeholder: 'Выберите терминал...',
            allowClear: true,
            ajax: {
                url: '/api/get_device_rza/',
                dataType: 'json',
                type: "GET",
                delay: 250,
                processResults: function (data) {
                    return {
                        results: $.map(data, function (item) {
                            return {id: item.id, text: item.rza_code};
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
        }).on('change', function () {
            var newEntryTerminalId = $(this).val();
            if (newEntryTerminalId) {
                $(newEntry).find('.cabinetTerminalModCode').prop("disabled", false).val(null).trigger('change');
                $.ajax({
                    url: '/api/get_mod_rza/',
                    dataType: 'json',
                    type: "GET",
                    delay: 250,
                    data: {
                        terminalId: newEntryTerminalId
                    },
                    success: function (data) {
                        $(newEntry).find('.cabinetTerminalModCode').html('<option value="">Выберите модификацию... </option>');
                        $.each(data, function (index, item) {
                            $(newEntry).find('.cabinetTerminalModCode').append('<option value="' + item.id + '">' + item.mod_code + '</option>');
                        });
                    },
                    error: function () {
                        // Handle any error that may occur
                    }
                });
            } else {
		        $(newEntry).find('.cabinetTerminalModCode').prop("disabled", true).val(null).trigger('change');
            }
        });
        
        // Инициализируем Select2 для кода модификации терминала
        $(newEntry).find('.cabinetTerminalModCode').select2({
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $(newEntry),
            placeholder: 'Выберите модификацию...',
            allowClear: true,
            // ajax: {
            //     url: '/api/get_mod_rza/',
            //     dataType: 'json',
            //     type: "GET",
            //     delay: 250,
            //     // Передаем параметр terminalId для фильтрации модификаций (при необходимости можно обновлять при изменении первого селекта)
            //     data: function (params) {
            //         // Берем текущее значение из селекта функционального кода внутри этого блока
            //         const terminalId = $(newEntry).find('.cabinetTerminalRzaCode').val();
            //         return {
            //             q: params.term,
            //             terminalId: terminalId
            //         };
            //     },
            //     processResults: function (data) {
            //         return {
            //             results: $.map(data, function (item) {
            //                 return {id: item.id, text: item.mod_code};
            //             })
            //         };
            //     }
            // },
            // templateResult: function (data) {
            //     if (data.loading) {
            //         return "Loading...";
            //     }
            //     return data.text;
            // },
            // dropdownCssClass: "bigdrop",
            // escapeMarkup: function (m) {
            //     return m;
            // }
        });
    });
    
    // Обработчик сохранения устройства (модальное окно добавления устройства)
    document.getElementById('saveDevice').addEventListener('click', function () {
        const deviceTypeSelect = document.getElementById('deviceTypeSelect');
        const selectedText = deviceTypeSelect.options[deviceTypeSelect.selectedIndex].text.toLowerCase();
        let newDevice = {};
        
        // Удаляем placeholder, если он существует
        const placeholder = document.getElementById('calculationPlaceholder');
        if (placeholder) {
            placeholder.remove();
        }
        
        // Если выбран терминал
        if (selectedText.indexOf('терминал') !== -1) {
            const rzaSelect = document.getElementById('terminalRzaCode');
            const modSelect = document.getElementById('terminalModCode');
            newDevice = {
                type: 'terminal',
                creation_type: 'from_manual', // вручную добавленное устройство
                price: parseFloat(document.getElementById('terminalPrice').value) || 0,
                discount: parseFloat(document.getElementById('terminalDiscount').value) || 0,
                quantity: parseFloat(document.getElementById('terminalQuantity').value) || 0,
                // Сохраняем id из моделей DeviceRZA и ModRZA
                device_rza_id: rzaSelect.value,
                mod_rza_id: modSelect.value
            };
            // Название можно задать на основе выбранного функционального кода
            newDevice.name = "Терминал Бреслер-0107."+ (rzaSelect.options[rzaSelect.selectedIndex].text)
                          + "." + (modSelect.options[modSelect.selectedIndex].text || "");
        }
        // Если выбран шкаф
        else if (selectedText.indexOf('шкаф') !== -1) {
            newDevice = {
                type: 'cabinet',
                creation_type: 'from_manual',
                price: parseFloat(document.getElementById('cabinetPrice').value) || 0,
                discount: parseFloat(document.getElementById('cabinetDiscount').value) || 0,
                quantity: parseFloat(document.getElementById('cabinetQuantity').value) || 0,
            };
            // Собираем информацию о терминалах внутри шкафа
            let terminals = [];
            const entries = document.querySelectorAll('#cabinetTerminalsContainer .cabinet-terminal-entry');
            entries.forEach(entry => {
                const rzaSelect = entry.querySelector('.cabinetTerminalRzaCode');
                const modSelect = entry.querySelector('.cabinetTerminalModCode');
                let term = {
                    device_rza_id: rzaSelect.value,
                    mod_rza_id: modSelect.value,
                    name: (rzaSelect.options[rzaSelect.selectedIndex].text) + "." + (modSelect.options[modSelect.selectedIndex].text || "")
                };
                terminals.push(term);
            });
            newDevice.terminals = terminals;
            // Формируем имя шкафа на основе собранных терминалов
            if (terminals.length > 0) {
                // Пример: "Шкаф 075.02,075.02 Бреслер-0117"
                let termNames = terminals.map(t => t.name);
                newDevice.name = "Шкаф Бреслер-0117." + termNames.join(".");
            } else {
                newDevice.name = "Новый шкаф";
            }
        }
        
        // Добавляем новую строку в таблицу расчёта
        addNewDeviceRow(newDevice);
        
        // Закрываем модальное окно
        const addDeviceModalEl = document.getElementById('addDeviceModal');
        const addDeviceModal = bootstrap.Modal.getInstance(addDeviceModalEl);
        addDeviceModal.hide();
    });
    
    // Функция добавления новой строки в таблицу расчёта (аналогична ранее описанной) (модальное окно добавления устройства)
    function addNewDeviceRow(device) {
        const tbody = document.getElementById('calculationBody');
        const row = document.createElement('tr');
        row.setAttribute('data-device-type', device.type);
        row.setAttribute('data-creation-type', device.creation_type);
        row.setAttribute('data-source-id', device.source_id ? device.source_id : '');
        
        // Если устройство — шкаф и имеются терминалы, сохраняем их данные в data-атрибуте
        if (device.type === 'cabinet' && device.terminals) {
            row.setAttribute('data-terminals', JSON.stringify(device.terminals));
        }
        
        row.innerHTML = `
          <td>${device.name}</td>
          <td>
              <input type="number" class="form-control price-input" value="${device.price}" step="0.01">
          </td>
          <td>
              <input type="number" class="form-control discount-input" value="${device.discount}" step="0.01" min="0" max="100">
          </td>
          <td>
              <input type="number" class="form-control device-quantity-input" value="${device.quantity}" min="1">
          </td>
          <td class="row-sum">0.00</td>
          <td>
              <button type="button" class="btn btn-sm btn-outline-danger remove-row">
                  <i class="fas fa-trash-alt"></i>
              </button>
          </td>
        `;
        tbody.appendChild(row);
        
        // Назначаем обработчики для пересчёта
        const priceInput = row.querySelector('.price-input');
        priceInput.addEventListener('input', () => recalcRow(row));
        priceInput.addEventListener('change', () => recalcRow(row));
        
        const discountInput = row.querySelector('.discount-input');
        discountInput.addEventListener('input', () => recalcRow(row));
        discountInput.addEventListener('change', () => recalcRow(row));
        
        const quantityInput = row.querySelector('.device-quantity-input');
        quantityInput.addEventListener('input', () => recalcRow(row));
        quantityInput.addEventListener('change', () => recalcRow(row));
        
        row.querySelector('.remove-row').addEventListener('click', function () {
            row.remove();
            updatePositionsCount();
            if (!tbody.hasChildNodes()) {
                const scrollableContent = document.querySelector('.scrollable-content');
                scrollableContent.appendChild(createCalculationPlaceholder());
            }
        });
        updatePositionsCount();
        recalcRow(row);
    }
    
    $('#terminalModCode').prop("disabled", true);
    
    $('#terminalRzaCode').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#terminalRzaCode').parent(),
        placeholder: 'Выберите терминал... ',
        allowClear: true,
        ajax: {
            url: '/api/get_device_rza/',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                // Добавляем вариант "Все значения" в начало
                var allValuesOption = {id: '', text: 'Все значения'};
                data.unshift(allValuesOption);
                
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.rza_code};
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
    }).on('change', function () {
        var terminalId = $(this).val();
        if (terminalId) {
            $('#terminalModCode').prop("disabled", false).val(null).trigger('change');
            $.ajax({
                url: '/api/get_mod_rza/',
                dataType: 'json',
                type: 'GET',
                data: {
                    terminalId: terminalId
                },
                success: function (data) {
                    $('#terminalModCode').html('<option value="">Выберите модификацию... </option>');
                    $.each(data, function (index, item) {
                        $('#terminalModCode').append('<option value="' + item.id + '">' + item.mod_code + '</option>');
                    });
                },
                error: function () {
                    // Handle any error that may occur
                }
            });
        } else {
            $('#terminalModCode').prop("disabled", true).val(null).trigger('change');
        }
    });
    
    $('#terminalModCode').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#terminalModCode').parent(),
        placeholder: 'Выберите модификацию... ',
        allowClear: true,
    });
    
    $('#cabinetTerminalModCode').prop("disabled", true);
    
    $('#cabinetTerminalRzaCode').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#cabinetTerminalRzaCode').parent(),
        placeholder: 'Выберите терминал... ',
        allowClear: true,
        ajax: {
            url: '/api/get_device_rza/',
            dataType: 'json',
            type: "GET",
            delay: 250,
            processResults: function (data) {
                // Добавляем вариант "Все значения" в начало
                var allValuesOption = {id: '', text: 'Все значения'};
                data.unshift(allValuesOption);
                
                return {
                    results: $.map(data, function (item) {
                        return {id: item.id, text: item.rza_code};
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
    }).on('change', function () {
        var terminalId = $(this).val();
        if (terminalId) {
            $('#cabinetTerminalModCode').prop("disabled", false).val(null).trigger('change');
            $.ajax({
                url: '/api/get_mod_rza/',
                dataType: 'json',
                type: 'GET',
                data: {
                    terminalId: terminalId
                },
                success: function (data) {
                    $('#cabinetTerminalModCode').html('<option value="">Выберите модификацию... </option>');
                    $.each(data, function (index, item) {
                        $('#cabinetTerminalModCode').append('<option value="' + item.id + '">' + item.mod_code + '</option>');
                    });
                },
                error: function () {
                    // Handle any error that may occur
                }
            });
        } else {
            $('#cabinetTerminalModCode').prop("disabled", true).val(null).trigger('change');
        }
    });
    
    $('#cabinetTerminalModCode').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#cabinetTerminalModCode').parent(),
        placeholder: 'Выберите модификацию... ',
        allowClear: true,
    });
    
    // При клике на addOptionButton открываем модальное окно
    document.getElementById('addOptionButton').addEventListener('click', function () {
        const addOptionModal = new bootstrap.Modal(document.getElementById('addOptionModal'));
        addOptionModal.show();
    });
    
    // Обработчик изменения выбора типа опции
    document.getElementById('optionTypeSelect').addEventListener('change', function () {
        var selected = this.value;
        // Скрываем все блоки опций
        document.getElementById('functionalOptionBlock').style.display = 'none';
        document.getElementById('workOptionBlock').style.display = 'none';
        document.getElementById('deliveryOptionBlock').style.display = 'none';
        
        // В зависимости от выбора показываем нужный блок и инициализируем Select2 (если требуется)
        if (selected === 'functional') {
            document.getElementById('functionalOptionBlock').style.display = 'block';
            // Инициализируем Select2 для функционального параметра
            $('#functionalOptionSelect').select2({
                theme: 'bootstrap-5',
                width: "100%",
                dropdownParent: $('#functionalOptionSelect').parent(),
                placeholder: 'Выберите параметр...',
                allowClear: true,
                ajax: {
                    url: '/api/get_parameter_to_spec/',
                    dataType: 'json',
                    type: "GET",
                    delay: 250,
                    data: function (params) {
                        return {q: params.term};
                    },
                    processResults: function (data) {
                        return {
                            results: $.map(data.results, function (item) {
                                return {id: item.id, text: item.text};
                            })
                        };
                    },
                    cache: true
                }
            });
        } else if (selected === 'work') {
            document.getElementById('workOptionBlock').style.display = 'block';
            // Инициализируем Select2 для типа работ
            $('#workOptionSelect').select2({
                theme: 'bootstrap-5',
                width: "100%",
                dropdownParent: $('#workOptionSelect').parent(),
                placeholder: 'Выберите тип работ...',
                allowClear: true,
                ajax: {
                    url: '/get_tco_works/',
                    dataType: 'json',
                    type: "GET",
                    delay: 250,
                    processResults: function (data) {
                        // Добавляем вариант "Все значения" в начало
                        var allValuesOption = {id: '', text: 'Все значения'};
                        data.unshift(allValuesOption);
                        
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
        } else if (selected === 'delivery') {
            document.getElementById('deliveryOptionBlock').style.display = 'block';
            // Для доставки обычный select без AJAX
        }
    });

    // Обработчик сохранения опции
    document.getElementById('saveOption').addEventListener('click', function () {
        var optionType = document.getElementById('optionTypeSelect').value;
        var newOption = {};
        
        if (optionType === 'functional') {
            newOption = {
                option_type: 'functional',
                parameter_id: $('#functionalOptionSelect').val(), // id параметра из модели Parameter
                parameter_text: $('#functionalOptionSelect option:selected').text()
            };
        } else if (optionType === 'work') {
            newOption = {
                option_type: 'work',
                work_type_id: $('#workOptionSelect').val(), // id типа работ из модели TypeOfWork
                work_type_text: $('#workOptionSelect option:selected').text()
            };
        } else if (optionType === 'delivery') {
            newOption = {
                option_type: 'delivery',
                delivery: $('#deliveryOptionSelect').val()  // значение "yes" или "no"
            };
        }
        
        // Здесь можно добавить новую строку с опцией в таблицу опций (calculationBodyOption)
        addNewOptionRow(newOption);
        
        // Закрываем модальное окно опций
        const addOptionModalEl = document.getElementById('addOptionModal');
        const addOptionModal = bootstrap.Modal.getInstance(addOptionModalEl);
        addOptionModal.hide();
        
        // Удаляем placeholder, если он существует
        const placeholder = document.getElementById('calculationPlaceholderOption');
        if (placeholder) {
            placeholder.remove();
        }
    });

    // Пример функции добавления строки в таблицу опций
    function addNewOptionRow(optionData) {
        const tbody = document.getElementById('calculationBodyOption');
        const row = document.createElement('tr');
        // Здесь можно формировать строку в зависимости от типа опции
        if (optionData.option_type === 'functional') {
            row.innerHTML = `
            <td>${optionData.parameter_text}</td>
            <td><input type="checkbox" class="form-check-input" disabled checked></td>
            <td><input type="checkbox" class="form-check-input"></td>
            <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
        `;
        } else if (optionData.option_type === 'work') {
            row.innerHTML = `
            <td>${optionData.work_type_text}</td>
            <td><input type="checkbox" class="form-check-input"></td>
            <td><input type="checkbox" class="form-check-input" disabled checked></td>
            <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
        `;
        } else if (optionData.option_type === 'delivery') {
            row.innerHTML = `
            <td>Доставка</td>
            <td colspan="2">${optionData.delivery === 'yes' ? 'Есть' : 'Нет'}</td>
            <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
        `;
        }
        tbody.appendChild(row);
        row.querySelector('.remove-option').addEventListener('click', function () {
            row.remove();
            // Обновить счётчик опций, если необходимо
        });
    }
});