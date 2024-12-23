document.addEventListener('DOMContentLoaded', function() {
    // Создаем кнопку "Очистить форму"
    var clearButton = document.createElement('input');
    clearButton.type = 'button';
    clearButton.value = 'Очистить форму';
    clearButton.className = 'btn btn-warning form-control';

    // Создаем новый div для кнопки
    var clearButtonDiv = document.createElement('div');
    clearButtonDiv.className = 'form-group';
    clearButtonDiv.appendChild(clearButton);

    // Добавляем новый div в начало блока действий
    var actionBlock = document.querySelector('#jazzy-actions > div');
    if (actionBlock) {
        actionBlock.insertBefore(clearButtonDiv, actionBlock.firstChild);
    }

    // Обработчик клика по кнопке
    clearButton.addEventListener('click', function(e) {
        e.preventDefault();

        // Очищаем все поля формы, кроме select
        var formInputs = document.querySelectorAll('form input, form textarea');
        formInputs.forEach(function(input) {
            if (input.type !== 'button' && input.type !== 'submit' && input.type !== 'reset' && input.type !== 'hidden') {
                if (input.type === 'checkbox' || input.type === 'radio') {
                    input.checked = false;
                } else {
                    input.value = '';
                }
            }
        });

        // Обрабатываем select поля
        document.querySelectorAll('form select').forEach(function(select) {
            if (select.options.length > 0) {
                select.selectedIndex = 0;  // Выбираем первый элемент

                // Обновляем Select2, если он используется
                if (select.classList.contains('select2-hidden-accessible')) {
                    var firstOptionText = select.options[0].text;
                    var firstOptionValue = select.options[0].value;

                    // Если доступен глобальный объект django
                    if (typeof django !== 'undefined' && django.jQuery) {
                        django.jQuery(select).val(firstOptionValue).trigger('change');
                    }

                    // Если доступен глобальный объект Select2
                    if (typeof Select2 !== 'undefined') {
                        Select2(select).val(firstOptionValue).trigger('change');
                    }

                    // Обновляем визуальное представление
                    var selectSpan = select.nextElementSibling;
                    if (selectSpan && selectSpan.classList.contains('select2-container')) {
                        var selectSpanText = selectSpan.querySelector('.select2-selection__rendered');
                        if (selectSpanText) {
                            selectSpanText.textContent = firstOptionText;
                            selectSpanText.title = firstOptionText;
                        }
                    }
                }
            }
        });

        // Очищаем SessionStorage
        sessionStorage.clear();

        // Сбрасываем любые сообщения об ошибках
        document.querySelectorAll('.alert-danger, .errorlist').forEach(function(errorList) {
            errorList.remove();
        });

        // Опционально: прокрутка страницы вверх
        window.scrollTo(0, 0);
    });
});
