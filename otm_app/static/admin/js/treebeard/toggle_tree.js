function addButton(text, domElement) {
    const div = document.createElement('div');
    const button = document.createElement('button');

    button.classList.add('toggle-tree-btn');
    button.type = 'button';
    button.textContent = text;

    div.appendChild(button);

    domElement.insertAdjacentElement("afterbegin", div)
}

document.addEventListener('DOMContentLoaded', () => {
    const table = document.querySelector('.table-striped');
    addButton('Toogle', table);

})