function getAllChildren(parent) {
    const childrens = [];
    let currentNode = parent.nextElementSibling;

    while (currentNode && currentNode.dataset.level > parent.dataset.level) {
        childrens.push(currentNode);
        currentNode = currentNode.nextElementSibling;
    }
    return childrens;
}

// Функция для сброса всех чекбоксов
function resetCheckboxes() {
    const checkboxes = document.querySelectorAll('.action-select');
    checkboxes.forEach(function (checkbox) {
        checkbox.checked = false;
    });
}

// Функция для получения родительских элементов
function getParentRow(childRow) {
    const childLevel = parseInt(childRow.dataset.level, 10);
    let currentNode = childRow.previousElementSibling;

    while (currentNode && parseInt(currentNode.dataset.level, 10) >= childLevel) {
        currentNode = currentNode.previousElementSibling;
    }

    return currentNode; // Возвращаем родительскую строку
}

function updateCounter() {
    // Это встроенная функция Django, которая обновляет счетчик выделенных элементов
    const actionCheckboxes = document.querySelectorAll('.action-select');
    const selectedCount = document.querySelectorAll('.action-select:checked').length;
    const counter = document.querySelector('.action-counter');

    if (counter) {
        counter.textContent = `Выбрано ${selectedCount} объектов из ${actionCheckboxes.length}`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const table = document.querySelector('#result_list');

    table.addEventListener('change', function (event) {
        if (event.target.classList.contains('action-select')) {
            const checkbox = event.target;
            const row = checkbox.closest('tr');

            if (checkbox.checked) {
                // Если родительский элемент выделен, выделяем всех дочерних
                const childrenRows = getAllChildren(row, color = false);
                childrenRows.forEach(function (childRow) {
                    const childCheckbox = childRow.querySelector('.action-select');
                    if (childCheckbox) {
                        childCheckbox.checked = true;
                    }
                });
            } else {
                // Если родительский элемент снят, снимаем всех дочерних
                const childrenRows = getAllChildren(row, color = false);
                childrenRows.forEach(function (childRow) {
                    const childCheckbox = childRow.querySelector('.action-select');
                    if (childCheckbox) {
                        childCheckbox.checked = false;
                    }
                });

                // Проверяем и снимаем родительские элементы
                let parentRow = getParentRow(row);
                while (parentRow) {
                    const parentCheckbox = parentRow.querySelector('.action-select');
                    if (parentCheckbox) {
                        // Проверяем, если хотя бы один дочерний элемент не отмечен
                        const siblingsRows = getAllChildren(parentRow, false);
                        const allChildrenChecked = siblingsRows.every(function (siblingRow) {
                            const siblingCheckbox = siblingRow.querySelector('.action-select');
                            return siblingCheckbox && siblingCheckbox.checked;
                        });

                        // Снимаем флажок с родителя, если хотя бы один дочерний элемент не отмечен
                        if (!allChildrenChecked) {
                            parentCheckbox.checked = false;
                        }
                    }
                    // Переходим к следующему родителю
                    parentRow = getParentRow(parentRow);
                }
            }

            // Обновляем счетчик выделенных элементов
            updateCounter();
        }
    });

    // Добавляем обработку события "pageshow" для сброса чекбоксов при возврате на страницу
    window.addEventListener('pageshow', function () {
        resetCheckboxes();
        updateCounter();  // Обновляем счетчик выбранных элементов
    });

});
