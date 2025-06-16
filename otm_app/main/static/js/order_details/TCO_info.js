document.addEventListener('DOMContentLoaded', function () {
    const tcoContent = document.getElementById('tco-content');
    const tcoNotFound = document.getElementById('tco-not-found');
    const tcoMainInfo = document.getElementById('tco-main-info');
    const tcoWasFound = document.getElementById('tco-was-found');
    const accordionTCO = document.getElementById('tco-accordion');
    
    // Обработчик клика по участнику запроса
    // Родительский элемент для делегирования событий
    const participantList = document.getElementById('participant-list');
    if (participantList) {
        // Обработчик события на родительский элемент
        participantList.addEventListener('click', function (event) {
            // Проверяем, был ли кликнут элемент с классом .tco-participant
            const button = event.target.closest('.tco-participant');
            if (button) {
                const pqId = button.getAttribute('data-pq-id');
                const orderNumber = button.getAttribute('data-order-id');
                
                
                // Настроим кнопку создания ТКП, чтобы передать туда атрибуты с id участника и номер заказа
                const createTcoButton = document.getElementById('create-tco');
                createTcoButton.setAttribute('data-selected-pq-id', pqId);
                createTcoButton.setAttribute('data-selected-order-number', orderNumber);
                
                // Настроим кнопку ещё создания ТКП, чтобы передать туда атрибуты с id участника и номер заказа
                const createTcoMoreButton = document.getElementById('create-tco-more');
                createTcoMoreButton.setAttribute('data-selected-pq-id', pqId);
                createTcoMoreButton.setAttribute('data-selected-order-number', orderNumber);
                
                // Снимаем активный класс с других кнопок
                document.querySelectorAll('.tco-participant').forEach(btn => {
                    btn.classList.remove('active', 'bg-secondary', 'text-white');
                    btn.style.borderColor = '';
                });
                
                // Добавляем активный класс для выбранной кнопки
                button.classList.add('active', 'bg-secondary', 'text-white');
                button.style.borderColor = 'transparent';
                
                // Загружаем данные ТКП для выбранного участника
                fetch(`/order/${orderNumber}/${pqId}/check_tco/`)
                    .then(response => response.json())
                    .then(data => {
                        const tcoContent = document.getElementById('tco-content');
                        const tcoNotFound = document.getElementById('tco-not-found');
                        const tcoMainInfo = document.getElementById('tco-main-info');
                        
                        tcoContent.style.display = 'none';
                        if (data.exists) {
                            tcoNotFound.style.display = 'none';
                            tcoWasFound.style.display = 'block';
                            tcoMainInfo.style.display = 'block';
                            updateTcoList(data.tco);
                        } else {
                            tcoNotFound.style.display = 'block';
                            tcoWasFound.style.display = 'none';
                            tcoMainInfo.style.display = 'none';
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        tcoContent.innerHTML = '<p class="text-danger">Ошибка при загрузке данных</p>';
                    });
            }
        });
    } else {
        console.error('#participant-list не найден в DOM.');
    }
    
    // Обработчик создания нового ТКП
    document.getElementById('create-tco').addEventListener('click', function () {
        const selectedPqId = this.getAttribute('data-selected-pq-id');
        const selectedOrderNumber = this.getAttribute('data-selected-order-number');
        console.log(selectedPqId, selectedOrderNumber);
        if (!selectedPqId || !selectedOrderNumber) {
            alert('Пожалуйста, выберите участника запроса');
            return;
        }
        fetch('create_tco', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify({
                order_number: selectedOrderNumber,
                pq_id: selectedPqId
            })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    fetch(`/order/${selectedOrderNumber}/${selectedPqId}/check_tco/`)
                        .then(response => response.json())
                        .then(data => {
                            if (data.exists) {
                                updateTcoList(data.tco);
                            }
                        })
                        .catch(error => {
                            console.error('Error:', error);
                            tcoContent.innerHTML = '<p class="text-danger">Ошибка при загрузке данных</p>';
                        });
                    tcoNotFound.style.display = 'none';
                    tcoWasFound.style.display = 'block';
                    tcoMainInfo.style.display = 'block';
                } else {
                    console.error('data:', data);
                    alert('1. Ошибка при создании ТКП');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('2. Ошибка при создании ТКП');
            });
    });
    
    // Обработчик создания нового ТКП по доп. кнопке
    document.getElementById('create-tco-more').addEventListener('click', function () {
        const selectedPqId = this.getAttribute('data-selected-pq-id');
        const selectedOrderNumber = this.getAttribute('data-selected-order-number');
        console.log(selectedPqId, selectedOrderNumber);
        if (!selectedPqId || !selectedOrderNumber) {
            alert('Пожалуйста, выберите участника запроса');
            return;
        }
        fetch('create_tco', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify({
                order_number: selectedOrderNumber,
                pq_id: selectedPqId
            })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    fetch(`/order/${selectedOrderNumber}/${selectedPqId}/check_tco/`)
                        .then(response => response.json())
                        .then(data => {
                            if (data.exists) {
                                updateTcoList(data.tco);
                            }
                        })
                        .catch(error => {
                            console.error('Error:', error);
                            tcoContent.innerHTML = '<p class="text-danger">Ошибка при загрузке данных</p>';
                        });
                    tcoNotFound.style.display = 'none';
                    tcoWasFound.style.display = 'block';
                    tcoMainInfo.style.display = 'block';
                } else {
                    console.error('data:', data);
                    alert('1. Ошибка при создании ТКП');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('2. Ошибка при создании ТКП');
            });
    });
    
    function updateTcoList(tcoList) {
        // Очищаем предыдущие данные
        accordionTCO.innerHTML = '';
        
        tcoList.forEach((tco, tcoIndex) => {
            const accordionId = `collapseTco${tcoIndex}`;
            const headerId = `headingTco${tcoIndex}`;
            
            // Формируем опции для выпадающего списка спецификаций
            let specOptionsHtml = '<option value="">-- Выберите спецификацию --</option>';
            tco.specifications.forEach((spec) => {
                specOptionsHtml += `
                <option value="${spec.id}" data-spec-id="${spec.id}">
                  ${spec.name}
                </option>`;
            });
            
            // Создаем аккордеон для текущего ТКП с селектом и контейнером для таблицы
            const accordionItem = `
            <div class="accordion-item border-1">
                <h2 class="accordion-header" id="${headerId}">
                    <button class="accordion-button collapsed py-3" type="button"
                            data-bs-toggle="collapse" data-bs-target="#${accordionId}"
                            aria-expanded="false" aria-controls="${accordionId}" data-tco-id="${tco.id}">
                        <div class="d-flex align-items-center w-100">
                            <div class="bg-secondary  bg-opacity-10 p-2 rounded-3 me-3">
                                <i class="fas fa-file-contract fs-5 text-secondary "></i>
                            </div>
                            <div class="flex-grow-1">
                                <div class="d-flex align-items-center gap-2 mb-1">
                                    <span class="fw-semibold">ТКП №${tco.offer_number || '0000'}</span>
                                    <span class="badge bg-${tco.status_info.color} bg-opacity-10 text-${tco.status_info.color} fs-6"
                                          data-bs-toggle="tooltip"
                                          title="${tco.status_info.description}">
                                        <i class="fas ${tco.status_info.icon} me-1"></i>
                                        ${tco.status_display || 'Черновик'}
                                    </span>
                                </div>
                                <div class="text-muted small">
                                    <span>${moment(tco.created_at).format('DD.MM.YYYY')}</span>
                                    <span class="mx-2">•</span>
                                    <span>${tco.note || 'Без примечаний'}</span>
                                </div>
                            </div>
                        </div>
                    </button>
                </h2>
                
                <div id="${accordionId}" class="accordion-collapse collapse"
                     aria-labelledby="${headerId}" data-bs-parent="#accordionTCO">
                    <div class="accordion-body pt-0">
                    
                        <!--<div class="text-end my-2">
                            <div class="small text-muted mt-1">
                                Выберите действие для коммерческого предложения:
                            </div>
                             <div class="btn-group" role="group" aria-label="Действия с ТКП">
                                <button type="button" class="btn btn-sm btn-primary generate-tco-doc" data-tco-id="${tco.id}">
                                    <i class="fas fa-file-word me-1"></i> Скачать DOCX
                                </button>
                                <button type="button" class="btn btn-sm btn-secondary send-for-approval" data-tco-id="${tco.id}">
                                    <i class="fas fa-envelope me-1"></i> Отправить на согласование
                                </button>
                                <button type="button" class="btn btn-sm btn-secondary send-for-signing" data-tco-id="${tco.id}">
                                    <i class="fas fa-signature me-1"></i> Отправить подписание
                                </button>
                            </div>
                        </div> -->
                        
                        <!-- Основная информация -->
                        <div class="card border-1 shadow-sm mb-4" id="TCOmain-section">
                            <div class="card-header bg-transparent py-3 d-flex align-items-center">
                                <i class="fas fa-info-circle text-secondary me-2"></i>
                                <h5 class="mb-0 flex-grow-1">Основная информация</h5>
                                <button id="edit-mainInfo-tco"
                                        class="btn btn-sm btn-outline-secondary"
                                        data-action="edit" data-section="TCOmain">
                                    <i class="fas fa-edit me-1"></i> Изменить
                                </button>
                                <button id="save-mainInfo-tco"
                                        class="btn btn-sm btn-success me-2"
                                        data-action="save" data-section="TCOmain"
                                        style="display: none;">
                                    <i class="fas fa-check me-1"></i> Сохранить
                                </button>
                                <button id="cancel-mainInfo-tco"
                                        class="btn btn-sm btn-outline-danger"
                                        data-action="cancel" data-section="TCOmain"
                                        style="display: none;">
                                    <i class="fas fa-times"></i> Отмена
                                </button>
                            </div>
                            
                            <div class="card-body">
                                <div class="row g-3">
                                    <!-- Участник запроса -->
                                    <div class="col-12">
                                        <label class="form-label text-secondary small mb-1">Участник запроса</label>
                                        <div class="form-control-plaintext fw-medium">${tco.pq}</div>
                                    </div>
            
                                    <!-- Номер и дата -->
                                    <div class="col-md-6">
                                        <label class="form-label text-secondary small mb-1">Номер ТКП</label>
                                        <div class="input-group">
                                            <input type="text" class="form-control"
                                                   value="${tco.offer_number}"
                                                   data-field="offer_number"
                                                   readonly disabled>
                                        </div>
                                    </div>
                                    
                                    <div class="col-md-6">
                                        <label class="form-label text-secondary small mb-1">Дата создания</label>
                                        <input type="date" class="form-control"
                                               value="${tco.created_at}"
                                               data-field="created_at"
                                               readonly disabled>
                                    </div>
            
                                    <!-- Срок действия -->
                                    <div class="col-md-6">
                                        <label class="form-label text-secondary small mb-1">
                                            Срок действия
                                            <i class="fas fa-info-circle ms-1"
                                               data-bs-toggle="tooltip"
                                               title="Срок действия предложения в днях"></i>
                                        </label>
                                        <div class="input-group">
                                            <input type="number" class="form-control"
                                                   value="${tco.expiration_days}"
                                                   data-field="expiration_days"
                                                   min="1" max="365"
                                                   readonly disabled>
                                            <span class="input-group-text">дней</span>
                                        </div>
                                    </div>
            
                                    <!-- Менеджер -->
                                    <div class="col-md-6">
                                        <label class="form-label text-secondary small mb-1">Ответственный менеджер</label>
                                        <div class="form-control-plaintext"
                                             data-field="manager"
                                             data-id="${tco.manager?.id || ''}">
                                            ${tco.manager ? (tco.manager.last_name + ' ' + tco.manager.first_name) : 'Не выбран'}
                                        </div>
                                    </div>
            
                                    <!-- Примечание -->
                                    <div class="col-12">
                                        <label class="form-label text-secondary small mb-1">Примечание</label>
                                        <textarea class="form-control"
                                                  data-field="note"
                                                  rows="2"
                                                  readonly disabled>${tco.note}</textarea>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Спецификации -->
                        <div class="card border-1 shadow-sm mb-4">
                            <div class="card-header bg-transparent py-3 d-flex align-items-center">
                                <i class="fas fa-boxes text-secondary me-2"></i>
                                <button class="btn btn-sm btn-primary mx-2"
                                        data-bs-toggle="modal"
                                        data-bs-target="#addNewSpecificationToTCOModal"
                                        data-tco-id="${tco.id}">
                                    <i class="fas fa-plus"></i>
                                </button>
                                <h5 class="mb-0 flex-grow-1">Спецификация оборудования</h5>
                            </div>
                            
                            <div class="card-body">
                                <div class="mb-3">
                                    <div class="input-group">
                                        <select class="form-select"
                                                id="specSelect_${tcoIndex}"
                                                data-tco-id="${tco.id}"
                                                aria-label="Выбор спецификации">
                                            ${specOptionsHtml}
                                        </select>
                                        <button class="btn btn-outline-secondary"
                                                type="button"
                                                data-bs-toggle="tooltip"
                                                title="Обновить список">
                                            <i class="fas fa-sync-alt"></i>
                                        </button>
                                    </div>
                                </div>
                                
                                <div id="specTableContainer_${tcoIndex}">
                                    <!-- Здесь будет отображаться таблица выбранной спецификации -->
                                </div>
                            </div>
                        </div>
            
                        <!-- Условия оплаты -->
                        <div class="card border-1 shadow-sm mb-4" id="payment-section">
                            <div class="card-header bg-transparent py-3 d-flex align-items-center">
                                <i class="fas fa-solid fa-percent text-secondary me-2"></i>
                                <h5 class="mb-0 flex-grow-1">Условия оплаты</h5>
                                <button class="btn btn-sm btn-outline-secondary"
                                        data-action="edit" data-section="payment">
                                    <i class="fas fa-edit me-1"></i>Изменить
                                </button>
                                <button class="btn btn-sm btn-success me-2"
                                        data-action="save" data-section="payment"
                                        style="display: none;">
                                    <i class="fas fa-check me-1"></i>Сохранить
                                </button>
                                <button class="btn btn-sm btn-outline-danger"
                                        data-action="cancel" data-section="payment"
                                        style="display: none;">
                                    <i class="fas fa-times"></i>Отмена
                                </button>
                            </div>
                            
                            <div class="card-body">
                                <div class="row g-3">
                                    <!-- Контент условий оплаты -->
                                    <div class="col-12 text-center text-muted py-3">
                                        <div class="row g-3">
                                            <!-- НДС -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Ставка НДС</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.tax_rate}"
                                                           data-field="tax_rate"
                                                           min="0" max="100"
                                                           readonly disabled>
                                                    <span class="input-group-text">%</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Аванс -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Аванс</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.spec_advance}"
                                                           data-field="spec_advance"
                                                           min="0" max="100"
                                                           readonly disabled>
                                                    <span class="input-group-text">%</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Промежуточная оплата -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Промежуточная оплата</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.spec_intermediate_payment}"
                                                           data-field="spec_intermediate_payment"
                                                           min="0" max="100"
                                                           readonly disabled>
                                                    <span class="input-group-text">%</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Постоплата -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Постоплата</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.spec_post_payment}"
                                                           data-field="spec_post_payment"
                                                           min="0" max="100"
                                                           readonly disabled>
                                                    <span class="input-group-text">%</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Срок оплаты -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Срок оплаты</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.spec_payment_deadline_days}"
                                                           data-field="spec_payment_deadline_days"
                                                           min="0"
                                                           readonly disabled>
                                                    <span class="input-group-text">дней</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Срок изготовления -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Срок изготовления</label>
                                                <div class="input-group">
                                                    <input type="number" class="form-control"
                                                           value="${tco.spec_production_time}"
                                                           data-field="spec_production_time"
                                                           min="0"
                                                           readonly disabled>
                                                    <span class="input-group-text">дней</span>
                                                </div>
                                            </div>
                                        
                                            <!-- Работы -->
                                            <div class="col-12">
                                                <label class="form-label text-secondary small mb-1">Работы</label>
                                                <div class="form-control-plaintext"
                                                     data-field="spec_works"
                                                     data-ids="${tco.spec_works.map(work => work.id).join(',')}">
                                                    ${tco.spec_works.map(work => work.TypeOfWork).join(', ') || 'Не указано'}
                                                </div>
                                            </div>
                                        
                                            <!-- Доставка -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Доставка</label>
                                                <div class="form-control-plaintext"
                                                     data-field="delivery"
                                                     data-id="${tco.delivery}">
                                                    ${tco.delivery === 'Y' ? 'Есть доставка' : 'Без доставки'}
                                                </div>
                                            </div>
                                        
                                            <!-- Город доставки -->
                                            <div class="col-md-6">
                                                <label class="form-label text-secondary small mb-1">Город доставки</label>
                                                <div class="form-control-plaintext"
                                                     data-field="delivery_city"
                                                     data-id="${tco.delivery_city?.id || ''}">
                                                    ${tco.delivery_city?.city || 'Не указан'}
                                                </div>
                                            </div>
                                        
                                            <!-- Дополнительные условия -->
                                            <div class="col-12">
                                                <label class="form-label text-secondary small mb-1">Дополнительные условия</label>
                                                <textarea class="form-control"
                                                          data-field="additional_conditions"
                                                          rows="2"
                                                          readonly disabled>${tco.additional_conditions || ''}</textarea>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
            
                    </div>
                </div>
            </div>
        `;
            
            
            // Добавляем аккордеон в контейнер
            accordionTCO.insertAdjacentHTML('beforeend', accordionItem);
            
            
            // Обработчик события изменения выбора спецификации
            document.querySelectorAll('[id^="specSelect_"]').forEach(select => {
                select.addEventListener('change', function () {
                    const tcoIndex = this.id.split('_')[1];
                    const container = document.getElementById(`specTableContainer_${tcoIndex}`);
                    container.innerHTML = '';
                    
                    // Получаем выбранную опцию
                    const opt = this.selectedOptions[0];
                    if (!opt || !opt.value) return;  // ничего не выбрано
                    
                    // Спец. ID и имя берём прямо из DOM
                    const specId = opt.dataset.specId;    // или opt.value
                    const specName = opt.textContent.trim();
                    
                    // Рендерим заголовок и таблицу
                    const tableId = `commercial_table_${tcoIndex}_${specId}`;
                    container.innerHTML = `
                      <h6 class="mt-3">Спецификация: ${specName}</h6>
                      <div class="table-responsive py-3">
                        <table id="${tableId}" class="table table-striped table-hover"
                               data-vat-rate="${opt.dataset.vatRate || 0}"
                               style="width:100%; table-layout: fixed; word-wrap: break-word; font-size: small">
                          <thead>
                            <tr>
                              <th style="width:3%">№</th>
                              <th style="width:45%">Наименование устройства</th>
                              <th style="width:9%">Кол-во</th>
                              <th style="width:15%">Цена за шт., руб.</th>
                              <th style="width:15%">Сумма, руб.</th>
                            </tr>
                          </thead>
                          <tbody></tbody>
                        </table>
                      </div>
                    `;
                    
                    // Инициализируем DataTable по реальному specId
                    initDataTable(tableId, specId);
                });
            });
            
        });
        
        document.querySelectorAll(".generate-tco-doc").forEach(button => {
            button.addEventListener("click", function () {
                let tcoId = this.getAttribute("data-tco-id");
                let url = `/tco/${tcoId}/doc/`;  // Формируем URL
                window.open(url, "_blank");  // Открываем ссылку
            });
        });
    }
    
    
    function initDataTable(tableId, specificationId) {
        const DatatableLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');
        const $table = $(`#${tableId}`);
        const vatRate = parseFloat($table.data('vat-rate')) || 0;
        $table.DataTable({
            ajax: {
                url: 'specification_data',
                type: 'GET',
                data: {
                    specification_id: specificationId
                }
            },
            columns: [
                {data: 'spec_index'},
                {data: 'full_name'},
                {data: 'count'},
                {data: 'price'},
                {data: 'total'},
            ],
            order: false,
            autoWidth: false,
            select: true,
            dom: 't',
            "aLengthMenu": [[10, 15, 25, 50, -1], [10, 15, 25, 50, "Все"]],
            "iDisplayLength": 10,
            language: {
                url: DatatableLang,
            },
            // При создании строки проверяем наличие флага is_object_header и изменяем верстку строки
            createdRow: function (row, data, dataIndex) {
                if (data.is_object_header) {
                    // Добавляем класс для оформления (можно настроить в CSS)
                    $(row).addClass('object-header');
                    // Удаляем все стандартные ячейки
                    $('td', row).remove();
                    // Создаем одну ячейку, которая будет занимать все колонки (у нас их 5)
                    $(row).append('<td colspan="5" class="bg-secondary text-white"><strong>' + data.full_name + '</strong></td>');
                }
            },
            drawCallback: function () {
                const api = this.api();
                // суммируем колонку total (индекс 4)
                const total = api
                    .column(4, {page: 'current'})
                    .data()
                    .reduce((sum, val) => sum + parseFloat(val || 0), 0);
                
                const vatAmount = total * vatRate / 100;
                const totalWithVat = total + vatAmount;
                
                // удаляем предыдущие итоговые строки, если есть
                $table.find('tbody tr.totals-row').remove();
                
                // добавляем новые
                $table.find('tbody')
                    .append(`
                  <tr class="totals-row">
                    <td colspan="4"><strong>Итого</strong></td>
                    <td><strong>${total.toFixed(2)}</strong></td>
                  </tr>
                  <tr class="totals-row">
                    <td colspan="4"><strong>НДС (${vatRate.toFixed(2)}%)</strong></td>
                    <td><strong>${vatAmount.toFixed(2)}</strong></td>
                  </tr>
                  <tr class="totals-row">
                    <td colspan="4"><strong>Итого с НДС</strong></td>
                    <td><strong>${totalWithVat.toFixed(2)}</strong></td>
                  </tr>
                `);
            }
        });
    }
    
});