/**
 * TerminalSystem - пространство имён для модулей технической информации
 */
const TerminalSystem = {
    // Хранилище общих данных
    data: {
        csrfToken: null,
        orderUrl: null,
        orderLang: null,
        hasUnsavedChanges: false,
        areParametersCollapsed: false,
        popoverTimeout: null
    },

    // Инициализация всей системы
    init: function() {
        // Получаем основные данные
        this.data.csrfToken = document.querySelector('[name=csrfmiddlewaretoken]').value;
        this.data.orderUrl = document.getElementById('orderDetailDeviceDatatableDataUrl').getAttribute('data-url');
        this.data.orderLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');

        // Инициализируем модули
        this.DataTables.init();
        this.Modal.init();
        this.Parameters.init();

        // Инициализируем UI для взаимодействия между модулями
        this.initUI();

        // Инициализируем панель действий
        this.initFloatingActionBar();
    },

    // Инициализация общих UI элементов и обработчиков событий
    initUI: function() {
        // Кнопка для сворачивания/разворачивания всех параметров
        $('#toggleAllParameters').on('click', function() {
            const areCollapsed = TerminalSystem.data.areParametersCollapsed;

            if (areCollapsed) {
                // Раскрываем все группы
                $('.parameter-content').slideDown();
                $('.parameter-header .fas').removeClass('fa-chevron-right').addClass('fa-chevron-down');
                $(this).html('<i class="fas fa-chevron-up me-2"></i>Свернуть все');
            } else {
                // Сворачиваем все группы
                $('.parameter-content').slideUp();
                $('.parameter-header .fas').removeClass('fa-chevron-down').addClass('fa-chevron-right');
                $(this).html('<i class="fas fa-chevron-down me-2"></i>Развернуть все');
            }

            TerminalSystem.data.areParametersCollapsed = !areCollapsed;
        });

        // Общие обработчики для модулей
        $('#DeviceInfo-tab').on('show.bs.tab', function (e) {
            TerminalSystem.DataTables.getTable().ajax.url(TerminalSystem.data.orderUrl).load();
        });

        // Обновление размеров таблицы после разворачивания аккордеона
        $('#deviceTableCollapse').on('shown.bs.collapse', function () {
            TerminalSystem.DataTables.getTable().columns.adjust().draw();
            TerminalSystem.updateFloatingActionBar();
        });

        // Перехватываем попытку закрыть модальное окно при несохраненных изменениях
        $('#editTerminalModal').on('hide.bs.modal', function(e) {
            TerminalSystem.Modal.onModalHide(e);
        });

        // Сбрасываем флаг при открытии модального окна
        $('#editTerminalModal').on('show.bs.modal', function() {
            TerminalSystem.data.hasUnsavedChanges = false;
        });

        // Сброс ошибок и полей при закрытии модального окна
        $('#editTerminalModal').on('hidden.bs.modal', function () {
            TerminalSystem.Modal.onModalHidden();
        });
    },

    // Инициализация плавающей панели действий
    initFloatingActionBar: function() {
        const self = this;
        const $deviceTable = $('#device_table');
        const $floatingActionBar = $('#floatingActionBar');

        // Обработчик для чекбокса в заголовке таблицы
        $deviceTable.find('thead').on('change', '.header-checkbox', function () {
            const isChecked = $(this).is(':checked');
            $deviceTable.find('tbody .row-checkbox').prop('checked', isChecked);
            self.updateFloatingActionBar();
        });

        // Обработчик для чекбоксов в строках таблицы
        $deviceTable.find('tbody').on('change', '.row-checkbox', function () {
            const totalCheckboxes = $deviceTable.find('tbody .row-checkbox').length;
            const checkedCheckboxes = $deviceTable.find('tbody .row-checkbox:checked').length;
            $deviceTable.find('thead .header-checkbox').prop('checked', totalCheckboxes === checkedCheckboxes);
            self.updateFloatingActionBar();
        });

        // Обработчик для кнопки закрытия
        $('#closeActionBar').on('click', function () {
            $deviceTable.find('.row-checkbox, .header-checkbox').prop('checked', false);
            self.updateFloatingActionBar();
        });

        // Обработчики для остальных кнопок
        $('#moreActions').on('click', function () {
            console.log('Нажата кнопка "Ещё"');
        });

        $('#printSelected').on('click', function () {
            console.log('Нажата кнопка "Печать"');
        });

        $('#editSelected').on('click', function () {
            console.log('Нажата кнопка "Редактировать"');
            // Здесь можно добавить логику для редактирования выбранных элементов
        });

        $('#deleteSelected').on('click', function () {
            console.log('Нажата кнопка "Удалить"');
            // Здесь можно добавить логику для удаления выбранных элементов
        });

        // Обновление позиции при прокрутке
        $(window).on('scroll', function() {
            self.updateFloatingActionBar();
        });

        // Обновление при изменении размеров окна
        $(window).on('resize', function() {
            self.updateFloatingActionBar();
        });

        // Сбрасываем выбор при сворачивании/разворачивании аккордеона
        $('#deviceTableCollapse').on('hide.bs.collapse show.bs.collapse', function () {
            $deviceTable.find('.row-checkbox, .header-checkbox').prop('checked', false);
            self.updateFloatingActionBar();
        });
    },

    // Функция для обновления плавающей панели действий
    updateFloatingActionBar: function() {
        const $deviceTable = $('#device_table');
        const $floatingActionBar = $('#floatingActionBar');

        const selectedCount = $deviceTable.find('tbody .row-checkbox:checked').length;
        if (selectedCount > 0) {
            $('#selectedCount').text(selectedCount + ' выбрано');
            $floatingActionBar.fadeIn();

            // Позиционирование панели относительно таблицы
            const tableBottom = $deviceTable.offset().top + $deviceTable.outerHeight();
            const windowBottom = $(window).scrollTop() + $(window).height();
            const barTop = Math.min(tableBottom, windowBottom) - $floatingActionBar.outerHeight() - 20;

            $floatingActionBar.css({
                position: 'absolute',
                top: barTop,
                bottom: 'auto'
            });
        } else {
            $floatingActionBar.fadeOut();
        }
    },

    // Вспомогательные функции
    utils: {
        // Функция для создания и отображения toast-уведомления
        showToast: function(message, isSuccess = true) {
            const toastContainer = $('.toast-container');
            const toastId = 'toast-' + Date.now();
            const toastHTML = `
                <div id="${toastId}" class="toast" role="alert" aria-live="assertive" aria-atomic="true">
                    <div class="toast-header ${isSuccess ? 'bg-success' : 'bg-danger'} text-white">
                        <strong class="me-auto">${isSuccess ? 'Успешно' : 'Ошибка'}</strong>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Закрыть"></button>
                    </div>
                    <div class="toast-body">
                        ${message}
                    </div>
                </div>
            `;
            toastContainer.append(toastHTML);
            const toastElement = $(`#${toastId}`);
            const toast = new bootstrap.Toast(toastElement[0], {
                autohide: true,
                delay: 2500
            });
            toast.show();

            // Удаляем toast из DOM после того, как он исчезнет
            toastElement.on('hidden.bs.toast', function () {
                $(this).remove();
            });
        },

        // Функция для показа Popover с ошибкой
        showValidationPopover: function(selector, message) {
            // Удаляем существующий Popover, если он есть
            $(selector).popover('dispose');

            // Очищаем предыдущий таймер, если он существует
            if (TerminalSystem.data.popoverTimeout) {
                clearTimeout(TerminalSystem.data.popoverTimeout);
                TerminalSystem.data.popoverTimeout = null;
            }

            // Создаем Popover
            $(selector).popover({
                content: message,
                placement: 'top',
                trigger: 'manual',
                template: '<div class="popover bs-popover-right" role="tooltip"><div class="popover-arrow"></div><div class="popover-body text-danger"></div></div>'
            }).popover('show');

            // Скрываем Popover через 3 секунды
            TerminalSystem.data.popoverTimeout = setTimeout(function () {
                $(selector).popover('dispose');
                TerminalSystem.data.popoverTimeout = null;  // Обнуляем таймер после завершения
            }, 3000);
        }
    }
};

// Инициализация системы после загрузки документа
$(document).ready(function() {
    TerminalSystem.init();
});
