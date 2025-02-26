document.addEventListener('DOMContentLoaded', function () {
    // WeakMap для хранения исходных значений обычных полей
    const originalValuesMap = new WeakMap();
    
    // Асинхронная функция для превращения специальных элементов в select с Select2
    async function transformFieldToSelect(field) {
        const fieldName = field.getAttribute('data-field');
        let select = document.createElement('select');
        select.className = 'form-select';
        select.style.minWidth = '200px';
        
        if (fieldName === 'spec_works') {
            // Множественный выбор для работ
            select.multiple = true;
            try {
                const response = await fetch('/get_tco_works/');
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                // Ожидается, что data – массив объектов { id, TypeOfWork }
                data.forEach(item => {
                    let opt = document.createElement('option');
                    // Приводим id к строке для корректного сравнения
                    opt.value = item.id.toString();
                    opt.text = item.TypeOfWork;
                    select.appendChild(opt);
                });
            } catch (error) {
                console.error('Error fetching works:', error);
            }
            // Вместо установки selected сразу, сохраняем их для последующего применения
            const initialIds = field.getAttribute('data-ids');
            if (initialIds) {
                const arr = initialIds.split(',').map(s => s.trim());
                // Сохраняем в data-атрибуте, чтобы установить значение после инициализации select2
                select.dataset.initialValues = JSON.stringify(arr);
            }
        } else if (fieldName === 'delivery') {
            // Фиксированные варианты для доставки
            const options = [
                {id: 'Y', text: 'Есть доставка'},
                {id: 'N', text: 'Без доставки'}
            ];
            options.forEach(option => {
                let opt = document.createElement('option');
                opt.value = option.id;
                opt.text = option.text;
                select.appendChild(opt);
            });
            const initialVal = field.getAttribute('data-id');
            if (initialVal) {
                select.value = initialVal;
            }
        } else if (fieldName === 'delivery_city') {
            let emptyOpt = document.createElement('option');
            emptyOpt.value = "";
            emptyOpt.text = "Не указан";
            select.appendChild(emptyOpt);
            try {
                const response = await fetch('/get_cities/');
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                // Ожидается, что data – массив объектов { id, city }
                data.forEach(item => {
                    let opt = document.createElement('option');
                    opt.value = item.id;
                    opt.text = item.city;
                    select.appendChild(opt);
                });
            } catch (error) {
                console.error('Error fetching cities:', error);
            }
            const initialVal = field.getAttribute('data-id');
            if (initialVal) {
                select.value = initialVal;
            } else {
                select.value = "";
            }
        } else if (fieldName === 'manager') {
            let emptyOpt = document.createElement('option');
            emptyOpt.value = "";
            emptyOpt.text = "Не выбран";
            select.appendChild(emptyOpt);
            try {
                const response = await fetch('/get_tco_manager/');
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                // Ожидается, что data – массив объектов { id, last_name, first_name }
                data.forEach(item => {
                    let opt = document.createElement('option');
                    opt.value = item.id;
                    opt.text = item.last_name + ' ' + item.first_name;
                    select.appendChild(opt);
                });
            } catch (error) {
                console.error('Error fetching cities:', error);
            }
            const initialVal = field.getAttribute('data-id');
            if (initialVal) {
                select.value = initialVal;
            } else {
                select.value = "";
            }
        }
        
        return select;
    }
    
    // Асинхронная функция для переключения режима редактирования для всех полей внутри блока
    async function setEditingState(blockContainer, editing, mode = 'save') {
        const fields = blockContainer.querySelectorAll('[data-field]');
        for (const field of fields) {
            const specialFields = ['spec_works', 'delivery', 'delivery_city', 'manager'];
            const fieldName = field.getAttribute('data-field');
            
            // Если поле tax_rate – обрабатываем отдельно
            if (fieldName === 'tax_rate') {
                if (editing) {
                    // Сохраняем исходное значение, если еще не сохранено
                    if (!field.dataset.originalText) {
                        field.dataset.originalText = field.value;
                    }
                    // Получаем родительский элемент с классом "input-group"
                    let inputGroup = field.closest('.input-group');
                    // Ищем уже существующий контейнер подсказок на уровне родителя input-group
                    let hintContainer = inputGroup.parentNode.querySelector('.tax-rate-hints');
                    if (!hintContainer) {
                        hintContainer = document.createElement('div');
                        hintContainer.className = 'tax-rate-hints';
                        hintContainer.style.marginTop = '5px';
                        
                        // Создаем текстовую подсказку
                        let textHint = document.createElement('div');
                        textHint.className = 'small text-muted mt-1';
                        textHint.textContent = 'можете выбрать типовую ставку:';
                        
                        // Создаем кнопку для значения "0,00"
                        let button0 = document.createElement('button');
                        button0.type = 'button';
                        button0.className = 'btn btn-sm btn-outline-secondary me-1';
                        button0.textContent = '0,00';
                        button0.addEventListener('click', () => {
                            field.value = "0.00";
                        });
                        
                        // Создаем кнопку для значения "20,00"
                        let button20 = document.createElement('button');
                        button20.type = 'button';
                        button20.className = 'btn btn-sm btn-outline-secondary';
                        button20.textContent = '20,00';
                        button20.addEventListener('click', () => {
                            field.value = "20.00";
                        });
                        
                        // Добавляем кнопки и текст в контейнер
                        hintContainer.appendChild(textHint);
                        hintContainer.appendChild(button0);
                        hintContainer.appendChild(button20);
                        
                        // Вставляем контейнер подсказок после input-group
                        inputGroup.parentNode.insertBefore(hintContainer, inputGroup.nextSibling);
                    }
                    // Разрешаем редактирование поля
                    field.removeAttribute('readonly');
                    field.disabled = false;
                } else {
                    // При отмене восстанавливаем исходное значение
                    if (mode === 'cancel') {
                        field.value = field.dataset.originalText || "";
                    }
                    // Удаляем блок подсказок, если он существует
                    let inputGroup = field.closest('.input-group');
                    let hintContainer = inputGroup.parentNode.querySelector('.tax-rate-hints');
                    if (hintContainer) {
                        hintContainer.remove();
                    }
                    // Делаем поле неактивным
                    field.setAttribute('readonly', 'readonly');
                    field.disabled = true;
                }
                continue; // Переходим к следующему полю
            }
            
            if (specialFields.includes(fieldName)) {
                if (editing) {
                    // Сохраняем исходный текст и data-значение, если еще не сохранено
                    if (!field.dataset.originalText) {
                        field.dataset.originalText = field.textContent.trim();
                    }
                    if (fieldName === 'spec_works') {
                        field.dataset.originalSpecial = field.getAttribute('data-ids') || '';
                    } else {
                        field.dataset.originalSpecial = field.getAttribute('data-id') || '';
                    }
                    
                    if (!field.dataset.transformed) {
                        const select = await transformFieldToSelect(field);
                        select.dataset.originalField = 'true';
                        // Скрываем оригинальный элемент
                        field.style.display = 'none';
                        // Вставляем select сразу после оригинального элемента
                        field.parentNode.insertBefore(select, field.nextSibling);
                        // Инициализируем Select2
                        $(select).select2({width: '100%'});
                        
                        // Если сохранены начальные значения – устанавливаем их
                        if (select.dataset.initialValues) {
                            const arr = JSON.parse(select.dataset.initialValues);
                            $(select).val(arr).trigger('change');
                        }
                        
                        field.dataset.transformed = 'true';
                    }
                } else {
                    // Выход из режима редактирования: удаляем select и обновляем оригинальный элемент
                    if (field.dataset.transformed) {
                        const select = field.parentNode.querySelector('select[data-original-field="true"]');
                        if (select) {
                            if (mode === 'cancel') {
                                // При отмене восстанавливаем исходные значения, сохраненные ранее
                                if (fieldName === 'spec_works') {
                                    field.textContent = field.dataset.originalText || 'Не указано';
                                    field.setAttribute('data-ids', field.dataset.originalSpecial);
                                } else {
                                    field.textContent = field.dataset.originalText || '';
                                    field.setAttribute('data-id', field.dataset.originalSpecial);
                                }
                            } else {
                                // При сохранении берем текущее значение из select
                                if (select.multiple) {
                                    const selectedOptions = Array.from(select.selectedOptions).map(opt => opt.text);
                                    field.textContent = selectedOptions.join(', ') || 'Не указано';
                                    field.setAttribute('data-ids', Array.from(select.selectedOptions).map(opt => opt.value).join(','));
                                } else {
                                    field.textContent = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
                                    field.setAttribute('data-id', select.value);
                                }
                            }
                            $(select).select2('destroy');
                            select.remove();
                        }
                        field.style.display = '';
                        delete field.dataset.transformed;
                    }
                }
            } else {
                // Остальные поля: если это input/textarea/select – переключаем readonly/disabled
                const tag = field.tagName.toUpperCase();
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
                    if (editing) {
                        field.removeAttribute('readonly');
                        field.disabled = false;
                    } else {
                        field.setAttribute('readonly', 'readonly');
                        field.disabled = true;
                    }
                } else {
                    // Для остальных – редактирование через contenteditable
                    if (editing) {
                        field.setAttribute('contenteditable', 'true');
                        field.style.border = '1px dashed #ccc';
                        field.style.padding = '2px';
                    } else {
                        field.removeAttribute('contenteditable');
                        field.style.border = 'none';
                        field.style.padding = '';
                    }
                }
            }
        }
    }
    
    // Функции для сохранения/восстановления исходных значений для обычных полей (не специальных)
    function saveOriginalValues(blockContainer) {
        const fields = blockContainer.querySelectorAll('[data-field]');
        const values = {};
        fields.forEach(field => {
            if (!['spec_works', 'delivery', 'delivery_city'].includes(field.getAttribute('data-field'))) {
                const tag = field.tagName.toUpperCase();
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
                    values[field.getAttribute('data-field')] = field.value;
                } else {
                    values[field.getAttribute('data-field')] = field.textContent.trim();
                }
            }
        });
        originalValuesMap.set(blockContainer, values);
    }
    
    function restoreOriginalValues(blockContainer) {
        const values = originalValuesMap.get(blockContainer);
        if (!values) return;
        const fields = blockContainer.querySelectorAll('[data-field]');
        fields.forEach(field => {
            if (!['spec_works', 'delivery', 'delivery_city', 'manager'].includes(field.getAttribute('data-field'))) {
                const key = field.getAttribute('data-field');
                if (values.hasOwnProperty(key)) {
                    const tag = field.tagName.toUpperCase();
                    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
                        field.value = values[key];
                    } else {
                        field.textContent = values[key];
                    }
                }
            }
        });
    }
    
    // Обработка кликов по кнопкам (edit, save, cancel) в пределах одного аккордеона.
    // Обработчик объявлен как async, чтобы использовать await при переключении режима редактирования.
    document.addEventListener('click', async function (e) {
        const button = e.target.closest('button[data-action]');
        if (!button) return;
        const action = button.getAttribute('data-action'); // edit, save или cancel
        const section = button.getAttribute('data-section'); // например, "TCOmain" или "payment"
        const accordionItem = button.closest('.accordion-item');
        if (!accordionItem) return;
        
        // Определяем контейнер блока по data-section
        let targetSelector = '';
        if (section === 'TCOmain') {
            targetSelector = '#TCOmain-section';
        } else if (section === 'payment') {
            targetSelector = '#payment-section';
        } else {
            return;
        }
        
        const blockContainer = accordionItem.querySelector(targetSelector);
        if (!blockContainer) return;
        
        // Находим кнопки данного блока в пределах этого аккордеона
        const editBtn = accordionItem.querySelector(`button[data-action="edit"][data-section="${section}"]`);
        const saveBtn = accordionItem.querySelector(`button[data-action="save"][data-section="${section}"]`);
        const cancelBtn = accordionItem.querySelector(`button[data-action="cancel"][data-section="${section}"]`);
        
        if (action === 'edit') {
            // Сохраняем исходные значения обычных полей
            saveOriginalValues(blockContainer);
            // Включаем режим редактирования (асинхронно)
            await setEditingState(blockContainer, true);
            if (editBtn) editBtn.style.display = 'none';
            if (saveBtn) saveBtn.style.display = 'inline-block';
            if (cancelBtn) cancelBtn.style.display = 'inline-block';
        } else if (action === 'cancel') {
            // Восстанавливаем исходные значения обычных полей
            restoreOriginalValues(blockContainer);
            // Выключаем режим редактирования: специальные поля преобразуются обратно
            await setEditingState(blockContainer, false, 'cancel');
            if (editBtn) editBtn.style.display = 'inline-block';
            if (saveBtn) saveBtn.style.display = 'none';
            if (cancelBtn) cancelBtn.style.display = 'none';
        } else if (action === 'save') {
            let accordionButton = blockContainer.closest('.accordion-item')?.querySelector('.accordion-button');
            let tcoId = accordionButton?.dataset.tcoId;
            
            // По завершении «сохранения» выключаем режим редактирования
            await setEditingState(blockContainer, false);
            
            // Собираем данные из блока. Для обычных полей берём value или textContent.
            // Для специальных полей (spec_works, delivery, delivery_city, manager) используем data-атрибуты.
            let dataToSend = {};
            
            blockContainer.querySelectorAll('[data-field]').forEach(field => {
                const key = field.getAttribute('data-field');
                if (['spec_works', 'delivery', 'delivery_city', 'manager'].includes(key)) {
                    if (key === 'spec_works') {
                        dataToSend[key] = field.getAttribute('data-ids') || '';
                    } else {
                        dataToSend[key] = field.getAttribute('data-id') || '';
                    }
                } else {
                    // Если поле является input, textarea или select – берём value, иначе textContent
                    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(field.tagName)) {
                        dataToSend[key] = field.value;
                    } else {
                        dataToSend[key] = field.textContent.trim();
                    }
                }
            });
            
            // Добавляем ID ТКП в данные
            dataToSend['tco_id'] = tcoId;
            
            // Отправляем данные на сервер через fetch
            fetch(`/update-tco/${tcoId}/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken')
                },
                body: JSON.stringify(dataToSend)
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire(
                            'Сохранено!',
                            'Данные успешно обновлены!',
                            'success'
                        );
                        originalValuesMap.delete(blockContainer);
                        if (editBtn) editBtn.style.display = 'inline-block';
                        if (saveBtn) saveBtn.style.display = 'none';
                        if (cancelBtn) cancelBtn.style.display = 'none';
                    } else {
                        setEditingState(blockContainer, true);
                        Swal.fire({
                            icon: 'error',
                            title: 'Ошибка',
                            text: data.error,
                        });
                    }
                })
                .catch(error => {
                    console.error('Ошибка при обновлении:', error);
                    Swal.fire({
                            icon: 'error',
                            title: 'Ошибка',
                            text: error,
                        });
                });
            
        }
    });
});