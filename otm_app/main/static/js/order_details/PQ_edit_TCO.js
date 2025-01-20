document.addEventListener('DOMContentLoaded', function () {
    const csrftoken = document.querySelector('[name=csrfmiddlewaretoken]').value;
    const orderNumber = document.getElementById('orderDetailOrderNumber').getAttribute('data-key');
    
    $('#id_pq').select2({
        theme: 'bootstrap-5',
        width: "100%",
        dropdownParent: $('#id_pq').parent(),
        placeholder: 'Выберите участника... ',
        minimumInputLength: 1,
        allowClear: true,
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
        language: {
            noResults: function (params) {
                // Создаем контейнер для кнопки создания
                const $container = $('<div>');
                $container.append(
                    '<div class="select2-no-results">Совпадений не найдено</div>' +
                    '<button type="button" class="btn btn-primary btn-sm mt-2 create-new-pq">Добавить в базу нового участника</button>'
                );
                return $container;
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
    
    // Обработчик для создания нового участника
    $(document).on('click', '.create-new-pq', function (e) {
        e.stopPropagation();
        const searchTerm = $('.select2-search__field').val();
        
        if (!searchTerm) {
            alert('Пожалуйста, введите название для нового участника');
            return;
        }
        
        if (confirm(`Создать нового участника "${searchTerm}"?`)) {
            // Отправляем запрос на создание нового участника
            fetch('/orders/add_pq', {
                method: 'POST',
                headers: {
                    'X-CSRFToken': getCookie('csrftoken'),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    pq_name: searchTerm,
                    order_number: orderNumber
                }),
            })
                
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // Создаем новую опцию для select2
                        const newOption = new Option(data.pq_name, data.pq_id, true, true);
                        $('#id_pq').append(newOption).trigger('change');
                        
                        // Автоматически отправляем форму для добавления участника к заказу
                        const formData = new FormData();
                        formData.append('pq', data.pq_id);
                        
                        fetch('update_pq', {
                            method: 'POST',
                            headers: {
                                'X-CSRFToken': getCookie('csrftoken'),
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                pq_id: data.pq_id,
                                order_number: orderNumber
                            }),
                        })
                            .then(response => response.json())
                            .then(data => {
                                if (data.success) {
                                    // Скрыть форму
                                    tcoPqSelectForm.style.display = 'none';
                                    
                                    // Добавить нового участника в список
                                    const newButton = document.createElement('button');
                                    newButton.type = 'button';
                                    newButton.className = 'list-group-item list-group-item-action tco-participant';
                                    newButton.setAttribute('data-pq-id', data.pq_id);
                                    newButton.setAttribute('data-order-id', data.order_number);
                                    newButton.textContent = `${participantList.children.length + 1}. ${data.pq_name}`;
                                    participantList.appendChild(newButton);
                                    
                                    // Очистить форму
                                    tcoPqSelectForm.reset();
                                } else {
                                    console.error('Error:', data.error);
                                    alert('Ошибка при добавлении участника к заказу');
                                }
                            });
                    } else {
                        console.error('Error:', data.error);
                        alert('Ошибка при создании нового участника');
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    alert('Произошла ошибка');
                });
        }
    });
    
    const addPqButton = document.getElementById('add-pq');
    const tcoPqSelectForm = document.getElementById('tco-pq-select');
    const participantList = document.getElementById('participant-list');
    const cancelPqButton = document.getElementById('cancel-pq');
    
    // Показать форму выбора участника
    addPqButton.addEventListener('click', function () {
        tcoPqSelectForm.style.display = 'block';
    });
    
    // Обработка отправки формы
    tcoPqSelectForm.addEventListener('submit', function (event) {
        event.preventDefault();
        
        // Получить выбранного участника запроса
        const formData = new FormData(tcoPqSelectForm);
        const selectedPq = formData.get('pq'); // Имя поля `pq` в форме
        console.log(selectedPq, orderNumber);
        
        // Отправить данные на сервер для сохранения
        fetch('update_pq', {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCookie('csrftoken'),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({pq_id: selectedPq, order_number: orderNumber}),
        })
            .then(response => response.json())
            .then(data => {
                console.log(data)
                if (data.success) {
                    // Скрыть форму
                    tcoPqSelectForm.style.display = 'none';
                    
                    // Добавить нового участника в список
                    const newButton = document.createElement('button');
                    newButton.type = 'button';
                    newButton.className = 'list-group-item list-group-item-action tco-participant';
                    newButton.setAttribute('data-pq-id', data.pq_id);
                    newButton.setAttribute('data-order-id', data.order_number);
                    newButton.textContent = `${participantList.children.length + 1}. ${data.pq_name}`;
                    participantList.appendChild(newButton);
                    
                    // Очистить форму
                    tcoPqSelectForm.reset();
                } else {
                    console.error('Error:', data.error);
                    alert('Ошибка при добавлении участника. Участник уже добавлен');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Произошла ошибка');
            });
    });
    // Обработка нажатия на кнопку "Отмена"
    cancelPqButton.addEventListener('click', function () {
        tcoPqSelectForm.style.display = 'none'; // Скрыть форму
        tcoPqSelectForm.reset(); // Очистить форму
    });
});