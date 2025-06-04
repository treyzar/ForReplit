document.addEventListener('DOMContentLoaded', function () {
    let _rowIdCounter = 0;
    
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
    $('#tcoFilter').on('change', function () {
        tcoFilter = $(this).val();
        filterSpecifications();
    });
    $('#participantFilter').on('change', function () {
        participantFilter = $(this).val();
        filterSpecifications();
    });
    $('#orderFilter').on('change', function () {
        orderFilter = $(this).val();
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
                
                // Скрыть все панели вариантов
                document.querySelectorAll('.spec-panel').forEach(panel => panel.style.display = 'none');
                
                // Показать панель в зависимости от выбранного варианта
                let option = this.getAttribute('data-option');
                if (option === 'existing') {
                    document.getElementById('existing-spec-panel').style.display = 'block';
                    // Если ранее была выбрана спецификация, повторно выделяем её в таблице
                    if (selectedSpecificationId) {
                        const activeButton = document.querySelector(`#existingSpecificationsTable button[data-spec-id="${selectedSpecificationId}"]`);
                        if (activeButton) {
                            activeButton.classList.add('active');
                            // Добавляем класс для строки таблицы
                            activeButton.closest('tr').classList.add('table-primary');
                        }
                    } else {
                        loadSpecifications();
                    }
                } else if (option === 'scheme') {
                    document.getElementById('scheme-spec-panel').style.display = 'block';
                    if (selectedSchemeId) {
                        const activeButton = document.querySelector(`#typicalSchemesTable button[data-scheme-id="${selectedSchemeId}"]`);
                        if (activeButton) {
                            activeButton.classList.add('active');
                            activeButton.closest('tr').classList.add('table-primary');
                        }
                    } else {
                        loadTypicalSchemes();
                    }
                } else if (option === 'new') {
                    document.getElementById('new-spec-panel').style.display = 'block';
                    document.getElementById('specNameContainer').style.display = 'block';
                }
            });
        });
    }
    
    function updateCreateSpecificationButton() {
        const hasEquipment = $('#calculationBody').children('tr').length > 0;
        const hasName = $('#newSpecificationName').val().trim().length > 0;
        
        // Кнопка активна только когда есть и то, и другое
        $('#createSpecification').prop('disabled', !(hasEquipment && hasName));
    }
    
    $('#newSpecificationName').on('input', updateCreateSpecificationButton);
    
    function resetActiveSpecification() {
        // Сброс выбора существующей спецификации, если таковая была выбрана
        selectedSpecificationId = null;
        document.querySelectorAll('#existingSpecificationsTable .select-specification').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('#existingSpecificationsTable tbody tr').forEach(row => row.classList.remove('table-primary'));
    }
    
    function resetActiveScheme() {
        // Сброс выбора типовой схемы, если таковая была выбрана
        selectedSchemeId = null;
        document.querySelectorAll('#typicalSchemesTable .select-scheme').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('#typicalSchemesTable tbody tr').forEach(row => row.classList.remove('table-primary'));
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
            .catch(error => console.error('Ошибка загрузки спецификаций:', error));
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
            .catch(error => console.error('Ощибка загрузки схем:', error));
    }
    
    async function loadSchemeDevices(schemeId) {
        try {
            // 1.1) Получаем устройства из эндпоинта схем
            const response = await fetch(`/api/typical-schemes/${schemeId}/devices/`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            if (!response.ok) {
                throw new Error('Ошибка загрузки устройств из схемы');
            }
            const devices = await response.json();
            
            // 1.2) Заполняем предпросмотр схемы (если у вас есть такая логика)
            populateSchemePreview(schemeId, devices);
            
            // 2) Получаем список объектов текущего заказа
            const orderObjs = await fetchOrderObjects(orderNumber);
            // orderObjs: [ { id, object }, ... ]
            
            // 3) Собираем ID объектов из схемы
            const schemeObjIds = [...new Set(devices.map(d => d.object_id))];
            const orderObjIds = orderObjs.map(o => o.id);
            
            // 4) Находим «миссинг» объекты
            const mismatchedObjects = schemeObjIds
                .filter(id => !orderObjIds.includes(id))
                .map(id => {
                    const dev = devices.find(d => d.object_id === id);
                    return {id, name: dev?.object || `ID ${id}`};
                });
            
            let finalDevices;
            if (mismatchedObjects.length) {
                // 5) Если нашлись несовпадения, показываем модалку
                const mapping = await showObjectMappingModal(mismatchedObjects, orderObjs);
                // Если пользователь нажал «Отмена» (resolve(null)), просто рендерим без замены
                if (mapping === null) {
                    finalDevices = devices;
                } else {
                    // 6) Применяем мэппинг: заменяем object_id и object (имя)
                    finalDevices = devices.map(d => {
                        if (mapping[d.object_id]) {
                            const newId = mapping[d.object_id];
                            return {
                                ...d,
                                object_id: newId,
                                object: orderObjs.find(o => o.id === newId).object
                            };
                        }
                        return d;
                    });
                }
            } else {
                // 7) Если всё совпадает, обходимся без модалки
                finalDevices = devices;
            }
            
            // 8) Наконец, передаем скорректированные устройства в таблицу расчёта
            populateCalculationTable(finalDevices);
            
        } catch (err) {
            console.error('Ошибка при загрузке схемы или мэппинге объектов:', err);
        }
    }
    
    function populateOrderFilter(orders) {
        const select = document.getElementById('orderFilter');
        select.innerHTML = '<option value=""></option>';
        // Получаем массив заказов из структуры ответа
        const ordersData = orders.results ? orders.results : orders;
        ordersData.forEach(order => {
            const option = document.createElement('option');
            option.value = order.id;
            option.textContent = order.text;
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
                
                // Сброс выбора типовой схемы, если таковая была выбрана
                resetActiveScheme()
                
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
                
                // Предварительно введите предложенное название, основанное на выбранной спецификации
                const selectedSpec = cachedSpecifications.find(spec => spec.id == selectedSpecificationId);
                document.getElementById('newSpecificationName').value = `Копия ${selectedSpec.name}`;
                updateCreateSpecificationButton();
                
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
                        // 1) Получаем объекты заказа
                        return fetchOrderObjects(orderNumber).then(orderObjs => {
                            // 2) Формируем списки
                            const specObjIds = [...new Set(devices.map(d => d.object_id))];
                            const orderObjIds = orderObjs.map(o => o.id);
                            const mismatchedObjects = specObjIds
                                .filter(id => !orderObjIds.includes(id))
                                .map(id => {
                                    // берём первое вхождение этого id в devices, чтобы получить object-name
                                    const dev = devices.find(d => d.object_id === id);
                                    return {id, name: dev?.object || `ID ${id}`};
                                });
                            
                            // 3) Если есть нестыковки — запускаем модалку
                            if (mismatchedObjects.length) {
                                return showObjectMappingModal(mismatchedObjects, orderObjs)
                                    .then(mapping => {
                                        // 4) Применяем маппинг к devices
                                        devices.forEach(d => {
                                            if (mapping[d.object_id]) {
                                                d.object_id = mapping[d.object_id];
                                                // на всякий случай обновим отображаемое имя
                                                d.object = orderObjs.find(o => o.id === d.object_id).object;
                                            }
                                        });
                                        return devices;
                                    });
                            }
                            // если всё ок — просто прокидываем дальше
                            return devices;
                        });
                    })
                    .then(devices => {
                        // 5) Рендерим таблицу с (уже исправленными) devices
                        populateCalculationTable(devices);
                    })
                    .catch(error => console.error('Ошибка при загрузке спецификации или объектов заказа:', error));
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
                
                // Сброс выбора существующей спецификации, если таковая была выбрана
                resetActiveSpecification()
                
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
                
                // Предварительно заполните предложенное название на основе выбранной схемы
                const selectedScheme = cachedSchemes.find(scheme => scheme.id == selectedSchemeId);
                document.getElementById('newSpecificationName').value = `Спецификация на основе ${selectedScheme.name}`;
                updateCreateSpecificationButton();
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
        const participantId = participantFilter;
        const orderNumber = orderFilter;
        
        let filteredSpecs = cachedSpecifications;
        
        if (tcoId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.tco && spec.tco.id == tcoId);
        }
        
        if (participantId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.participant && spec.participant.id == participantId);
        }
        
        if (orderNumber) {
            filteredSpecs = filteredSpecs.filter(spec => spec.order && spec.order.id == orderNumber);
        }
        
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
    
    function fetchOrderObjects(orderNumber) {
        return fetch(`/api/${orderNumber}/get_tco_order_objects/`, {
            headers: {'X-Requested-With': 'XMLHttpRequest'}
        })
            .then(response => {
                if (!response.ok) throw new Error('Не удалось получить объекты заказа');
                return response.json();
            });
    }
    
    function showObjectMappingModal(mismatchedObjects, orderObjects) {
        return new Promise(resolve => {
            // 1) Создаём контейнер модалки
            const modalHtml = `
                <div class="modal fade" id="objectMappingModal" tabindex="-1">
                    <div class="modal-dialog">
                      <div class="modal-content">
                        <div class="modal-header">
                          <h5 class="modal-title">Сопоставление объектов</h5>
                          <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                          <p>Некоторые объекты из спецификации не содержатся в этом заказе. Пожалуйста, укажите, к каким объектам заказа их привязать:</p>
                          <form id="mappingForm">
                            ${mismatchedObjects.map(({id, name}) => `
                              <div class="mb-3 row align-items-center">
                                <label class="col-sm-5 col-form-label">
                                  Объект: “${name}”
                                </label>
                                <div class="col-sm-7">
                                  <select class="form-select" name="map_${id}">
                                    <option value="">— выберите —</option>
                                    ${orderObjects.map(o => `
                                      <option value="${o.id}">
                                        ${o.object}
                                      </option>
                                    `).join('')}
                                  </select>
                                </div>
                              </div>
                            `).join('')}
                          </form>
                        </div>
                        <div class="modal-footer">
                          <button type="button" id="cancelMapping" class="btn btn-secondary" data-bs-dismiss="modal">Отмена</button>
                          <button type="button" id="confirmMapping" class="btn btn-primary">Применить</button>
                        </div>
                      </div>
                    </div>
                </div>
                `;
            // 2) Вставляем в body (если уже была — удаляем старую сначала)
            document.getElementById('objectMappingModal')?.remove();
            document.body.insertAdjacentHTML('beforeend', modalHtml);
            
            const bsModal = new bootstrap.Modal(document.getElementById('objectMappingModal'));
            bsModal.show();
            
            // 3) Обработчик кнопки «Применить»
            document.getElementById('confirmMapping').onclick = () => {
                const formData = new FormData(document.getElementById('mappingForm'));
                const mapping = {}, allChosen = mismatchedObjects.every(({id}) => {
                    const val = formData.get(`map_${id}`);
                    if (val) {
                        mapping[id] = Number(val);
                        return true;
                    }
                    return false;
                });
                
                if (!allChosen) {
                    alert('Пожалуйста, для всех старых объектов выберите соответствие.');
                    return;
                }
                
                bsModal.hide();
                resolve(mapping);
            };
            
            // 4) Если пользователь отменил — просто резолвим пустым маппингом
            document.getElementById('cancelMapping').onclick = () => {
                bsModal.hide();
                resolve(null);
            };
        });
    }
    
    // Функция для заполнения таблицы расчёта на правой панели
    function populateCalculationTable(devices) {
        const tbody = document.getElementById('calculationBody');
        tbody.innerHTML = '';
        
        // Удаляем placeholder
        const placeholder = document.getElementById('calculationPlaceholder');
        if (placeholder) placeholder.remove();
        
        // 1) Группируем, сохраняя id
        const byObject = {};  // { objName: { id, categories: { catName: { id, items: [...] } } } }
        devices.forEach(dev => {
            const objName = dev.object || 'Без объекта';
            const objId = dev.object_id;
            const catName = dev.device_category || 'Без категории';
            const catId = dev.device_category_id;
            
            if (!byObject[objName]) {
                byObject[objName] = {id: objId, categories: {}};
            }
            const objGroup = byObject[objName];
            
            if (!objGroup.categories[catName]) {
                objGroup.categories[catName] = {id: catId, items: []};
            }
            objGroup.categories[catName].items.push(dev);
        });
        
        // 2) Рендерим
        Object.entries(byObject).forEach(([objName, objGroup]) => {
            // Объект
            const objRow = document.createElement('tr');
            objRow.classList.add('group-object');
            objRow.dataset.objectId = objGroup.id;
            objRow.dataset.objectName = objName;
            objRow.innerHTML = `<td colspan="7">${objName}</td>`;
            tbody.appendChild(objRow);
            
            // По категориям
            Object.entries(objGroup.categories).forEach(([catName, catGroup]) => {
                const catRow = document.createElement('tr');
                catRow.classList.add('group-category');
                catRow.dataset.objectId = objGroup.id;
                catRow.dataset.categoryId = catGroup.id;
                catRow.dataset.categoryName = catName;
                catRow.innerHTML = `<td colspan="7">${catName}</td>`;
                tbody.appendChild(catRow);
                
                // Устройства
                catGroup.items.forEach(device => {
                    const row = document.createElement('tr');
                    row.classList.add('main-item-row');
                    row.dataset.rowId = `row-${_rowIdCounter++}`;
                    row.setAttribute('data-device-type', device.type);
                    row.setAttribute('data-creation-type', device.creation_type);
                    row.setAttribute('data-source-id', device.id);
                    // сохраняем объект и категорию
                    row.setAttribute('data-object-id', device.object_id);
                    row.setAttribute('data-category-id', device.device_category_id);
                    
                    // Строки для шкафов
                    if (device.type === 'cabinet') {
                        row.innerHTML = `
                            <td>${device.name}</td>
                            <td><input type="number"
                                       class="form-control price-input cabinet"
                                       value="0"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01"
                                       readonly></td>
                            <td><input type="number"
                                       class="form-control project-price-input"
                                       value="0"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01"
                                       readonly></td>
                            <td><input type="number"
                                       class="form-control discount-input"
                                       value="0"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01"
                                       readonly></td>
                            <td><input type="number"
                                       class="form-control device-quantity-input"
                                       value="${device.count}"
                                       style="font-size: 12px;"
                                       min="1"></td>
                            <td class="row-sum">0.00</td>
                            <td>
                                <button type="button" class="btn btn-sm btn-outline-danger remove-row">
                                    <i class="fas fa-trash-alt"></i>
                                </button>
                            </td>
                        `;
                        tbody.appendChild(row);
                    }
                    
                    // Строки для терминалов
                    if (device.type === 'terminal') {
                        row.innerHTML = `
                            <td>${device.name}</td>
                            <td><input type="number"
                                       class="form-control price-input terminal"
                                       value="${device.price.toFixed(2)}"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01"></td>
                            <td><input type="number"
                                       class="form-control project-price-input"
                                       value="0"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01"
                                       readonly></td>
                            <td><input type="number"
                                       class="form-control discount-input"
                                       value="0"
                                       style="font-size: 12px;"
                                       min="0"
                                       step="0.01" readonly></td>
                            <td><input type="number"
                                       class="form-control device-quantity-input"
                                       value="${device.count}"
                                       style="font-size: 12px;"
                                       min="1"></td>
                            <td class="row-sum">0.00</td>
                            <td>
                                <button type="button" class="btn btn-sm btn-outline-danger remove-row">
                                    <i class="fas fa-trash-alt"></i>
                                </button>
                            </td>
                        `;
                        tbody.appendChild(row);
                        
                        recalcRow(row);
                        updateTotalSum();
                    }
                    
                    // Терминалы внутри шкафа
                    if (device.type === 'cabinet' && device.terminals) {
                        // Создаём подстроку «Конструктив шкафа»
                        const constructRow = document.createElement('tr');
                        constructRow.classList.add('sub-item-row', 'constructive-row', 'align-middle');
                        constructRow.dataset.parentId = row.dataset.rowId;
                        constructRow.innerHTML = `
                            <td class="ps-4"><strong>Конструктив шкафа</strong></td>
                            <td>
                                <input type="number"
                                       class="form-control price-input"
                                       style="font-size: 12px;"
                                       value="${device.price.toFixed(2)}"
                                       step="0.01">
                            </td>
                            <td>
                                <!-- <input type="number"
                                       class="form-control project-price-input"
                                       style="font-size: 12px;"
                                       value="0"
                                       min="0"
                                       step="0.01"
                                       readonly> -->
                            </td>
                            <td>
                                <!-- <input type="number"
                                       class="form-control discount-input"
                                       style="font-size: 12px;"
                                       value="0"
                                       step="0.01"
                                       readonly> -->
                            </td>
                            <td>
                                <!-- <input type="number"
                                       class="form-control device-quantity-input"
                                       style="font-size: 12px;"
                                       value="${device.count}"
                                       min="1"> -->
                            </td>
                            <td class="row-sum"></td>
                            <td></td>
                        `;
                        constructRow.dataset.objectId = device.object_id;
                        constructRow.dataset.categoryId = device.device_category_id;
                        tbody.appendChild(constructRow);
                        
                        device.terminals.forEach(terminal => {
                            const subRow = createSubTerminalRow(terminal, device.count, row);
                            // и явно сохраняем объект/категорию от родителя
                            subRow.setAttribute('data-object-id', device.object_id);
                            subRow.setAttribute('data-category-id', device.device_category_id);
                            tbody.appendChild(subRow);
                        });
                        recalcRow(row);
                        updateTotalSum();
                    }
                    
                    // Опции «в цену»
                    document.querySelectorAll('#calculationBodyOption tr').forEach(optionRow => {
                        if (optionRow.querySelector('input[type="checkbox"]').checked) {
                            const optionSub = createOptionSubRow(optionRow, device.count, row);
                            optionSub.setAttribute('data-object-id', device.object_id);
                            optionSub.setAttribute('data-category-id', device.device_category_id);
                            tbody.appendChild(optionSub);
                        }
                        recalcRow(row);
                        updateTotalSum();
                    });
                });
            });
        });
        
        updatePositionsCount();
        updateTotalSum();
        updateCreateSpecificationButton();
    }
    
    function createSubTerminalRow(terminal, parentQuantity, parentRow) {
        const subRow = document.createElement('tr');
        subRow.classList.add('sub-item-row', 'align-middle');
        subRow.dataset.parentId = parentRow.dataset.rowId;
        subRow.innerHTML = `
            <td class="ps-4">${terminal.name}</td>
            <td><input type="number" class="form-control price-input" style="font-size: 12px;"
                       value="${terminal.price || 0}" step="0.01"></td>
            <td><!--<input type="number" class="form-control project-price-input" style="font-size: 12px;"
                       value="0" min="0" step="0.01" readonly> --></td>
            <td><!-- <input type="number" class="form-control discount-input" style="font-size: 12px;"
                       value="0" step="0.01" readonly> --></td>
            <td><!-- <input type="number" class="form-control device-quantity-input" style="font-size: 12px;"
                       value="${parentQuantity}" min="1" readonly> --></td>
            <td class="row-sum"></td>
            <td></td>
        `;
        return subRow;
    }
    
    function createOptionSubRow(optionRow, parentQuantity, parentRow) {
        const optionName = optionRow.querySelector('td:first-child').textContent;
        const optionPrice = parseFloat(optionRow.querySelector('.price-input').value) || 0;
        
        const subRow = document.createElement('tr');
        subRow.classList.add('sub-item-row', 'option-item');
        subRow.dataset.parentId = parentRow.dataset.rowId;
        subRow.dataset.optionType = optionRow.dataset.optionType || '';
        subRow.dataset.optionId = optionRow.dataset.optionId || '';
        subRow.innerHTML = `
        <td class="ps-4">${optionName}</td>
        <td><input type="number" class="form-control price-input" style="font-size: 12px;"
                   value="${optionPrice}" step="0.01" ></td>
        <td><!--<input type="number" class="form-control discount-input" style="font-size: 12px;"
                       value="0" step="0.01" readonly>--></td>
        <td><!--<input type="number" class="form-control discount-input" style="font-size: 12px;"
                   value="0" step="0.01" readonly>--></td>
        <td><!-- <input type="number" class="form-control device-quantity-input" style="font-size: 12px; display: none;"
                   value="${parentQuantity}" min="1" readonly>--> </td>
        <td class="row-sum"></td>
        <td><button type="button" class="btn btn-sm btn-outline-danger remove-sub-row">
                <i class="fas fa-trash-alt"></i>
            </button>
        </td>
    `;
        // Навешиваем слушатель на кнопку удаления именно этой sub-строки
        subRow.querySelector('.remove-sub-row').addEventListener('click', () => {
            // 1) Запомним родительскую main-item-row
            const parentId = subRow.dataset.parentId;
            const parentMainRow = document.querySelector(
                `#calculationBody tr.main-item-row[data-row-id="${parentId}"]`
            );
            // 2) Удаляем саму subRow
            subRow.remove();
            // 3) Если нашли parent, пересчитаем его
            if (parentMainRow) {
                recalcRow(parentMainRow);
            }
        });
        
        return subRow;
    }
    
    // Обработчик удаления строк
    $('#calculationBody').on('click', '.remove-row', function () {
        // 1) Удаляем саму строку и её подстроки (sub-item-row)
        const $row = $(this).closest('tr');
        let $next = $row.next();
        $row.remove();
        while ($next.length && $next.hasClass('sub-item-row')) {
            const $toRemove = $next;
            $next = $next.next();
            $toRemove.remove();
        }
        
        // 2) Чистим пустые категории
        $('#calculationBody .group-category').each(function () {
            const $cat = $(this);
            let $s = $cat.next();
            let hasItem = false;
            // до следующей категории или объекта
            while ($s.length && !$s.hasClass('group-category') && !$s.hasClass('group-object')) {
                if ($s.hasClass('main-item-row')) {
                    hasItem = true;
                    break;
                }
                $s = $s.next();
            }
            if (!hasItem) {
                // удалить заголовок категории
                $cat.remove();
            }
        });
        
        // 3) Чистим пустые объекты
        $('#calculationBody .group-object').each(function () {
            const $obj = $(this);
            let $s = $obj.next();
            let hasCat = false;
            // до следующего объекта
            while ($s.length && !$s.hasClass('group-object')) {
                if ($s.hasClass('group-category')) {
                    hasCat = true;
                    break;
                }
                $s = $s.next();
            }
            if (!hasCat) {
                // удалить заголовок объекта
                $obj.remove();
            }
        });
        
        // 4) Обновляем остальное
        updatePositionsCount();
        updateTotalSum();
        checkCalculationPlaceholder();
        updateCreateSpecificationButton();
    });
    
    
    // Функция пересчёта суммы для конкретной строки
    function recalcRow(row) {
        // 0) Определяем тип строки по data-атрибуту
        const isCabinet = row.dataset.deviceType === 'cabinet';
        
        // 1) Вычисляем итоговую базовую цену
        let basePrice = 0;
        const parentId = row.dataset.rowId;
        
        if (isCabinet) {
            // У всех подстрок (по тегу <tr> с data-parent-id) берём их price-input
            document
                .querySelectorAll(`#calculationBody tr.sub-item-row[data-parent-id="${parentId}"]`)
                .forEach(subRow => {
                    const price = parseFloat(subRow.querySelector('.price-input').value) || 0;
                    basePrice += price;
                });
            
            // Записываем обратно в шкаф — в его скрытый price-input
            row.querySelector('.price-input').value = basePrice.toFixed(2);
        } else {
            // Для терминала и др. устройств
            // базовая цена = собственная введённая цена + сумма всех подстрок (опций и т.д.)
            
            // Собственная цена терминала:
            const ownPrice = parseFloat(row.querySelector('.price-input').value) || 0;
            // Сумма подстрок:
            let subSum = 0;
            document
                .querySelectorAll(
                    `#calculationBody tr.sub-item-row[data-parent-id="${parentId}"]`
                )
                .forEach(subRow => {
                    // Каждая подстрока тоже имеет <input class="price-input">
                    const price = parseFloat(subRow.querySelector('.price-input').value) || 0;
                    subSum += price;
                });
            
            // Итоговая базовая цена = собственная + сумма подстрок
            basePrice = ownPrice + subSum;
        }
        
        // 2) Проектный коэффициент из data
        const projectRatioPercent = parseFloat(row.dataset.projectRatio) || 0;
        // 3) Проектная цена
        const projectPrice = basePrice * (1 + projectRatioPercent / 100);
        row.querySelector('.project-price-input').value = projectPrice.toFixed(2);
        
        // 4) Скидочный коэффициент из data
        const discountRatioPercent = parseFloat(row.dataset.discountRatio) || 0;
        // 5) Цена со скидкой
        const discountPrice = projectPrice * (1 - discountRatioPercent / 100);
        row.querySelector('.discount-input').value = discountPrice.toFixed(2);
        
        // 6) Количество (для шкафов / терминалов оно хранится в их собственном input)
        const qty = parseFloat(row.querySelector('.device-quantity-input').value) || 0;
        
        // 7) Итог по этой строке
        const rowSum = discountPrice * qty;
        row.querySelector('.row-sum').textContent = rowSum.toFixed(2);
        
        // 8) Обновляем общую сумму всей таблицы
        updateTotalSum();
    }
    
    // Делегируем все input-события в таблице расчёта
    document.getElementById('calculationBody').addEventListener('input', function (e) {
        const target = e.target;
        // Нас интересуют только поля, влияющие на расчёт
        const relevant = ['price-input', 'device-quantity-input', 'project-price-input', 'discount-input'];
        if (!relevant.some(cls => target.classList.contains(cls))) return;
        
        // Находим строку, в которой изменилось значение
        const row = target.closest('tr');
        if (!row) return;
        
        if (row.classList.contains('main-item-row')) {
            // Если это главная строка (шкаф или терминал) — пересчитываем её
            recalcRow(row);
        } else if (row.classList.contains('sub-item-row')) {
            // Если это подстрока (терминал в шкафу или конструктив),
            // берём её parent-id и пересчитываем родительскую main-item-row
            const parentId = row.dataset.parentId;
            const parentRow = document.querySelector(
                `#calculationBody tr.main-item-row[data-row-id="${parentId}"]`
            );
            if (parentRow) recalcRow(parentRow);
        }
    });
    
    // Функция обновления счетчика позиций (отображается в футере справа)
    function updatePositionsCount() {
        // Считаем только основные строки устройств
        const count = document.querySelectorAll('#calculationBody tr.main-item-row').length;
        
        // Обновляем элемент с id="positionsCounter"
        const counterElem = document.getElementById('positionsCounter');
        if (counterElem) {
            counterElem.textContent = count;
        }
    }
    
    function updateTotalSum() {
        // 1) Считаем общую сумму из всех .row-sum
        let total = 0;
        document.querySelectorAll('#calculationBody .row-sum').forEach(cell => {
            const raw = cell.textContent.trim().replace(/[^\d.-]/g, '');
            const val = parseFloat(raw);
            if (!isNaN(val)) total += val;
        });
        
        // 2) Обновляем простую общую сумму
        const totalElem = document.getElementById('totalSumCounter');
        if (totalElem) {
            totalElem.textContent = total.toFixed(2);
        }
        
        // 3) Считаем и обновляем VAT
        const vatInput = document.getElementById('VATpercent');
        const vatPercent = vatInput ? (parseFloat(vatInput.value) || 0) : 0;
        
        const vatSum = total * vatPercent / 100;
        const vatElem = document.getElementById('VATsum');
        if (vatElem) {
            vatElem.textContent = vatSum.toFixed(2);
        }
        
        // 4) Считаем и обновляем итог с VAT
        const totalWithVATElem = document.getElementById('totalSumWithVAT');
        if (totalWithVATElem) {
            totalWithVATElem.textContent = (total + vatSum).toFixed(2);
        }
        
        // 5) Обновляем счётчик позиций (главных строк)
        const positions = document.querySelectorAll('#calculationBody .main-item-row').length;
        const posElem = document.getElementById('positionsCounter');
        if (posElem) {
            posElem.textContent = positions;
        }
    }
    
    // Не забываем, чтобы VAT сразу реагировал на изменения:
    const vatInputField = document.getElementById('VATpercent');
    if (vatInputField) {
        vatInputField.addEventListener('input', updateTotalSum);
    }
    
    $('.clear-calculation').on('click', clearCalculationTable);
    
    function clearCalculationTable() {
        Swal.fire({ // Use SweetAlert for confirmation
            title: 'Очистить расчет?',
            text: "Все оборудование и опции 'в цену' будут удалены.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33', // Red for danger
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Да, очистить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
                resetCalculationTable();
                resetActiveScheme();
                resetActiveSpecification();
            }
        });
    }
    
    function resetCalculationTable() {
        $('#calculationBody').empty();
        updatePositionsCount();
        updateTotalSum();
        checkCalculationPlaceholder();
        updateCreateSpecificationButton();
    }
    
    function checkCalculationPlaceholder() {
        const placeholder = $('#calculationPlaceholder');
        const tbody = $('#calculationBody');
        if (tbody.children('tr').length > 0) {
            placeholder.remove();
        } else {
            placeholder.remove();
            const scrollableContent = document.querySelector('.scrollable-content');
            scrollableContent.prepend(createCalculationPlaceholder());
        }
    }
    
    // Функция создания элемента placeholder для таблицы расчёта
    function createCalculationPlaceholder() {
        const placeholder = document.createElement('div');
        placeholder.id = "calculationPlaceholder";
        placeholder.className = "d-flex align-items-center justify-content-center h-100";
        placeholder.innerHTML = `
        <div class="text-center text-muted p-4">
            <i class="fas fa-list-alt fa-2x mb-2"></i><br>
            Выберите существующую спецификацию/схему слева<br> или добавьте оборудование/опции вручную.
        </div>
    `;
        return placeholder;
    }
    
    // ====== Начало блока для добавления нового устройства в спецификацию ======
    
    async function loadOrderObjects() {
        const select = document.getElementById('deviceObjectSelect');
        select.disabled = true;
        select.innerHTML = '<option value="">Загрузка объектов...</option>';
        
        try {
            const resp = await fetch(`/api/${orderNumber}/get_tco_order_objects/`);
            if (!resp.ok) throw new Error(`Status ${resp.status}`);
            const data = await resp.json();
            
            // Берём объекты из objects_order_ex
            const objects = Array.isArray(data) ? data : data.objects_order_ex || [];
            select.innerHTML = '<option value="">-- Выберите объект --</option>';
            objects.forEach(obj => {
                select.insertAdjacentHTML('beforeend',
                    `<option value="${obj.id}">${obj.object}</option>`);
            });
            select.disabled = false;
        } catch (err) {
            console.error('Не удалось загрузить объекты:', err);
            select.innerHTML = '<option value="">Ошибка загрузки</option>';
        }
    }
    
    const objSelect = document.getElementById('deviceObjectSelect');
    const typeSelect = document.getElementById('deviceTypeSelect');
    
    document.getElementById('addDeviceButton').addEventListener('click', async () => {
        // 1) Очищаем предыдущий выбор
        objSelect.value = '';
        typeSelect.value = '';
        typeSelect.disabled = true;
        
        // 2) Скрываем все панели
        document.getElementById('terminal-form').style.display = 'none';
        document.getElementById('cabinet-form').style.display = 'none';
        
        // 3) Загружаем объекты и ждём завершения
        try {
            await loadOrderObjects();
        } catch (err) {
            console.error('Ошибка при загрузке объектов:', err);
        }
        
        // 4) Открываем модалку
        new bootstrap.Modal(document.getElementById('addDeviceModal')).show();
    });
    
    objSelect.addEventListener('change', () => {
        const objId = objSelect.value;
        
        // Сброс форм внутри модалки
        typeSelect.innerHTML = '<option value="">-- Выберите тип устройства --</option>';
        document.getElementById('terminal-form').style.display = 'none';
        document.getElementById('cabinet-form').style.display = 'none';
        
        if (objId) {
            typeSelect.disabled = false;
            loadDeviceTypes(objId);  // ← передаём objectId
        } else {
            typeSelect.disabled = true;
        }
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
    
    $('#addDeviceModal').on('hidden.bs.modal', function () {
        // Сбрасываем все select-элементы (если используется плагин select2, надо сбрасывать и trigger 'change')
        $(this).find('select').prop('selectedIndex', 0).trigger('change');
        
        // Если используете select2, можно сбросить и их так:
        $('#terminalRzaCode, #terminalModCode, .cabinetTerminalRzaCode, .cabinetTerminalModCode')
            .val(null)
            .trigger('change');
        
        // Скрываем формы терминала и шкафа (если открывались ранее)
        $('#terminal-form, #cabinet-form').hide();
    });
    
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
          <div class="row row g-3 align-items-center">
             <div class="col-md-5">
               <label class="form-label">Функциональный код терминала</label>
               <select class="form-select cabinetTerminalRzaCode">
                 <!-- Опции загрузятся динамически -->
               </select>
             </div>
             <div class="col-md-5">
               <label class="form-label">Код модификации терминала</label>
               <select class="form-select cabinetTerminalModCode">
                 <!-- Опции загрузятся динамически -->
               </select>
             </div>
             <div class="col-md-2 text-center">
                <button type="button" class="btn btn-danger btn-sm mt-4 remove-terminal-entry">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
          </div>
        `;
        container.appendChild(newEntry);
        
        // Обработчик удаления строки
        newEntry.querySelector('.remove-terminal-entry').addEventListener('click', function () {
            this.closest('.cabinet-terminal-entry').remove();
        });
        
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
                            return {
                                id: item.id,
                                text: item.rza_code,
                                nameRod: item.rza_name_rod,
                                deviceCategory: item.device_category,
                                deviceCategoryName: item.device_category_name
                            };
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
        });
    });
    
    // Обработчик сохранения устройства (модальное окно добавления устройства)
    document.getElementById('saveDevice').addEventListener('click', function () {
        const deviceTypeSelect = document.getElementById('deviceTypeSelect');
        const selectedText = deviceTypeSelect.options[deviceTypeSelect.selectedIndex].text.toLowerCase();
        
        const objSelect = document.getElementById('deviceObjectSelect');
        const objectId = objSelect.value;
        const objectName = objSelect.options[objSelect.selectedIndex].text.trim();
        
        let newDevice = {};
        
        // Если выбран терминал
        if (selectedText.indexOf('терминал') !== -1) {
            const rzaSelect = $('#terminalRzaCode');
            const modSelect = $('#terminalModCode');
            
            // Проверка заполнения полей
            if (!rzaSelect.val() || !modSelect.val()) {
                Swal.fire({
                    title: 'Внимание!',
                    text: 'Пожалуйста, выберите терминал и модификацию!',
                    icon: 'warning',
                });
                return;
            }
            
            const rzaData = rzaSelect.select2('data')[0];
            const modData = modSelect.select2('data')[0];
            newDevice = {
                type: 'terminal',
                creation_type: 'from_manual', // вручную добавленное устройство
                price: parseFloat(document.getElementById('terminalPrice').value) || 0,
                // discount: parseFloat(document.getElementById('terminalDiscount').value) || 0,
                quantity: parseFloat(document.getElementById('terminalQuantity').value) || 0,
                // Сохраняем id из моделей DeviceRZA и ModRZA
                device_rza_id: rzaData.id,
                mod_rza_id: modData.id,
                device_category: rzaData.deviceCategory,
                category_name: rzaData.deviceCategoryName,
                object_id: objectId,
                object_name: objectName,
            };
            // Название на основе выбранного функционального кода
            newDevice.name = `Терминал ${rzaData.nameRod} Бреслер-0107.${rzaData?.text || ''}.${modData?.text || ''}`;
        }
        
        // Если выбран шкаф
        else if (selectedText.indexOf('шкаф') !== -1) {
            newDevice = {
                type: 'cabinet',
                creation_type: 'from_manual',
                price: parseFloat(document.getElementById('cabinetPrice').value) || 0,
                // discount: parseFloat(document.getElementById('cabinetDiscount').value) || 0,
                quantity: parseFloat(document.getElementById('cabinetQuantity').value) || 0,
                object_id: objectId,
                object_name: objectName,
            };
            // Собираем информацию о терминалах внутри шкафа
            let terminals = [];
            const entries = document.querySelectorAll('#cabinetTerminalsContainer .cabinet-terminal-entry');
            entries.forEach(entry => {
                const rzaSelect = $(entry).find('.cabinetTerminalRzaCode');
                const modSelect = $(entry).find('.cabinetTerminalModCode');
                
                if (!rzaSelect.val() || !modSelect.val()) {
                    Swal.fire({
                        title: 'Внимание!',
                        text: 'Пожалуйста, выберите терминал и модификацию!',
                        icon: 'warning',
                    });
                    throw new Error('Validation failed');
                }
                
                const rzaData = rzaSelect.select2('data')[0];
                const modData = modSelect.select2('data')[0];
                let term = {
                    device_rza_id: rzaData.id,
                    mod_rza_id: modData.id,
                    nameRod: rzaData?.nameRod || '',
                    nameCode: `${rzaData?.text || ''}.${modData?.text || ''}`,
                    name: `Терминал ${rzaData?.nameRod || ''} Бреслер-0107.${rzaData?.text || ''}.${modData?.text || ''}`,
                    device_category: rzaData.deviceCategory,
                    category_name: rzaData.deviceCategoryName,
                };
                terminals.push(term);
            });
            
            newDevice.terminals = terminals;
            // Формируем имя шкафа на основе собранных терминалов
            if (terminals.length > 0) {
                let termNamesRod = terminals.map(t => t.nameRod);
                let termNamesCode = terminals.map(t => t.nameCode);
                newDevice.name = "Шкаф " + termNamesRod.join(", ") + " Бреслер-0117." + termNamesCode.join(".");
                newDevice.device_category = terminals[0].device_category;
                newDevice.category_name = terminals[0].category_name;
            } else {
                newDevice.name = "Новый шкаф";
            }
        }
        
        // Удаляем placeholder, если он существует
        const placeholder = document.getElementById('calculationPlaceholder');
        if (placeholder) {
            placeholder.remove();
        }
        
        // Вставляем mainRow и запоминаем её (Добавляем новую строку в таблицу расчёта)
        let newMainRow;
        try {
            newMainRow = addNewDeviceRow(newDevice);
        } catch (err) {
            // Если валидация терминалов упала ошибкой, просто выходим
            return;
        }
        
        // После вставки нового устройства: «подцепляем» все functional-опции, включённые в цену
        addFunctionalOptionsForRow(newMainRow);
        
        // Закрываем модальное окно
        // После сохранения вызываем ручной сброс
        const addDeviceModalEl = document.getElementById('addDeviceModal');
        const addDeviceModal = bootstrap.Modal.getInstance(addDeviceModalEl);
        addDeviceModal.hide();
        
        // Отобразить ввод имени спецификации и включить кнопку создания
        if (document.getElementById('specNameContainer').style.display === 'none') {
            console.log('Добавляем контейнер для имени спецификации');
            document.getElementById('specNameContainer').style.display = 'block';
        }
    });
    
    // Функция добавления новой строки в таблицу расчёта (аналогична ранее описанной) (модальное окно добавления устройства)
    function addNewDeviceRow(device) {
        const tbody = document.getElementById('calculationBody');
        
        const objId = device.object_id;
        const objName = device.object_name;
        const catId = device.device_category;
        const catName = device.category_name;
        
        // Ищем строку объекта
        let objRow = tbody.querySelector(`tr.group-object[data-object-id="${objId}"]`);
        if (!objRow) {
            // Если нет ― создаём её в конце таблицы
            objRow = document.createElement('tr');
            objRow.classList.add('group-object');
            objRow.dataset.objectId = objId;
            objRow.dataset.objectName = objName;
            objRow.innerHTML = `<td colspan="7">${objName}</td>`;
            tbody.appendChild(objRow);
        }
        
        // Ищем строку категории внутри этого объекта
        // Т.е. <tr class="group-category" data-object-id="..." data-category-id="...">
        let catRow = tbody.querySelector(
            `tr.group-category[data-object-id="${objId}"][data-category-id="${catId}"]`
        );
        if (!catRow) {
            // Создаём новую категорию сразу **после** objRow и любых уже существующих категорий этого объекта
            catRow = document.createElement('tr');
            catRow.classList.add('group-category');
            catRow.dataset.objectId = objId;
            catRow.dataset.categoryId = catId;
            catRow.dataset.categoryName = catName;
            catRow.innerHTML = `<td colspan="7">${catName}</td>`;
            
            // Собираем все имеющиеся категории этого объекта
            const existingCats = Array.from(
                tbody.querySelectorAll(`tr.group-category[data-object-id="${objId}"]`)
            )
            // Сортируем их по числовому ID
            existingCats.sort((a, b) =>
                Number(a.dataset.categoryId) - Number(b.dataset.categoryId)
            );
            
            // Определяем, куда вставлять новую категорию
            let insertAfter = objRow;  // по умолчанию — сразу после objRow
            existingCats.forEach(cat => {
                const existingId = Number(cat.dataset.categoryId);
                if (existingId <= catId) {
                    // 3.1) найдём конец блока этой категории:
                    let last = cat;
                    let sib = cat.nextElementSibling;
                    while (
                        sib &&
                        // пока не встретим новую категорию того же объекта
                        !(sib.matches('tr.group-category') && sib.dataset.objectId === String(objId))
                        ) {
                        last = sib;
                        sib = sib.nextElementSibling;
                    }
                    insertAfter = last;
                }
            });
            
            // Вставляем новую категорию сразу после найденного узла
            insertAfter.insertAdjacentElement('afterend', catRow);
        }
        
        // Теперь вставляем саму строку «main-item-row» сразу после catRow и любых уже существующих устройств этой категории
        const row = document.createElement('tr');
        row.classList.add('main-item-row');
        row.dataset.rowId = `row-${_rowIdCounter++}`;
        row.dataset.objectId = objId;
        row.dataset.categoryId = catId;
        row.dataset.deviceType = device.type;
        row.dataset.creationType = device.creation_type;
        row.dataset.sourceId = device.source_id || '';
        
        // Если устройство — терминал, сохраняем данные в data-атрибуте
        if (device.type === 'terminal') {
            row.setAttribute('data-terminal', JSON.stringify(device));
        }
        
        // Если устройство — шкаф и имеются терминалы, сохраняем их данные в data-атрибуте
        if (device.type === 'cabinet' && device.terminals) {
            row.setAttribute('data-terminals', JSON.stringify(device.terminals));
        }
        
        const initialPrice = (device.type === 'terminal' ? device.price : 0).toFixed(2);
        
        row.innerHTML = `
          <td>${device.name}</td>
          <td><input type="number" class="form-control price-input ${device.type}" value="${initialPrice}" step="0.01" style="font-size: 12px;" ${device.type === 'cabinet' ? 'readonly' : ''}></td>
          <td><input type="number" class="form-control project-price-input" value="0" min="0" step="0.01" readonly style="font-size: 12px;"></td>
          <td><input type="number" class="form-control discount-input" value="0" min="0" step="0.01" readonly style="font-size: 12px;"></td>
          <td><input type="number" class="form-control device-quantity-input" value="${device.quantity}" min="1" style="font-size: 12px;"></td>
          <td class="row-sum">0.00</td>
          <td>
              <button type="button" class="btn btn-sm btn-outline-danger remove-row">
                  <i class="fas fa-trash-alt"></i>
              </button>
          </td>
        `;
        
        let insertAfter = catRow;
        
        // Вставляем после всех существующих main-item-row этой категории
        const existingItems = Array.from(tbody.querySelectorAll(
            `tr.main-item-row[data-object-id="${objId}"][data-category-id="${catId}"]`
        ));
        if (existingItems.length) {
            // берём последний уже вставленный main-row
            const lastMain = existingItems[existingItems.length - 1];
            insertAfter = lastMain;
            // затем «проскролливаем» все его sub-item-row
            let sib = lastMain.nextElementSibling;
            while (sib && sib.matches('tr.sub-item-row') && sib.dataset.parentId === lastMain.dataset.rowId) {
                insertAfter = sib;
                sib = sib.nextElementSibling;
            }
        }
        
        // наконец, вставляем новый main-row после найденного узла
        insertAfter.insertAdjacentElement('afterend', row);
        
        // Добавляем подстроки для терминалов шкафа
        if (device.type === 'cabinet' && device.terminals) {
            const constructRow = document.createElement('tr');
            constructRow.classList.add('sub-item-row', 'constructive-row', 'align-middle');
            constructRow.dataset.parentId = row.dataset.rowId;
            constructRow.dataset.objectId = objId;
            constructRow.dataset.categoryId = catId;
            constructRow.innerHTML = `
              <td class="ps-4"><strong>Конструктив шкафа</strong></td>
              <td><input type="number" class="form-control price-input" value="${device.price.toFixed(2)}" step="0.01" style="font-size: 12px;"></td>
              <td></td><td></td>
              <td><!-- <input type="number" class="form-control device-quantity-input" value="${device.quantity}" min="1" style="font-size: 12px;" --></td>
              <td class="row-sum"></td><td></td>
            `;
            row.insertAdjacentElement('afterend', constructRow);
            let lastInserted = constructRow;
            if (Array.isArray(device.terminals)) {
                device.terminals.forEach(t => {
                    const sub = createSubTerminalRow(t, device.quantity, row);
                    lastInserted.insertAdjacentElement('afterend', sub);
                    lastInserted = sub;
                });
            }
        }
        
        recalcRow(row);
        updateTotalSum();
        updatePositionsCount();
        updateCreateSpecificationButton();
        
        // возвращаем ссылку на только что созданную main-строку
        return row;
    }
    
    // Функция, которая добавляет функциональные опции под конкретную mainRow
    function addFunctionalOptionsForRow(mainRow) {
        const parentQty = parseFloat(mainRow.querySelector('.device-quantity-input').value) || 1;
        const parentId = mainRow.dataset.rowId;
        
        // 1) Ищем в таблице опций все functional-строки, у которых во втором столбце стоит чекбокс checked+disabled
        const functionalOptionRows = Array.from(
            document.querySelectorAll('#calculationBodyOption tr')
        ).filter(optRow => {
            return !!optRow.querySelector(
                'td:nth-child(2) input.form-check-input:checked[disabled]'
            );
        });
        
        // 2) Если нет ни одной — сразу возвращаемся
        if (functionalOptionRows.length === 0) return;
        
        // 3) Определяем, куда именно подцеплять sub-строки:
        let lastInserted = mainRow;
        if (mainRow.dataset.deviceType === 'cabinet') {
            // Если шкаф — сначала «конструктив», затем терминальные sub-строки — уже есть
            const constructRow = mainRow.nextElementSibling;
            if (constructRow && constructRow.classList.contains('constructive-row')) {
                lastInserted = constructRow;
                let sib = constructRow.nextElementSibling;
                while (
                    sib &&
                    sib.matches('tr.sub-item-row') &&
                    sib.dataset.parentId === parentId
                    ) {
                    lastInserted = sib;
                    sib = sib.nextElementSibling;
                }
            }
        } else {
            // Если терминал (или «другое»), ищем любые существующие sub-строки уже добавленных опций
            const existingSubs = Array.from(
                document.querySelectorAll(`#calculationBody tr.sub-item-row[data-parent-id="${parentId}"]`)
            );
            if (existingSubs.length) {
                lastInserted = existingSubs[existingSubs.length - 1];
            }
        }
        
        // 4) Проходим по каждому functionalOptionRow и создаём sub-строку
        functionalOptionRows.forEach(optRow => {
            const optSub = createOptionSubRow(optRow, parentQty, mainRow);
            lastInserted.insertAdjacentElement('afterend', optSub);
            lastInserted = optSub;
        });
        
        // 5) После вставки всех functional-подстрок — пересчитываем эту mainRow
        recalcRow(mainRow);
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
                        return {
                            id: item.id,
                            text: item.rza_code,
                            nameRod: item.rza_name_rod,
                            deviceCategory: item.device_category,
                            deviceCategoryName: item.device_category_name
                        };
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
                        return {
                            id: item.id,
                            text: item.rza_code,
                            nameRod: item.rza_name_rod,
                            deviceCategory: item.device_category,
                            deviceCategoryName: item.device_category_name
                        };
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
    
    // ====== Конец блока для добавления нового устройства в спецификацию ======
    
    // ====== Начало блока для добавления опции в спецификацию ======
    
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
            const includeInPrice = document.getElementById('functionalIncludeInPrice').checked;
            newOption = {
                option_type: 'functional',
                option_id: $('#functionalOptionSelect').val(), // id параметра из модели Parameter
                parameter_text: $('#functionalOptionSelect option:selected').text(),
                price: parseFloat($('#functionalOptionPrice').val()) || 0,
                includeInPrice: includeInPrice,
            };
        } else if (optionType === 'work') {
            const includeInPrice = document.getElementById('workIncludeInPrice').checked;
            newOption = {
                option_type: 'work',
                option_id: $('#workOptionSelect').val(), // id типа работ из модели TypeOfWork
                work_type_text: $('#workOptionSelect option:selected').text(),
                price: parseFloat($('#workOptionPrice').val()) || 0,
                includeInPrice: includeInPrice,
            };
        } else if (optionType === 'delivery') {
            const includeInPrice = document.getElementById('deliveryIncludeInPrice').checked;
            newOption = {
                option_type: 'delivery',
                delivery: $('#deliveryOptionSelect').val(),  // значение "yes" или "no"
                price: parseFloat($('#deliveryOptionPrice').val()) || 0,
                includeInPrice: includeInPrice,
            };
        }
        
        // Добавление новой опции (строки) в таблицу опций (calculationBodyOption)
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
        
        if (newOption.includeInPrice) {
            createNewOptionSubRow()
        }
    });
    
    function createNewOptionSubRow() {
        // получаем только что добавленный <tr> в таблице опций
        const optionRow = document.querySelector('#calculationBodyOption tr:last-child');
        // для каждой основной строки оборудования создаём подстроку
        document.querySelectorAll('#calculationBody tr.main-item-row').forEach(mainRow => {
            // текущее количество родительского оборудования
            const parentQty = parseFloat(mainRow.querySelector('input.device-quantity-input').value) || 1;
            const parentId = mainRow.dataset.rowId;
            // Определяем, где заканчивается «цепочка» sub-строк у этого mainRow:
            //  а) ищем constructRow (если cabinet) и терминалы (по data-parent-id)
            let lastInserted = mainRow;
            if (mainRow.dataset.deviceType === 'cabinet') {
                // сперва – «конструктив»
                const constructRow = mainRow.nextElementSibling;
                if (constructRow && constructRow.classList.contains('constructive-row')) {
                    lastInserted = constructRow;
                    // теперь ищём терминальные sub-строки:
                    let sib = constructRow.nextElementSibling;
                    while (
                        sib &&
                        sib.classList.contains('sub-item-row') &&
                        sib.dataset.parentId === mainRow.dataset.rowId
                        ) {
                        lastInserted = sib;
                        sib = sib.nextElementSibling;
                    }
                }
            } else {
                // === Ветвь «для терминала» ===
                // ищем уже добавленные подстроки (option-item) у этого терминала
                const existingSubs = Array.from(
                    document.querySelectorAll(
                        `#calculationBody tr.sub-item-row[data-parent-id="${parentId}"]`
                    )
                );
                if (existingSubs.length) {
                    // если они есть — беру последнюю
                    lastInserted = existingSubs[existingSubs.length - 1];
                } else {
                    // иначе — lastInserted остаётся mainRow (то есть вставим сразу после него)
                    lastInserted = mainRow;
                }
            }
            
            // 5) Создаём sub-строку опции и вставляем сразу после lastInserted
            const optSub = createOptionSubRow(optionRow, parentQty, mainRow);
            lastInserted.insertAdjacentElement('afterend', optSub);
            lastInserted = optSub;
            
            // 6) Обновляем расчёт именно для этой mainRow
            recalcRow(mainRow);
        });
    }
    
    // Добавление строки в таблицу опций
    function addNewOptionRow(optionData) {
        const tbody = document.getElementById('calculationBodyOption');
        const row = document.createElement('tr');
        row.dataset.optionType = optionData.option_type || '';
        row.dataset.optionId = optionData.option_id || '';
        const price = parseFloat(optionData.price) || 0;
        // Здесь можно формировать строку в зависимости от типа опции
        if (optionData.option_type === 'functional') {
            if (optionData.includeInPrice) {
                row.innerHTML = `
                <td>${optionData.parameter_text}</td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="number" class="form-control form-control-sm price-input"
                           value="${price.toFixed(2)}" step="0.01" min="0" disabled
                           style="background-color: #e9ecef;"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            } else {
                row.innerHTML = `
                <td>${optionData.parameter_text}</td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="number" class="form-control form-control-sm price-input"
                           value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            }
        } else if (optionData.option_type === 'work') {
            if (optionData.includeInPrice) {
                row.innerHTML = `
                <td>${optionData.work_type_text}</td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="number" class="form-control form-control-sm price-input"
                           value="${price.toFixed(2)}" step="0.01" min="0" disabled
                           style="background-color: #e9ecef;"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            } else {
                row.innerHTML = `
                <td>${optionData.work_type_text}</td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            }
        } else if (optionData.option_type === 'delivery') {
            if (optionData.includeInPrice) {
                row.innerHTML = `
                <td>Доставка (${optionData.delivery === 'yes' ? 'Есть' : 'Нет'})</td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="number" class="form-control form-control-sm price-input"
                           value="${price.toFixed(2)}" step="0.01" min="0" disabled
                           style="background-color: #e9ecef;"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            } else {
                row.innerHTML = `
                <td>Доставка (${optionData.delivery === 'yes' ? 'Есть' : 'Нет'})</td>
                <td><input type="checkbox" class="form-check-input" disabled></td>
                <td><input type="checkbox" class="form-check-input" disabled checked></td>
                <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><button type="button" class="btn btn-sm btn-outline-danger remove-option"><i class="fas fa-trash-alt"></i></button></td>
            `;
            }
        }
        tbody.appendChild(row);
        updateOptionsCount();
        updateOptionsSum();
    }
    
    $('.clear-options').on('click', clearOptionTable);
    
    function clearOptionTable() {
        Swal.fire({
            title: 'Очистить опции?',
            text: "Все опции, включая опции используемые в расчёте оборудования будут удалены.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33', // Red for danger
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Да, очистить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
                resetOptionTable();
            }
        });
    }
    
    function resetOptionTable() {
        // 1) Пробегаем по всем <tr> в таблице опций и собираем имена функциональных опций
        const functionalNames = Array.from(
            document.querySelectorAll('#calculationBodyOption tr')
        )
            .filter(optionRow => {
                // признаём functional, если во втором <td> стоит disabled+checked чекбокс
                return !!optionRow.querySelector(
                    'td:nth-child(2) input.form-check-input:checked[disabled]'
                );
            })
            .map(optionRow => {
                // из первого <td> берём текст (имя опции)
                return optionRow.querySelector('td:first-child').textContent.trim();
            });
        
        // 2) Для каждой найденной функциональной опции удаляем её подстроки в #calculationBody
        functionalNames.forEach(optionName => {
            // находим все td:first-child у sub-item-row.option-item, текст которых === optionName
            const rowsToDelete = Array.from(
                document.querySelectorAll(
                    `#calculationBody tr.sub-item-row.option-item td:first-child`
                )
            )
                .filter(td => td.textContent.trim() === optionName)
                .map(td => td.closest('tr'));
            
            // удаляем каждую sub-row и пересчитываем её родителя
            rowsToDelete.forEach(subRow => {
                const parentId = subRow.dataset.parentId;
                const parentMainRow = document.querySelector(
                    `#calculationBody tr.main-item-row[data-row-id="${parentId}"]`
                );
                subRow.remove();
                if (parentMainRow) {
                    recalcRow(parentMainRow);
                }
            });
        });
        
        // 3) Очищаем саму таблицу опций и обновляем счётчики/placeholder
        $('#calculationBodyOption').empty();
        updateOptionsCount();
        checkOptionPlaceholder();
        updateOptionsSum();
    }
    
    // Функция создания элемента placeholder для таблицы опций
    function createOptionPlaceholder() {
        const placeholder = document.createElement('div');
        placeholder.id = "calculationPlaceholderOption";
        placeholder.className = "d-flex align-items-center justify-content-center h-100";
        placeholder.innerHTML = `
        <div class="text-center text-muted p-4">
            <i class="fas fa-list-alt fa-2x mb-2"></i><br>
            Здесь будут опции, цена которых считается отдельно от оборудования.
        </div>
    `;
        return placeholder;
    }
    
    function checkOptionPlaceholder() {
        const placeholder = $('#calculationPlaceholderOption');
        const tbody = $('#calculationBodyOption');
        if (tbody.children('tr').length > 0) {
            placeholder.remove();
        } else {
            placeholder.remove();
            const $scrollable = tbody.closest('.scrollable-content');
            $scrollable.prepend(createOptionPlaceholder());
        }
    }
    
    // Обработчик удаления строк
    document.getElementById('calculationBodyOption').addEventListener('click', function (e) {
        if (!e.target.closest('.remove-option')) return;
        
        // 1) Находим <tr> с удаляемой опцией
        const optionRow = e.target.closest('tr');
        // 2) Извлекаем имя опции (первый <td>)
        const optionName = optionRow.querySelector('td:first-child').textContent.trim();
        
        // 3) Проверяем, functional ли эта опция:
        //    Functional в шаблоне всегда создаётся с
        //    <td>…</td>
        //    <td><input type="checkbox" disabled checked></td>
        //    то есть второй <input> “В цену” в состоянии checked и disabled
        const isFunctional = !!optionRow.querySelector(
            'td:nth-child(2) input.form-check-input:checked[disabled]'
        );
        
        // 4) Если это functional, удаляем все sub-item-row с таким именем
        if (isFunctional) {
            // Ищем в calculationBody все <tr.sub-item-row.option-item> с именем в первом <td>
            const rowsToDelete = Array.from(
                document.querySelectorAll(
                    `#calculationBody tr.sub-item-row.option-item td:first-child`
                )
            ).filter(td => td.textContent.trim() === optionName)
                .map(td => td.closest('tr'));
            
            // Для каждой такой sub-row удаляем и пересчитываем родителя
            rowsToDelete.forEach(subRow => {
                const parentId = subRow.dataset.parentId;
                const parentMainRow = document.querySelector(
                    `#calculationBody tr.main-item-row[data-row-id="${parentId}"]`
                );
                subRow.remove();
                if (parentMainRow) {
                    recalcRow(parentMainRow);
                }
            });
        }
        
        // 5) Удаляем саму строку опции и обновляем счётчик
        optionRow.remove();
        updateOptionsCount();
        checkOptionPlaceholder(); // если у вас есть placeholder logic
        updateOptionsSum();
    });
    
    document.getElementById('calculationBodyOption').addEventListener('input', function (e) {
        if (e.target.classList.contains('price-input')) {
            updateAllSubRows();
        }
    });
    
    function updateAllSubRows() {
        document.querySelectorAll('#calculationBody tr.main-item-row').forEach(mainRow => {
            const quantity = parseFloat(mainRow.querySelector('.device-quantity-input').value) || 1;
            const parentId = mainRow.dataset.rowId;
            
            document.querySelectorAll(`tr[data-parent-id="${parentId}"]`).forEach(subRow => {
                const subPrice = parseFloat(subRow.querySelector('.price-input').value) || 0;
                subRow.querySelector('.row-sum').textContent = (subPrice * quantity).toFixed(2);
            });
        });
        updateTotalSum();
    }
    
    // Функция обновления счетчика позиций (отображается в футере справа)
    function updateOptionsCount() {
        // Считаем количество строк <tr> в теле таблицы
        const count = document.querySelectorAll('#calculationBodyOption tr').length;
        
        // Находим <b id="positionsCounter">
        const counterElem = document.getElementById('optionsCounter');
        if (counterElem) {
            counterElem.textContent = count;
        }
    }
    
    function updateOptionsSum() {
        let sum = 0;
        
        document.querySelectorAll('#calculationBodyOption tr').forEach(optionRow => {
            // Находим чекбокс в третьем столбце (отдельно)
            const separateCheckbox = optionRow.querySelector('td:nth-child(3) input[type="checkbox"]');
            if (!separateCheckbox || !separateCheckbox.checked) {
                // Если чекбокс отсутствует или не отмечен, пропускаем строку
                return;
            }
            
            // Берём цену из четвертого столбца
            const raw = optionRow.querySelector('td:nth-child(4) .price-input').value;
            const val = parseFloat(raw) || 0;
            sum += val;
        });
        
        // Выводим сумму в элемент с id="optionsTotalSumCounter"
        const optionsSumElem = document.getElementById('optionsTotalSumCounter');
        if (optionsSumElem) {
            optionsSumElem.textContent = sum.toFixed(2);
        }
    }
    
    // Делегируем все input-события в таблице опций
    document.getElementById('calculationBodyOption').addEventListener('input', function (e) {
        const target = e.target;
        // Нас интересуют только поля price-input в строках опций
        if (!target.classList.contains('price-input')) return;
        
        // Пересчитываем сумму «отдельных» опций
        updateOptionsSum();
    });
    
    // ====== Конец блока для добавления опции в спецификацию ======
    
    // ====== Начало блока для работы с проектными коэффициентами ======
    
    const projectRatioMap = {};
    
    // Открыть модалку
    document.getElementById('btnProjectRatio').addEventListener('click', () => {
        fillProjectRatioModal();
        renderAppliedProjectRatio();
        new bootstrap.Modal(document.getElementById('projectRatioModal')).show();
    });
    
    function getObjectName(id) {
        return document
            .querySelector(`#calculationBody tr.group-object[data-object-id="${id}"]`)
            ?.dataset.objectName || '';
    }
    
    function getCategoryName(id) {
        return document
            .querySelector(`#calculationBody tr.group-category[data-category-id="${id}"]`)
            ?.dataset.categoryName || '';
    }
    
    function fillProjectRatioModal() {
        const objs = new Set(), cats = new Set();
        document.querySelectorAll('#calculationBody tr.main-item-row').forEach(r => {
            objs.add(r.dataset.objectId);
            cats.add(r.dataset.categoryId);
        });
        const objContainer = document.getElementById('ProjectRatioObjects');
        const catContainer = document.getElementById('ProjectRatioCategories');
        objContainer.innerHTML = '';
        catContainer.innerHTML = '';
        
        objs.forEach(id => {
            objContainer.insertAdjacentHTML('beforeend', `
                <div class="form-check">
                    <input class="form-check-input" type="checkbox" value="${id}" id="obj${id}">
                    <label class="form-check-label" for="obj${id}">${getObjectName(id)}</label>
                </div>`);
        });
        cats.forEach(id => {
            catContainer.insertAdjacentHTML('beforeend', `
            <div class="form-check">
                <input class="form-check-input" type="checkbox" value="${id}" id="cat${id}">
                <label class="form-check-label" for="cat${id}">${getCategoryName(id)}</label>
            </div>`);
        });
        
        bindProjectRatioCheckboxEvents();
        syncProjectRatioCheckboxStates();
    }
    
    function bindProjectRatioCheckboxEvents() {
        const objInputs = document.querySelectorAll('#ProjectRatioObjects input[type=checkbox]');
        const catInputs = document.querySelectorAll('#ProjectRatioCategories input[type=checkbox]');
        
        objInputs.forEach(checkbox =>
            checkbox.addEventListener('change', () => {
                // При каждом изменении объектов пересинхронизируем категории
                syncProjectRatioCheckboxStates();
            })
        );
        catInputs.forEach(checkbox =>
            checkbox.addEventListener('change', () => {
                // При изменении категорий — пересинхронизируем объекты
                syncProjectRatioCheckboxStates();
            })
        );
    }
    
    function syncProjectRatioCheckboxStates() {
        // 1. Сначала смотрим, какие объекты и категории выбраны
        const selectedObjs = Array.from(
            document.querySelectorAll('#ProjectRatioObjects input:checked')
        ).map(cb => cb.value);
        const selectedCats = Array.from(
            document.querySelectorAll('#ProjectRatioCategories input:checked')
        ).map(cb => cb.value);
        
        // 2. Собираем данные из расчётной таблицы
        const rows = Array.from(document.querySelectorAll('#calculationBody tr.main-item-row'));
        // построим мапу: objectId → Set(categories), и обратную: categoryId → Set(objects)
        const objToCats = {}, catToObjs = {};
        rows.forEach(r => {
            const obj = r.dataset.objectId;
            const cat = r.dataset.categoryId;
            objToCats[obj] = objToCats[obj] || new Set();
            objToCats[obj].add(cat);
            catToObjs[cat] = catToObjs[cat] || new Set();
            catToObjs[cat].add(obj);
        });
        
        // 3. Для каждого чекбокса объекта и категории определяем, надо ли его дизейблить
        document.querySelectorAll('#ProjectRatioObjects input[type=checkbox]')
            .forEach(cb => {
                const obj = cb.value;
                if (selectedCats.length === 0) {
                    // ни одной категории не выбрано ⇒ все объекты активны
                    cb.disabled = false;
                } else {
                    // если хоть одна категория выбрана, оставляем объекты, у которых в catToObjs[cat] встречается obj
                    const allowed = selectedCats.some(cat => catToObjs[cat]?.has(obj));
                    cb.disabled = !allowed;
                    // если он disabled и был чекнут — снять чек
                    if (cb.disabled && cb.checked) cb.checked = false;
                }
            });
        
        document.querySelectorAll('#ProjectRatioCategories input[type=checkbox]')
            .forEach(cb => {
                const cat = cb.value;
                if (selectedObjs.length === 0) {
                    // ни одного объекта не выбрано ⇒ все категории активны
                    cb.disabled = false;
                } else {
                    // иначе оставляем только те категории, у которых в objToCats[obj] встречается cat
                    const allowed = selectedObjs.some(obj => objToCats[obj]?.has(cat));
                    cb.disabled = !allowed;
                    if (cb.disabled && cb.checked) cb.checked = false;
                }
            });
    }
    
    // Применение коэффициента
    document.getElementById('saveProjectRatio').addEventListener('click', () => {
        const RatioPercent = parseFloat(document.getElementById('inputProjectRatio').value);
        const selObjs = Array.from(
            document.querySelectorAll('#ProjectRatioObjects input:checked')
        ).map(el => el.value);
        const selCats = Array.from(
            document.querySelectorAll('#ProjectRatioCategories input:checked')
        ).map(el => el.value);
        
        // Валидация
        if (!selObjs.length || !selCats.length) {
            alert('Нужно выбрать как минимум один объект и одну категорию устройства.');
            return;
        }
        if (isNaN(RatioPercent)) {
            alert('Введите корректный числовой коэффициент.');
            return;
        }
        
        // Применяем
        selObjs.forEach(objId => {
            selCats.forEach(catId => {
                const key = `${objId}:${catId}`;
                projectRatioMap[key] = RatioPercent;
                
                // Строки устройств
                document.querySelectorAll(
                    `#calculationBody tr.main-item-row[data-object-id="${objId}"][data-category-id="${catId}"]`
                ).forEach(row => {
                    row.dataset.projectRatio = RatioPercent;
                    const base = parseFloat(row.querySelector('.price-input').value) || 0;
                    const newVal = (base * (1 + RatioPercent / 100)).toFixed(2);
                    row.querySelector('.project-price-input').value = newVal;
                    recalcRow(row);
                });
                
                // Группа-объект
                const objGroupRow = document.querySelector(
                    `#calculationBody tr.group-object[data-object-id="${objId}"]`
                );
                if (objGroupRow) {
                    objGroupRow.dataset.projectRatio = RatioPercent;
                }
                
                // Группа-категория
                const catGroupRow = document.querySelector(
                    `#calculationBody tr.group-category[data-category-id="${catId}"]`
                );
                if (catGroupRow) {
                    catGroupRow.dataset.projectRatio = RatioPercent;
                }
            });
        });
        
        renderAppliedProjectRatio();
        updateTotalSum();
        bootstrap.Modal.getInstance(document.getElementById('projectRatioModal')).hide();
    });
    
    function renderAppliedProjectRatio() {
        const ul = document.getElementById('appliedProjectRatio');
        ul.innerHTML = '';
        Object.entries(projectRatioMap).forEach(([key, Ratio]) => {
            const [objId, catId] = key.split(':');
            const objName = getObjectName(objId);
            const catName = getCategoryName(catId);
            const li = document.createElement('li');
            li.className = 'list-group-item d-flex justify-content-between align-items-center';
            li.dataset.key = key;
            li.innerHTML = `
              <div>
                <strong>${objName}</strong> / <em>${catName}</em> → ${Ratio.toFixed(2)}%
              </div>
              <button type="button" class="btn btn-sm btn-outline-danger remove-ratio">&times;</button>
            `;
            ul.appendChild(li);
        });
        
        // Навешиваем обработчики на кнопки удаления
        ul.querySelectorAll('.remove-ratio').forEach(btn => {
            btn.addEventListener('click', () => {
                const li = btn.closest('li');
                const key = li.dataset.key;
                delete projectRatioMap[key];
                // Убираем data-project-ratio у всех строк этой группы
                const [objId, catId] = key.split(':');
                document.querySelectorAll(
                    `#calculationBody tr.main-item-row[data-object-id="${objId}"][data-category-id="${catId}"]`
                ).forEach(row => {
                    delete row.dataset.projectRatio;
                    // Пересчитаем в базис: сбросим project-price на price и recalc
                    const base = parseFloat(row.querySelector('.price-input').value) || 0;
                    row.querySelector('.project-price-input').value = base.toFixed(2);
                    recalcRow(row);
                });
                renderAppliedProjectRatio();
                updateTotalSum();
            });
        });
    }
    
    // ====== Конец блока для работы с проектными коэффициентами ======
    
    // ====== Начало блока для работы со скидочными коэффициентами ======
    
    const discountRatioMap = {};
    
    // Открыть модалку
    document.getElementById('btnDiscountRatio').addEventListener('click', () => {
        fillDiscountRatioModal();
        renderAppliedDiscountRatio();
        new bootstrap.Modal(document.getElementById('discountRatioModal')).show();
    });
    
    
    function fillDiscountRatioModal() {
        const objs = new Set(), cats = new Set();
        document.querySelectorAll('#calculationBody tr.main-item-row').forEach(r => {
            objs.add(r.dataset.objectId);
            cats.add(r.dataset.categoryId);
        });
        const objContainer = document.getElementById('DiscountRatioObjects');
        const catContainer = document.getElementById('DiscountRatioCategories');
        objContainer.innerHTML = '';
        catContainer.innerHTML = '';
        
        objs.forEach(id => {
            objContainer.insertAdjacentHTML('beforeend', `
                <div class="form-check">
                    <input class="form-check-input" type="checkbox" value="${id}" id="obj${id}">
                    <label class="form-check-label" for="obj${id}">${getObjectName(id)}</label>
                </div>`);
        });
        cats.forEach(id => {
            catContainer.insertAdjacentHTML('beforeend', `
            <div class="form-check">
                <input class="form-check-input" type="checkbox" value="${id}" id="cat${id}">
                <label class="form-check-label" for="cat${id}">${getCategoryName(id)}</label>
            </div>`);
        });
        bindDiscountRatioCheckboxEvents();
        syncDiscountRatioCheckboxStates();
    }
    
    function bindDiscountRatioCheckboxEvents() {
        const objInputs = document.querySelectorAll('#DiscountRatioObjects input[type=checkbox]');
        const catInputs = document.querySelectorAll('#DiscountRatioCategories input[type=checkbox]');
        
        objInputs.forEach(checkbox =>
            checkbox.addEventListener('change', () => {
                // При каждом изменении объектов пересинхронизируем категории
                syncDiscountRatioCheckboxStates();
            })
        );
        catInputs.forEach(checkbox =>
            checkbox.addEventListener('change', () => {
                // При изменении категорий — пересинхронизируем объекты
                syncDiscountRatioCheckboxStates();
            })
        );
    }
    
    function syncDiscountRatioCheckboxStates() {
        // 1. Сначала смотрим, какие объекты и категории выбраны
        const selectedObjs = Array.from(
            document.querySelectorAll('#DiscountRatioObjects input:checked')
        ).map(cb => cb.value);
        const selectedCats = Array.from(
            document.querySelectorAll('#DiscountRatioCategories input:checked')
        ).map(cb => cb.value);
        
        // 2. Собираем данные из расчётной таблицы
        const rows = Array.from(document.querySelectorAll('#calculationBody tr.main-item-row'));
        // построим мапу: objectId → Set(categories), и обратную: categoryId → Set(objects)
        const objToCats = {}, catToObjs = {};
        rows.forEach(r => {
            const obj = r.dataset.objectId;
            const cat = r.dataset.categoryId;
            objToCats[obj] = objToCats[obj] || new Set();
            objToCats[obj].add(cat);
            catToObjs[cat] = catToObjs[cat] || new Set();
            catToObjs[cat].add(obj);
        });
        
        // 3. Для каждого чекбокса объекта и категории определяем, надо ли его дизейблить
        document.querySelectorAll('#DiscountRatioObjects input[type=checkbox]')
            .forEach(cb => {
                const obj = cb.value;
                if (selectedCats.length === 0) {
                    // ни одной категории не выбрано ⇒ все объекты активны
                    cb.disabled = false;
                } else {
                    // если хоть одна категория выбрана, оставляем объекты, у которых в catToObjs[cat] встречается obj
                    const allowed = selectedCats.some(cat => catToObjs[cat]?.has(obj));
                    cb.disabled = !allowed;
                    // если он disabled и был чекнут — снять чек
                    if (cb.disabled && cb.checked) cb.checked = false;
                }
            });
        
        document.querySelectorAll('#DiscountRatioCategories input[type=checkbox]')
            .forEach(cb => {
                const cat = cb.value;
                if (selectedObjs.length === 0) {
                    // ни одного объекта не выбрано ⇒ все категории активны
                    cb.disabled = false;
                } else {
                    // иначе оставляем только те категории, у которых в objToCats[obj] встречается cat
                    const allowed = selectedObjs.some(obj => objToCats[obj]?.has(cat));
                    cb.disabled = !allowed;
                    if (cb.disabled && cb.checked) cb.checked = false;
                }
            });
    }
    
    // Применение коэффициента
    document.getElementById('saveDiscountRatio').addEventListener('click', () => {
        const DiscountRatioPercent = parseFloat(document.getElementById('inputDiscountRatio').value);
        const selDiscountObjs = Array.from(
            document.querySelectorAll('#DiscountRatioObjects input:checked')
        ).map(el => el.value);
        const selCats = Array.from(
            document.querySelectorAll('#DiscountRatioCategories input:checked')
        ).map(el => el.value);
        
        // Валидация
        if (!selDiscountObjs.length || !selCats.length) {
            alert('Нужно выбрать как минимум один объект и одну категорию устройства.');
            return;
        }
        if (isNaN(DiscountRatioPercent)) {
            alert('Введите корректный числовой коэффициент.');
            return;
        }
        
        // Применяем
        selDiscountObjs.forEach(objId => {
            selCats.forEach(catId => {
                const key = `${objId}:${catId}`;
                discountRatioMap[key] = DiscountRatioPercent;
                
                // Строки устройств
                document.querySelectorAll(
                    `#calculationBody tr.main-item-row[data-object-id="${objId}"][data-category-id="${catId}"]`
                ).forEach(row => {
                    row.dataset.discountRatio = DiscountRatioPercent;
                    const base = parseFloat(row.querySelector('.project-price-input').value) || 0;
                    const newVal = (base - (base * DiscountRatioPercent / 100)).toFixed(2);
                    row.querySelector('.discount-input').value = newVal;
                    recalcRow(row);
                });
                
                // Группа-объект
                const objGroupRow = document.querySelector(
                    `#calculationBody tr.group-object[data-object-id="${objId}"]`
                );
                if (objGroupRow) {
                    objGroupRow.dataset.discountRatio = DiscountRatioPercent;
                }
                
                // Группа-категория
                const catGroupRow = document.querySelector(
                    `#calculationBody tr.group-category[data-category-id="${catId}"]`
                );
                if (catGroupRow) {
                    catGroupRow.dataset.discountRatio = DiscountRatioPercent;
                }
            });
        });
        
        renderAppliedDiscountRatio();
        updateTotalSum();
        bootstrap.Modal.getInstance(document.getElementById('discountRatioModal')).hide();
    });
    
    function renderAppliedDiscountRatio() {
        const ul = document.getElementById('appliedDiscountRatio');
        ul.innerHTML = '';
        Object.entries(discountRatioMap).forEach(([key, Ratio]) => {
            const [objId, catId] = key.split(':');
            const objName = getObjectName(objId);
            const catName = getCategoryName(catId);
            const li = document.createElement('li');
            li.className = 'list-group-item d-flex justify-content-between align-items-center';
            li.dataset.key = key;
            li.innerHTML = `
              <div>
                <strong>${objName}</strong> / <em>${catName}</em> → ${Ratio.toFixed(2)}%
              </div>
              <button type="button" class="btn btn-sm btn-outline-danger remove-discount-ratio">&times;</button>
            `;
            ul.appendChild(li);
        });
        
        // Навешиваем обработчики на кнопки удаления
        ul.querySelectorAll('.remove-discount-ratio').forEach(btn => {
            btn.addEventListener('click', () => {
                const li = btn.closest('li');
                const key = li.dataset.key;
                delete discountRatioMap[key];
                // Убираем data-discount-ratio у всех строк этой группы
                const [objId, catId] = key.split(':');
                document.querySelectorAll(
                    `#calculationBody tr.main-item-row[data-object-id="${objId}"][data-category-id="${catId}"]`
                ).forEach(row => {
                    delete row.dataset.discountRatio;
                    // Пересчитаем в базис: сбросим discount-price на price и recalc
                    const base = parseFloat(row.querySelector('.price-input').value) || 0;
                    row.querySelector('.discount-input').value = base.toFixed(2);
                    recalcRow(row);
                });
                renderAppliedDiscountRatio();
                updateTotalSum();
            });
        });
    }
    
    // ====== Конец блока для работы со скидочными коэффициентами ======
    
    // ====== Начало блока для Сохранения спецификации ======
    
    document.getElementById('createSpecification').addEventListener('click', () => {

    });
    
    // ====== Конец блока для Сохранения спецификации ======
    
});