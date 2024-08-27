function getDataset(table) {
    const rows = table.querySelectorAll('tr');
    for (let i = 0; i < rows.length; i++) {
        const tr = rows[i];
        const level = tr.getAttribute('level');
        const parent = tr.getAttribute('parent');
        tr.dataset.level = level;
        tr.dataset.parent = parent;
    }
}

function getAllChildren(parent) {
    const childrens = [];
    let currentNode = parent.nextElementSibling;

    while (currentNode && currentNode.dataset.level > parent.dataset.level) {
        currentNode.style.background = '#FFFFFF';
        childrens.push(currentNode);
        currentNode = currentNode.nextElementSibling;
    }
    return childrens;
}

function addToggleIndicators(table) {
    getDataset(table);

    const rows = table.querySelectorAll('tr[data-level="1"]');
    rows.forEach(row => {
        const childrens = getAllChildren(row);
        row.style.background = 'rgba(0,0,0,.05)';

        if (childrens.length === 0) return;

        row._childrens = childrens; // Сохраняем дочерние элементы прямо в объекте строки

        const indicator = document.createElement('img');
        indicator.classList.add('toggle-indicator');
        indicator.src = '/static/svg/arrow-drop-down-big-svgrepo-com.svg';  // Путь к SVG
        indicator.style.transform = 'rotate(180deg)'; // Начальная позиция (раскрытое состояние)

        const fieldName = row.querySelector('.field-name');
        fieldName.insertAdjacentElement('beforeend', indicator);
        row._indicator = indicator;

        // Изначально дочерние элементы раскрыты
        childrens.forEach(child => {
            child.classList.add('child-row');
        });
    })
}

function toggleSubtree(row) {
    const childrens = row._childrens || [];
    if (!childrens) return;

    const indicator = row._indicator;
    const isCollapsed = indicator.style.transform === 'rotate(0deg)'; // Если стрелка вверх, значит поддерево скрыто
    indicator.style.transform = isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)';  // Меняем ориентацию стрелки

    childrens.forEach(child => {
        if (isCollapsed) {
            child.classList.remove('collapsed');
            setTimeout(() => {
                child.classList.remove('hidden');
            }, 300);  // Задержка должна совпадать с временем анимации CSS
        } else {
            child.classList.add('collapsed');
            setTimeout(() => {
                child.classList.add('hidden');
            }, 300);  // Задержка должна совпадать с временем анимации CSS
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const table = document.querySelector('#result_list');
    addToggleIndicators(table);

    table.addEventListener('mousedown', event => {
        // Проверяем, что клик был на элементе с классом .toggle-indicator или внутри .field-name, но не на ссылке
        if (event.target.classList.contains('toggle-indicator') ||
            (event.target.classList.contains('field-name') && event.target.tagName !== 'A')) {
            event.preventDefault(); // Предотвращает выделение текста при быстром клике
        }
    });

    table.addEventListener('click', event => {
        if (event.target.classList.contains('toggle-indicator') ||
            (event.target.classList.contains('field-name') && event.target.tagName !== 'A')) {
            const row = event.target.closest('tr');
            toggleSubtree(row);
        }
    });
});

