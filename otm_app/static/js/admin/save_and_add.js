function saveAndAdd() {
    const form = document.querySelector('#parameter_form');
    const saveAndAddButton = document.querySelector('input[name="_addanother"]');
    const saveButton = document.querySelector('input[name="_save"]');
    const continueButton = document.querySelector('input[name="_continue"]');

    name="_save"

    if (saveAndAddButton) {
        saveAndAddButton.addEventListener('click', () => {
            const formData = new FormData(form);
            formData.forEach((value, key) => {
                sessionStorage.setItem(key, value); // Сохраняем все данные формы в sessionStorage
            });
        });
    }

    // При загрузке формы восстанавливаем значения из sessionStorage
    form.querySelectorAll('input, select, textarea').forEach(input => {
       if (sessionStorage.getItem(input.name)) {
           input.value = sessionStorage.getItem(input.name);
       }
    });

    // Очищаем sessionStorage при нажатии на другие кнопки
    const clearStorageOnClick = (button) => {
        if (button) {
            button.addEventListener('click', () => {
                sessionStorage.clear();
                console.log('SessionStorage очищен!')
            })
        }
    }

    // Добавляем обработчики для кнопок
    clearStorageOnClick(saveButton);
    clearStorageOnClick(continueButton);
}

document.addEventListener('DOMContentLoaded', saveAndAdd);
