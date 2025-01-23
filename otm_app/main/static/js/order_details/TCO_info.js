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
        
        tcoList.forEach((tco, index) => {
            const accordionId = `collapseTco${index}`;
            const headerId = `headingTco${index}`;
            
            // Создаем аккордеон для текущего ТКП
            const accordionItem = `
                <div class="accordion-item">
                    <h2 class="accordion-header" id="${headerId}">
                        <button class="accordion-button" type="button" data-bs-toggle="collapse"
                                data-bs-target="#${accordionId}" aria-expanded="true" aria-controls="${accordionId}">
                            ТКП №${tco.offer_number || 'не указан'}
                        </button>
                    </h2>
                    <div id="${accordionId}" class="accordion-collapse collapse"
                         aria-labelledby="${headerId}" data-bs-parent="#accordionTCO">
                        <div class="accordion-body">
                            <div class="card-body">
                                <div class="mb-3 row">
                                    <label class="col-sm-3 col-form-label">Участник запроса:</label>
                                    <div class="col-sm-9">
                                        <input class="form-control" type="text" value="${tco.pq}" readonly disabled>
                                    </div>
                                </div>
                                <div class="mb-3 row">
                                    <label class="col-sm-3 col-form-label">Номер ТКП:</label>
                                    <div class="col-sm-4">
                                        <input class="form-control" type="text" value="${tco.offer_number}" readonly disabled>
                                    </div>
                                    <label class="col-sm-1 col-form-label">Версия:</label>
                                    <div class="col-sm-4">
                                        <input class="form-control" type="text" value="${tco.version}" readonly disabled>
                                    </div>
                                </div>
                                <div class="mb-3 row">
                                    <label class="col-sm-3 col-form-label">Дата:</label>
                                    <div class="col-sm-9">
                                        <input class="form-control" type="date" value="${tco.created_at}" readonly disabled>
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
                                <!-- Блок со списком спецификаций -->
                                <h5 class="mt-1 pb-3 pt-3 border-bottom">
                                    <button class="btn btn-sm btn-primary" data-bs-toggle="modal"
                                            data-bs-target="#addNewDeviceToOrder">
                                        <i class="fa-solid fa-plus"></i>
                                    </button>
                                    Спецификация оборудования
                                </h5>
                            </div>
                        </div>
                    </div>
                </div>`;
            
            // Добавляем аккордеон в контейнер
            accordionTCO.insertAdjacentHTML('beforeend', accordionItem);
        });
    }
    
});