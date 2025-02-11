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
        console.log("tcoList", tcoList);
        // Очищаем предыдущие данные
        accordionTCO.innerHTML = '';
        
        tcoList.forEach((tco, tcoIndex) => {
            const accordionId = `collapseTco${tcoIndex}`;
            const headerId = `headingTco${tcoIndex}`;
            
            // Формируем опции для выпадающего списка спецификаций
            let specOptionsHtml = '<option value="">-- Выберите спецификацию --</option>';
            tco.specifications.forEach((spec, specIndex) => {
                specOptionsHtml += `<option value="${specIndex}">${spec.name}</option>`;
            });
            
            // Создаем аккордеон для текущего ТКП с селектом и контейнером для таблицы
            const accordionItem = `
            <div class="accordion-item">
                <h2 class="accordion-header" id="${headerId}">
                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse"
                            data-bs-target="#${accordionId}" aria-expanded="false" aria-controls="${accordionId}">
                        <b>ТКП №${tco.offer_number || 'не указан'} от ${moment(tco.created_at, 'YYYY-MM-DD').format('DD.MM.YYYY')}. Примечание: ${tco.note}</b>
                    </button>
                </h2>
                <div id="${accordionId}" class="accordion-collapse collapse"
                     aria-labelledby="${headerId}" data-bs-parent="#accordionTCO">
                    <div class="accordion-body">
                        <div class="card-body">
                            <div class="mb-3 row">
                                <label class="col-sm-3 col-form-label">Участник запроса:</label>
                                <div class="col-sm-9">
                                    <input class="form-control" type="text" value='${tco.pq}' readonly disabled>
                                </div>
                            </div>
                            <div class="mb-3 row">
                                <label class="col-sm-3 col-form-label">Номер ТКП:</label>
                                <div class="col-sm-4">
                                    <input class="form-control" type="text" value="${tco.offer_number}" readonly disabled>
                                </div>
                                <label class="col-sm-1 col-form-label">Дата:</label>
                                <div class="col-sm-4">
                                    <input class="form-control" type="date" value="${tco.created_at}" readonly disabled>
                                </div>
                            </div>
                            <div class="mb-3 row">
                                <label class="col-sm-3 col-form-label">Примечание:</label>
                                <div class="col-sm-9">
                                    <input class="form-control" type="text" value="${tco.note}" readonly disabled>
                                </div>
                            </div>
                            <div class="mb-3 row">
                                <label class="col-sm-3 col-form-label">Срок действия:</label>
                                <div class="col-sm-9">
                                    <input class="form-control" type="number" value="${tco.expiration_days}" readonly disabled>
                                </div>
                            </div>
                            <div class="mb-3 row">
                                <label class="col-sm-3 col-form-label">Менеджер:</label>
                                <div class="col-sm-9">
                                    <input class="form-control" type="text" value="${tco.manager}" readonly disabled>
                                </div>
                            </div>
                            <!-- Блок со списком спецификаций через выпадающий список -->
                            <h5 class="mt-1 pb-3 pt-3 border-bottom">
                                <button class="btn btn-sm btn-primary" data-bs-toggle="modal"
                                        data-bs-target="#addNewSpecificationToTCOModal">
                                    <i class="fa-solid fa-plus"></i>
                                </button>
                                Спецификация оборудования
                            </h5>
                            <div class="mb-3">
                                <label for="specSelect_${tcoIndex}" class="form-label">Выберите спецификацию:</label>
                                <select id="specSelect_${tcoIndex}" class="form-select">
                                    ${specOptionsHtml}
                                </select>
                            </div>
                            <div id="specTableContainer_${tcoIndex}">
                                <!-- Здесь будет отображаться таблица выбранной спецификации -->
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
            
            // Добавляем аккордеон в контейнер
            accordionTCO.insertAdjacentHTML('beforeend', accordionItem);
            
            // Обработчик события изменения выбора спецификации
            document.getElementById(`specSelect_${tcoIndex}`).addEventListener('change', function () {
                const selectedSpecIndex = this.value;
                const container = document.getElementById(`specTableContainer_${tcoIndex}`);
                container.innerHTML = ''; // Очищаем контейнер
                if (selectedSpecIndex === '') {
                    return; // Если ничего не выбрано, таблица не отображается
                }
                const spec = tco.specifications[selectedSpecIndex];
                const tableId = `commercial_table_${tcoIndex}_${selectedSpecIndex}`;
                container.innerHTML = `
                <h6 class="mt-3">Спецификация: ${spec.name}</h6>
                <div class="table-responsive py-3">
                    <table id="${tableId}" class="table table-striped table-hover"
                           style="width:100%; table-layout: fixed; word-wrap: break-word; font-size: small">
                        <thead class="table-dark table-primary">
                            <tr>
                                <th style="width: 3%">№</th>
                                <th style="width: 45%">Наименование устройства</th>
                                <th style="width: 9%">Количество</th>
                                <th style="width: 15%">Цена за шт., руб.</th>
                                <th style="width: 15%">Сумма, руб.</th>
                                <th style="width: 10%"></th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            `;
                // Инициализируем DataTable для выбранной спецификации
                initDataTable(tableId, spec.id);
            });
        });
    }

    
    function initDataTable(tableId, specificationId) {
        const DatatableLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');
        
        $(`#${tableId}`).DataTable({
            ajax: {
                url: 'specification_data',
                type: 'GET',
                data: {
                    specification_id: specificationId
                }
            },
            columns: [
                // {
                //    // Чекбокс – не нужен для строк-заголовков
                //    data: null,
                //    render: function (data, type, row) {
                //        if (row.is_object_header) {
                //            return '';
                //        }
                //        return '<div style="text-align: center;"><input type="checkbox" class="specification-device-checkbox" data-id="' + row.id + '"></div>';
                //    },
                //    orderable: false
                //},
                // {
                    // Порядковый номер – также не выводим для заголовков
                //     data: null,
                //     render: function (data, type, row, meta) {
                //         if (row.is_object_header) {
                //             return '';
                //         }
                //         return meta.row + 1;
                //     },
                //     orderable: false
                // },
                {data: 'spec_index'},
                // {data: 'id'},
                {data: 'full_name'},
                {data: 'count'},
                {data: 'price'},
                {data: 'total'},
                {
                    // Кнопки редактирования/удаления
                    data: null,
                    render: function (data, type, row) {
                        if (row.is_object_header) {
                            return '';
                        }
                        return '<div style="text-align: center;">' +
                            '<button class="btn btn-sm btn-outline-dark text-center me-2 edit-specification-device-btn" data-id="' + row.id + '" title="Редактировать"><i class="fas fa-edit"></i></button>' +
                            '<button class="btn btn-sm btn-outline-dark text-center delete-specification-device-btn" data-id="' + row.id + '" title="Удалить"><i class="fas fa-trash-alt"></i></button>' +
                            '</div>';
                    }
                }
            ],
            order: false,
            autoWidth: false,
            select: true,
            dom: 'lfrtip',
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
                    // Создаем одну ячейку, которая будет занимать все колонки (у нас их 8)
                    $(row).append('<td colspan="8" class="bg-secondary text-white"><strong>' + data.full_name + '</strong></td>');
                }
            }
        });
    }
    
});