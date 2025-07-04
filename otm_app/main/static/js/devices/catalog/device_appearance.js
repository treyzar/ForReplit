/**
 * Модуль управления внешним видом терминала РЗА
 * Использует HTML/CSS Grid для визуализации компонентов
 */
const DeviceAppearanceManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    currentModification: null,
    appearanceData: null,
    isDragging: false,
    draggedComponent: null,

    // DOM элементы
    elements: {
        viewer: null,
        container: null,
        outline: null,
        outlineImage: null,
        grid: null,
        sizeInfo: null,
        tooltip: null,
        tooltipContent: null
    },

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            this.config = config;
            this.cacheElements();
            this.bindEvents();

            // console.log('✅ DeviceAppearanceManager инициализирован');
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceAppearanceManager:', error);
            return false;
        }
    },

    cacheElements: function() {
        this.elements = {
            viewer: document.getElementById('terminalViewer'),
            container: document.getElementById('terminalContainer'),
            outline: document.getElementById('terminalOutline'),
            outlineImage: document.getElementById('terminalOutlineImage'),
            grid: document.getElementById('componentsGrid'),
            sizeInfo: document.getElementById('terminalSizeInfo'),
            tooltip: document.getElementById('terminalTooltip'),
            tooltipContent: this.elements.tooltip?.querySelector('.tooltip-content'),
            resetBtn: document.getElementById('resetLayoutBtn'),
            saveBtn: document.getElementById('saveLayoutBtn')
        };
    },

    // =========================================================================
    // ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================================

    bindEvents: function() {
        // Переключение вкладок
        $(document).on('click', '.appearance-tab-btn:not(:disabled)', (e) => {
            const tab = $(e.currentTarget).data('tab');
            this.switchTab(tab);
        });

        // Кнопки управления
        if (this.elements.resetBtn) {
            this.elements.resetBtn.addEventListener('click', () => this.resetLayout());
        }

        if (this.elements.saveBtn) {
            this.elements.saveBtn.addEventListener('click', () => this.saveLayout());
        }

        // Обработка изменения размера окна
        window.addEventListener('resize', this.debounce(() => {
            if (this.appearanceData) {
                this.updateGridPosition();
            }
        }, 300));

        // Делегирование событий для компонентов
        if (this.elements.grid) {
            // Hover эффекты
            this.elements.grid.addEventListener('mouseenter', (e) => {
                if (e.target.classList.contains('terminal-component')) {
                    this.onComponentHover(e);
                }
            }, true);

            this.elements.grid.addEventListener('mouseleave', (e) => {
                if (e.target.classList.contains('terminal-component')) {
                    this.onComponentOut(e);
                }
            }, true);

            // Click события
            this.elements.grid.addEventListener('click', (e) => {
                const component = e.target.closest('.terminal-component');
                if (component) {
                    this.onComponentClick(e, component);
                }
            });
        }
    },

    // =========================================================================
    // УПРАВЛЕНИЕ СОСТОЯНИЕМ
    // =========================================================================

    showAppearanceCard: function(modification) {
        this.currentModification = modification;

        // Показываем карточку внешнего вида
        $('#appearanceCard').show();

        // Обновляем бейдж
        $('#appearance-badge').text(`${this.config.seriesName}.${modification.modCode}`);

        // Активируем вкладку "Вид сзади"
        this.switchTab('rear');

        // Загружаем данные
        this.loadAppearanceData();
    },

    hideAppearanceCard: function() {
        $('#appearanceCard').hide();
        this.currentModification = null;
        this.appearanceData = null;
        this.clearView();
    },

    switchTab: function(tabName) {
        // Обновляем активные вкладки
        $('.appearance-tab-btn').removeClass('active');
        $(`.appearance-tab-btn[data-tab="${tabName}"]`).addClass('active');

        $('.appearance-tab-content').removeClass('active');
        $(`#${tabName}ViewTab`).addClass('active');

        // Если переключились на "Вид сзади" и есть модификация
        if (tabName === 'rear' && this.currentModification) {
            this.loadAppearanceData();
        }
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ
    // =========================================================================

    loadAppearanceData: function() {
        if (!this.currentModification) {
            console.error('Нет активной модификации для загрузки внешнего вида');
            return;
        }

        this.showLoadingState();

        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/modifications/${this.currentModification.modId}/appearance/`;

        fetch(url)
            .then(response => response.json())
            .then(data => {
                this.hideLoadingState();

                if (data.success) {
                    this.appearanceData = data.data;
                    this.renderTerminalView();
                } else {
                    this.showError(data.error);
                }
            })
            .catch(error => {
                this.hideLoadingState();
                console.error('Ошибка загрузки данных внешнего вида:', error);
                this.showError('Ошибка загрузки данных внешнего вида');
            });
    },

    // =========================================================================
    // ОТОБРАЖЕНИЕ СОСТОЯНИЙ
    // =========================================================================

    showLoadingState: function() {
        $('#appearanceLoading').show();
        $('#appearanceError').hide();
        $('#terminalViewer').hide();
    },

    hideLoadingState: function() {
        $('#appearanceLoading').hide();
    },

    showError: function(message) {
        $('#appearanceError').show();
        $('#appearanceErrorText').text(message);
        $('#terminalViewer').hide();
    },

    showViewer: function() {
        $('#appearanceError').hide();
        $('#terminalViewer').show();
    },

    // =========================================================================
    // РЕНДЕРИНГ
    // =========================================================================

    renderTerminalView: function() {
        if (!this.appearanceData) return;

        this.showViewer();
        this.clearView();
        this.renderTerminalInfo();
        this.renderTerminalOutline();
        this.renderComponents();
        this.updateGridPosition();
    },

    renderTerminalInfo: function() {
        if (this.appearanceData && this.elements.sizeInfo) {
            const terminalInfo = this.appearanceData.terminal_info;
            this.elements.sizeInfo.textContent =
                `${terminalInfo.name} (${terminalInfo.slots} слотов, ${terminalInfo.width_mm}×${terminalInfo.height_mm}мм)`;
        }
    },

    renderTerminalOutline: function() {
        if (!this.appearanceData.outline || !this.elements.outlineImage) return;

        const outline = this.appearanceData.outline;
        this.elements.outlineImage.src = outline.image_url;
        this.elements.outlineImage.onload = () => {
            this.updateGridPosition();
        };
    },

    renderComponents: function() {
        if (!this.appearanceData.components || !this.appearanceData.layout || !this.elements.grid) {
            return;
        }

        const components = this.appearanceData.components;
        const layout = this.appearanceData.layout;
        const terminalInfo = this.appearanceData.terminal_info;

        // Устанавливаем количество колонок в grid
        this.elements.grid.style.gridTemplateColumns = `repeat(${terminalInfo.slots}, 1fr)`;

        // Очищаем grid
        this.elements.grid.innerHTML = '';

        // Добавляем компоненты
        Object.entries(layout.slots || {}).forEach(([slotNum, slotData]) => {
            const component = components.find(c => c.id === slotData.component_id);
            if (component) {
                this.renderComponent(component, parseInt(slotNum), slotData.slots_occupied);
            }
        });

        // Опционально: добавляем пустые слоты
        // this.renderEmptySlots(terminalInfo.slots, layout.slots);
    },

    renderComponent: function(component, slotNum, slotsOccupied = []) {
        const componentEl = document.createElement('div');
        componentEl.className = 'terminal-component';
        componentEl.dataset.componentId = component.id;
        componentEl.dataset.slot = slotNum;
        componentEl.dataset.slotsWidth = component.slots_width || slotsOccupied.length || 1;

        // Устанавливаем позицию в grid
        const slotsWidth = slotsOccupied.length || component.slots_width || 1;
        componentEl.style.position = 'absolute';
        componentEl.style.left = `${(offsetX * scaleX) + gridLeft}px`;
        componentEl.style.top  = `${(offsetY * scaleY) + gridTop}px`;
        componentEl.style.width  = `${component.widthMm * scaleX * 0.9}px`;   // 0.9 — ваш дополнительный scale
        componentEl.style.height = `${component.heightMm * scaleY * 0.9}px`;

        // Добавляем содержимое
        componentEl.innerHTML = `
            <div class="component-image-wrapper">
                <img src="${component.visual ? component.visual.image_url : ''}" 
                     alt="${component.name}"
                     class="component-image">
            </div>
            <div class="component-label">${this.truncateText(component.name, 20)}</div>
        `;

        // Добавляем состояния
        if (!component.is_active) {
            componentEl.classList.add('component-inactive');
        }

        this.elements.grid.appendChild(componentEl);
    },

    renderEmptySlots: function(totalSlots, occupiedSlots) {
        const occupied = new Set();
        Object.entries(occupiedSlots || {}).forEach(([slot, data]) => {
            const slotsWidth = data.slots_occupied?.length || 1;
            for (let i = 0; i < slotsWidth; i++) {
                occupied.add(parseInt(slot) + i);
            }
        });

        for (let i = 1; i <= totalSlots; i++) {
            if (!occupied.has(i)) {
                const emptySlot = document.createElement('div');
                emptySlot.className = 'terminal-slot-empty';
                emptySlot.dataset.slot = i;
                emptySlot.style.gridColumn = i;
                this.elements.grid.appendChild(emptySlot);
            }
        }
    },

    // =========================================================================
    // ПОЗИЦИОНИРОВАНИЕ
    // =========================================================================

    updateGridPosition: function() {
        if (!this.elements.outlineImage || !this.elements.grid || !this.appearanceData) return;

        const layoutParams = this.appearanceData.terminal_info.layout_params;
        if (!layoutParams) return;

        // Получаем размеры контейнера и изображения
        const containerRect = this.elements.container.getBoundingClientRect();
        const img = this.elements.outlineImage;

        // Ждем загрузки изображения
        if (!img.complete) return;

        // Вычисляем реальные размеры отображаемого изображения
        const imgRect = img.getBoundingClientRect();

        // Масштаб изображения относительно оригинала
        const scaleX = imgRect.width / img.naturalWidth;
        const scaleY = imgRect.height / img.naturalHeight;

        // Применяем масштабированные параметры к grid
        const scaledOffsetX = layoutParams.offset_x * scaleX;
        const scaledOffsetY = layoutParams.offset_y * scaleY;
        const scaledSpacing = layoutParams.spacing * scaleX;

        // Позиционируем grid
        const gridLeft = imgRect.left - containerRect.left + scaledOffsetX;
        const gridTop = imgRect.top - containerRect.top + scaledOffsetY;

        // Вычисляем ширину grid на основе доступного пространства
        const availableWidth = imgRect.width - (scaledOffsetX * 2);
        const gridHeight = imgRect.height * 0.9; // 80% высоты изображения

        // Применяем стили
        Object.assign(this.elements.grid.style, {
            left: `${gridLeft}px`,
            top: `${gridTop}px`,
            width: `${availableWidth}px`,
            height: `${gridHeight}px`,
            gap: `${scaledSpacing}px`
        });
    },

    // =========================================================================
    // ИНТЕРАКТИВНОСТЬ
    // =========================================================================

    onComponentHover: function(event) {
        const component = event.target.closest('.terminal-component');
        if (!component || this.isDragging) return;

        const componentId = component.dataset.componentId;
        const componentData = this.appearanceData.components.find(c => c.id == componentId);

        if (componentData) {
            const tooltipText = [
                componentData.name,
                `Тип: ${componentData.type}`,
                `Слотов: ${component.dataset.slotsWidth}`
            ].join('<br>');

            this.showTooltip(event, tooltipText);
        }
    },

    onComponentOut: function(event) {
        this.hideTooltip();
    },

    onComponentClick: function(event, component) {
        const componentId = component.dataset.componentId;
        const componentData = this.appearanceData.components.find(c => c.id == componentId);

        console.log('Клик по компоненту:', componentData);

        // Можно добавить выделение
        document.querySelectorAll('.terminal-component').forEach(el => {
            el.classList.remove('component-selected');
        });
        component.classList.add('component-selected');
    },

    // =========================================================================
    // TOOLTIP
    // =========================================================================

    showTooltip: function(event, html) {
        if (!this.elements.tooltip || !this.elements.tooltipContent) return;

        this.elements.tooltipContent.innerHTML = html;
        this.elements.tooltip.style.display = 'block';

        // Позиционирование
        const rect = event.target.getBoundingClientRect();
        const tooltipRect = this.elements.tooltip.getBoundingClientRect();

        let left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
        let top = rect.top - tooltipRect.height - 10;

        // Проверка границ экрана
        if (left < 10) left = 10;
        if (left + tooltipRect.width > window.innerWidth - 10) {
            left = window.innerWidth - tooltipRect.width - 10;
        }
        if (top < 10) {
            top = rect.bottom + 10;
        }

        this.elements.tooltip.style.left = `${left}px`;
        this.elements.tooltip.style.top = `${top}px`;

        setTimeout(() => {
            this.elements.tooltip.classList.add('show');
        }, 10);
    },

    hideTooltip: function() {
        if (!this.elements.tooltip) return;

        this.elements.tooltip.classList.remove('show');
        setTimeout(() => {
            this.elements.tooltip.style.display = 'none';
        }, 200);
    },

    // =========================================================================
    // УПРАВЛЕНИЕ LAYOUT
    // =========================================================================

    resetLayout: function() {
        if (!this.currentModification || !this.config) return;

        if (!confirm('Вы уверены, что хотите сбросить расстановку компонентов?')) {
            return;
        }

        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/modifications/${this.currentModification.modId}/layout/reset/`;

        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': this.getCookie('csrftoken')
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                this.showNotification('success', 'Успешно', 'Расстановка сброшена');
                this.loadAppearanceData(); // Перезагружаем данные
            } else {
                this.showNotification('error', 'Ошибка', data.error || 'Не удалось сбросить расстановку');
            }
        })
        .catch(error => {
            console.error('Ошибка сброса расстановки:', error);
            this.showNotification('error', 'Ошибка', 'Произошла ошибка при сбросе расстановки');
        });
    },

    saveLayout: function() {
        // Функционал сохранения текущей расстановки
        console.log('Сохранение расстановки...');
        this.showNotification('info', 'В разработке', 'Функция сохранения будет доступна в следующей версии');
    },

    // =========================================================================
    // УТИЛИТЫ
    // =========================================================================

    clearView: function() {
        if (this.elements.grid) {
            this.elements.grid.innerHTML = '';
        }
        if (this.elements.outlineImage) {
            this.elements.outlineImage.src = '';
        }
    },

    truncateText: function(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - 3) + '...';
    },

    debounce: function(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func.apply(this, args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    getCookie: function(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    },

    showNotification: function(type, title, text) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: title,
                text: text,
                icon: type,
                timer: 3000,
                showConfirmButton: false
            });
        } else {
            alert(`${title}: ${text}`);
        }
    }
};
