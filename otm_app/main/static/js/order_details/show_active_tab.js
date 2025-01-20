// установка активной вкладки из объекта веб-хранилища типа localStorage или первой вкладки
const activeTab = localStorage.getItem('activeTab') || '#MainInfo';

// Отображение активной вкладки и обновление активного класса
const showActiveTab = () => {
    const tabs = document.querySelectorAll('.nav-link[data-bs-toggle="tab"]');
    tabs.forEach(tab => {
        const tabPane = document.querySelector(tab.getAttribute('data-bs-target'));
        if (tabPane) {
            if (tab.getAttribute('data-bs-target') === activeTab) {
                tab.classList.add('active');
                tabPane.classList.add('show', 'active');
            } else {
                tab.classList.remove('active');
                tabPane.classList.remove('show', 'active');
            }
        }
    });
};

// Сохраняем активную вкладку в локальном хранилище при нажатии на нее
const saveActiveTab = () => {
    const tabs = document.querySelectorAll('.nav-link[data-bs-toggle="tab"]');
    tabs.forEach(tab => {
        tab.addEventListener('click', function () {
            localStorage.setItem('activeTab', this.getAttribute('data-bs-target'));
        });
    });
};

// Вызов функции, чтобы отобразить активную вкладку и сохранить активную вкладку
document.addEventListener('DOMContentLoaded', function () {
    showActiveTab();
    saveActiveTab();
});