document.addEventListener('DOMContentLoaded', function() {
    // Получаем ID оригинального селекта
    const fieldTypeSelectId = 'id_field_type';
    const fieldTypeSelect = document.getElementById(fieldTypeSelectId);
    if (!fieldTypeSelect) {
        // Элемент не найден, вероятно мы не на странице формы
        return;  // Выходим из функции, не выполняя дальнейший код
    }

    // Получаем контейнер, который нужно показать/скрыть
    const selectParameterRow = document.querySelector('.field-select_parameter');
    if (!selectParameterRow) {
        // Если не нашли строку с параметром выбора, тоже выходим
        return;
    }

    // Обрабатываем изменения, учитывая особенности Select2
    function toggleSelectParameter(value) {
        if (value === 'select') {
            selectParameterRow.style.display = '';
        } else {
            selectParameterRow.style.display = 'none';

            // Очищаем значение, когда поле скрыто
            document.getElementById('id_select_parameter').value = '';

            // Если используется Select2, нужно также обновить его
            if ($.fn.select2) {
                $('#id_select_parameter').val(null).trigger('change');
            }
        }
    }

    // Инициализация при загрузке страницы - берем значение из нативного селекта
    toggleSelectParameter(fieldTypeSelect.value);

    // При использовании Select2 нужно подписаться на его события
    // Метод для Select2 версии 4.x
    $(document).on('select2:select', '#' + fieldTypeSelectId, function(e) {
        toggleSelectParameter(e.params.data.id);
    });

    // Для совместимости с любой версией Select2, также добавим слушатель на изменение нативного select
    fieldTypeSelect.addEventListener('change', function() {
        toggleSelectParameter(this.value);
    });
});
