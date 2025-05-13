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
                    '<button type="button" class="btn btn-primary btn-sm mt-2 create-new-pq">Добавить нового участника</button>'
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
        
        const searchTerm = $('.select2-search__field').val().trim();
        
        if (!searchTerm) {
            Swal.fire({
                icon: 'error',
                title: 'Ошибка',
                text: 'Пожалуйста, введите название для нового участника'
            });
            return;
        }
        
        // Запрос подтверждения через SweetAlert вместо стандартного confirm
        Swal.fire({
            title: `Создать нового участника "${searchTerm}"?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Да, создать',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) {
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
                            
                            tcoPqSelectForm.reset(); // Очистить форму
                            
                            editPqButton.style.display = 'block';
                            cancelPqButton.style.display = 'none';
                            
                            const participants = document.querySelectorAll('.tco-participant');
                            
                            participants.forEach(participant => {
                                const deleteBtn = participant.querySelector('#delete-pq');
                                if (deleteBtn) {
                                    deleteBtn.remove();
                                }
                            });
                            
                            // Создаем новую опцию для select2
                            const newOption = new Option(data.pq_name, data.pq_id, true, true);
                            $('#id_pq').append(newOption).trigger('change');
                            
                            // Автоматически отправляем форму для добавления участника к заказу
                            fetch('update_pq_from_order', {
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
                                        Swal.fire({
                                            icon: 'error',
                                            title: 'Ошибка',
                                            text: 'Ошибка при добавлении участника к заказу'
                                        });
                                    }
                                })
                                .catch(error => {
                                    console.error('Error:', error);
                                    Swal.fire({
                                        icon: 'error',
                                        title: 'Ошибка',
                                        text: 'Произошла ошибка при добавлении участника к заказу'
                                    });
                                });
                        } else {
                            console.error('Error:', data.error);
                            Swal.fire({
                                icon: 'error',
                                title: 'Ошибка',
                                text: 'Ошибка при создании нового участника'
                            });
                        }
                    })
                    .catch(error => {
                        console.error('Error:', error);
                        Swal.fire({
                            icon: 'error',
                            title: 'Ошибка',
                            text: 'Произошла ошибка'
                        });
                    });
            }
        });
    });
    
    const tcoPqSelectForm = document.getElementById('tco-pq-select');
    const participantList = document.getElementById('participant-list');
    
    const editPqButton = document.getElementById('edit-pq-main');
    const cancelPqButton = document.getElementById('cancel-pq-main');
    
    // Показать форму выбора участника
    editPqButton.addEventListener('click', function () {
        tcoPqSelectForm.style.display = 'block';
        editPqButton.style.display = 'none';
        cancelPqButton.style.display = 'block';
        
        const participants = document.querySelectorAll('.tco-participant');
        
        const infoButtons = document.querySelectorAll('.info-btn');
        
        // Скрываем кнопки info
        infoButtons.forEach(infoBtn => {
            infoBtn.style.display = 'none';
        });
        
        participants.forEach(participant => {
            const pqId = participant.getAttribute('data-pq-id');
            // Проверяем, есть ли уже кнопка delete-pq внутри участника
            if (!participant.querySelector('#delete-pq')) {
                // Создаем новую кнопку delete-pq
                const deleteBtn = document.createElement('a');
                deleteBtn.type = 'button';
                deleteBtn.id = 'delete-pq';
                deleteBtn.className = 'btn btn-sm btn-outline-danger';
                deleteBtn.style.position = 'absolute';
                deleteBtn.style.right = '10px';
                deleteBtn.style.top = '50%';
                deleteBtn.style.transform = 'translateY(-50%)';
                deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
    
                // Добавляем кнопку в текущего участника
                participant.appendChild(deleteBtn);
    
                // Добавляем обработчик для кнопки удаления
                deleteBtn.addEventListener('click', (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    Swal.fire({
                        title: 'Предупреждение',
                        text: 'Для данного участника могут быть уже созданы ТКП. Вы уверены, что хотите удалить?',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#3085d6',
                        cancelButtonColor: '#d33',
                        confirmButtonText: 'Да, удалить!',
                        cancelButtonText: 'Отмена'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            fetch('delete_pq_from_order', {
                                method: 'POST',
                                headers: {
                                    'X-CSRFToken': getCookie('csrftoken'),
                                    'Content-Type': 'application/json',
                                },
                                body: JSON.stringify({pq_id: pqId, order_number: orderNumber}),
                            })
                                .then(response => response.json())
                                .then(data => {
                                    if (data.success) {
                                        
                                        // Проверяем, является ли удаляемая кнопка активной
                                        if (participant.classList.contains('active')) {
                                            // Сбрасываем контент, связанный с активной кнопкой
                                            resetActiveContent();
                                        }
                                        
                                        participant.remove(); // Удаляем участника при нажатии на "удалить"
                                    } else {
                                        console.error('Error:', data.error);
                                        alert('Ошибка при добавлении участника. Участник уже добавлен');
                                    }
                                })
                                .catch(error => {
                                    console.error('Error:', error);
                                    alert('Произошла ошибка');
                                });
                        }
                    });
                    
                });
            }
        });
    });
    
    // Обработка отправки формы
    tcoPqSelectForm.addEventListener('submit', function (event) {
        event.preventDefault();
        
        // Получить выбранного участника запроса
        const formData = new FormData(tcoPqSelectForm);
        const selectedPq = formData.get('pq'); // Имя поля `pq` в форме
        
        // Если участник не выбран, вывести предупреждение с помощью SweetAlert и завершить выполнение
        if (!selectedPq) {
            Swal.fire({
                icon: 'warning',
                title: 'Внимание',
                text: 'Пожалуйста, выберите участника запроса.',
                showConfirmButton: false,
                timer: 2000
            });
            return;
        }
        
        // Отправить данные на сервер для сохранения
        fetch('update_pq_from_order', {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCookie('csrftoken'),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({pq_id: selectedPq, order_number: orderNumber}),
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
                    newButton.textContent = `${data.new_index}. ${data.pq_name}`;
                    // newButton.textContent = `${participantList.children.length + 1}. ${data.pq_name}`;
                    participantList.appendChild(newButton);
                    
                    // Очистить форму
                    tcoPqSelectForm.reset();
                    
                    editPqButton.style.display = 'block';
                    cancelPqButton.style.display = 'none';
                    
                    const participants = document.querySelectorAll('.tco-participant');
                    
                    participants.forEach(participant => {
                        const deleteBtn = participant.querySelector('#delete-pq');
                        if (deleteBtn) {
                            deleteBtn.remove();
                        }
                    });
                    
                    // Вывести сообщение об успешном добавлении через SweetAlert
                    Swal.fire({
                        icon: 'success',
                        title: 'Успех',
                        text: 'Участник успешно добавлен.',
                        showConfirmButton: false,
                        timer: 1000
                    });
                } else {
                    console.error('Error:', data.error);
                    // Вывести ошибку, если участник уже добавлен или другая ошибка
                    Swal.fire({
                        icon: 'error',
                        title: 'Ошибка',
                        text: data.message || 'Ошибка при добавлении участника. Участник уже добавлен',
                        showConfirmButton: false,
                        timer: 1000
                    });
                }
            })
            .catch(error => {
                console.error('Error:', error);
                Swal.fire({
                    icon: 'error',
                    title: 'Ошибка',
                    text: 'Произошла ошибка при выполнении запроса.',
                    showConfirmButton: false,
                    timer: 1000
                });
            });
    });
    
    // Обработка нажатия на кнопку "Отмена"
    cancelPqButton.addEventListener('click', function () {
        tcoPqSelectForm.style.display = 'none'; // Скрыть форму
        tcoPqSelectForm.reset(); // Очистить форму
        
        editPqButton.style.display = 'block';
        cancelPqButton.style.display = 'none';
        
        const participants = document.querySelectorAll('.tco-participant');
        
        participants.forEach(participant => {
            const deleteBtn = participant.querySelector('#delete-pq');
            if (deleteBtn) {
                deleteBtn.remove();
            }
        });
        
        const infoButtons = document.querySelectorAll('.info-btn');
        infoButtons.forEach(infoBtn => {
            infoBtn.style.display = 'block';
        });
    });
    
    // Функция сброса активного контента
    function resetActiveContent() {
        const accordionTCO = document.getElementById('tco-accordion');
        const tcoContent = document.getElementById('tco-content');
        const tcoNotFound = document.getElementById('tco-not-found');
        const tcoMainInfo = document.getElementById('tco-main-info');
        const tcoWasFound = document.getElementById('tco-was-found');
        const createTcoButton = document.getElementById('create-tco');
        const createTcoMoreButton = document.getElementById('create-tco-more');
        
        // Сбрасываем атрибуты кнопок создания ТКП
        createTcoButton.removeAttribute('data-selected-pq-id');
        createTcoButton.removeAttribute('data-selected-order-number');
        createTcoMoreButton.removeAttribute('data-selected-pq-id');
        createTcoMoreButton.removeAttribute('data-selected-order-number');
        
        // Очищаем предыдущие данные
        accordionTCO.innerHTML = '';
        console.log("очистили")
        
        // Скрываем контент и сбрасываем данные
        tcoContent.style.display = 'block';
        tcoNotFound.style.display = 'none';
        tcoMainInfo.style.display = 'none';
        tcoWasFound.style.display = 'none';
    }
});