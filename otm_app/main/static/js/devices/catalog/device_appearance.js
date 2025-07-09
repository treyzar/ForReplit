/**
 * DeviceAppearanceManager - управление внешним видом терминалов
 * Отвечает за загрузку и отображение внешнего вида модификаций
 */
const DeviceAppearanceManager = {

    // =========================================================================
    // СВОЙСТВА И КОНФИГУРАЦИЯ
    // =========================================================================

    config: null,
    currentModification: null,
    isLoading: false,

    // =========================================================================
    // ИНИЦИАЛИЗАЦИЯ
    // =========================================================================

    init: function(config) {
        try {
            this.config = config;
            this.currentModification = null;
            this.isLoading = false;

            // Привязываем обработчики событий
            this.bindEvents();

            // console.log('✅ DeviceAppearanceManager инициализирован');
            return true;

        } catch (error) {
            console.error('❌ Ошибка инициализации DeviceAppearanceManager:', error);
            return false;
        }
    },

    bindEvents: function() {
        // Обработчики для кнопок управления (если понадобятся в будущем)
        $(document).on('click', '#resetLayoutBtn', () => {
            this.resetLayout();
        });

        $(document).on('click', '#saveLayoutBtn', () => {
            this.saveLayout();
        });

        // Обработчики для переключения вкладок (если добавим "Вид спереди")
        $(document).on('click', '.appearance-tab-btn', (e) => {
            this.switchTab($(e.currentTarget).data('tab'));
        });
    },

    // =========================================================================
    // УПРАВЛЕНИЕ КАРТОЧКОЙ ВНЕШНЕГО ВИДА
    // =========================================================================

    showAppearanceCard: function(modificationData) {
        try {
            console.log('📱 Показываем карточку внешнего вида для модификации:', modificationData);

            const $appearanceCard = $('#appearanceCard');
            const $appearanceBadge = $('#appearance-badge');

            // Сохраняем данные текущей модификации
            this.currentModification = modificationData;

            // Обновляем бейдж с кодом модификации
            if ($appearanceBadge.length) {
                const fullCode = `Бреслер-0107.${this.config.seriesName.split('.')[1]}.${modificationData.modCode}`;
                $appearanceBadge.text(fullCode);
            }

            // Показываем карточку с анимацией
            $appearanceCard.fadeIn(300);

            // Загружаем внешний вид модификации
            this.loadModificationAppearance(modificationData);

        } catch (error) {
            console.error('❌ Ошибка показа карточки внешнего вида:', error);
        }
    },

    hideAppearanceCard: function() {
        try {
            console.log('📱 Скрываем карточку внешнего вида');

            const $appearanceCard = $('#appearanceCard');

            // Очищаем данные текущей модификации
            this.currentModification = null;

            // Скрываем карточку с анимацией
            $appearanceCard.fadeOut(300);

            // Очищаем содержимое
            this.clearAppearanceContent();

        } catch (error) {
            console.error('❌ Ошибка скрытия карточки внешнего вида:', error);
        }
    },

    // =========================================================================
    // ЗАГРУЗКА ДАННЫХ О ВНЕШНЕМ ВИДЕ
    // =========================================================================

    loadModificationAppearance: function(modificationData) {
        if (this.isLoading) {
            console.log('⏳ Загрузка уже в процессе');
            return;
        }

        this.isLoading = true;
        this.showLoading();

        // Сначала получаем информацию о размещении (быстрее чем генерация изображения)
        this.loadLayoutInfo(modificationData)
            .then((layoutData) => {
                if (layoutData.success) {
                    // Если есть готовое изображение, загружаем его
                    // Иначе генерируем новое
                    this.loadTerminalImage(modificationData);
                } else {
                    this.showError(layoutData.error || 'Ошибка получения информации о размещении');
                }
            })
            .catch((error) => {
                console.error('❌ Ошибка загрузки информации о размещении:', error);
                this.showError('Ошибка загрузки данных о внешнем виде');
            })
            .finally(() => {
                this.isLoading = false;
            });
    },

    loadLayoutInfo: function(modificationData) {
        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/modifications/${modificationData.modId}/layout-info/`;

        console.log('📊 Загружаем информацию о размещении:', url);

        return fetch(url, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/json',
            },
            credentials: 'same-origin'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            return response.json();
        });
    },

    loadTerminalImage: function(modificationData) {
        const url = `/devices/catalog/devices_relay_terminals/${this.config.deviceId}/modifications/${modificationData.modId}/terminal-image/`;

        console.log('🖼️ Загружаем изображение терминала:', url);

        fetch(url, {
            method: 'GET',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/json',
            },
            credentials: 'same-origin'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.success) {
                this.displayTerminalImage(data);
            } else {
                this.showError(data.error || 'Ошибка генерации изображения терминала');
            }
        })
        .catch(error => {
            console.error('❌ Ошибка загрузки изображения терминала:', error);
            this.showError('Ошибка загрузки изображения терминала');
        });
    },

    // =========================================================================
    // ОТОБРАЖЕНИЕ ВНЕШНЕГО ВИДА
    // =========================================================================

    displayTerminalImage: function(imageData) {
        try {
            console.log('🎨 Отображаем изображение терминала:', imageData);

            this.hideLoading();
            this.hideError();

            const metadata = imageData.metadata;
            const context = imageData.context;

            // Обновляем информацию о терминале
            this.updateTerminalInfo(metadata);

            // Если изображение возвращается как URL
            if (imageData.image_data && imageData.image_data.format === 'url') {
                this.displayImageFromUrl(imageData.image_data.url, metadata);
            }
            // Если изображение возвращается как base64
            else if (imageData.image_data && imageData.image_data.format === 'base64') {
                this.displayImageFromBase64(imageData.image_data.data, metadata);
            }
            else {
                this.showError('Неизвестный формат изображения');
            }

        } catch (error) {
            console.error('❌ Ошибка отображения изображения терминала:', error);
            this.showError('Ошибка отображения изображения');
        }
    },

    displayImageFromUrl: function(imageUrl, metadata) {
        const $terminalViewer = $('#terminalViewer');
        const $terminalContainer = $('#terminalContainer');

        // Создаем изображение терминала
        const $terminalImage = $('<img>')
            .attr('src', imageUrl)
            .attr('alt', 'Внешний вид терминала')
            .addClass('terminal-generated-image')
            .css({
                'max-width': '100%',
                'height': 'auto',
                'display': 'block',
                'margin': '0 auto'
            });

        // Очищаем контейнер и добавляем изображение
        $terminalContainer.html($terminalImage);

        // Добавляем интерактивность, если есть метаданные о компонентах
        // if (metadata && metadata.components && metadata.components.length > 0) {
        //     this.addImageInteractivity($terminalImage, metadata);
        // }

        // Показываем viewer
        $terminalViewer.show();
    },

    displayImageFromBase64: function(base64Data, metadata) {
        const imageUrl = `data:image/png;base64,${base64Data}`;
        this.displayImageFromUrl(imageUrl, metadata);
    },

    // =========================================================================
    // ИНТЕРАКТИВНОСТЬ
    // =========================================================================

    addImageInteractivity: function($image, metadata) {
        console.log('🎯 Интерактивность временно отключена');
        return;
        /*
        try {
            console.log('🎯 Добавляем интерактивность к изображению');

            const $container = $image.parent();

            // Создаем overlay для hover эффектов
            const $interactiveOverlay = $('<div>')
                .addClass('terminal-interactive-overlay')
                .css({
                    'position': 'absolute',
                    'top': 0,
                    'left': 0,
                    'width': '100%',
                    'height': '100%',
                    'pointer-events': 'none',
                    'z-index': 10
                });

            $container.css('position', 'relative').append($interactiveOverlay);

            // Ждем загрузки изображения для получения его реальных размеров
            $image.on('load', () => {
                this.createComponentHotspots($image, $interactiveOverlay, metadata);
            });

            // Если изображение уже загружено
            if ($image[0].complete) {
                this.createComponentHotspots($image, $interactiveOverlay, metadata);
            }

        } catch (error) {
            console.error('❌ Ошибка добавления интерактивности:', error);
        }
        */
    },

    createComponentHotspots: function($image, $overlay, metadata) {
        console.log('📏 Создание hotspot\'ов временно отключено');
        return;
        /*
        try {
            const imageElement = $image[0];
            const imageRect = imageElement.getBoundingClientRect();
            const naturalWidth = imageElement.naturalWidth;
            const naturalHeight = imageElement.naturalHeight;
            const displayWidth = imageRect.width;
            const displayHeight = imageRect.height;

            // Коэффициенты масштабирования
            const scaleX = displayWidth / naturalWidth;
            const scaleY = displayHeight / naturalHeight;

            console.log('📏 Размеры изображения:', {
                natural: { width: naturalWidth, height: naturalHeight },
                display: { width: displayWidth, height: displayHeight },
                scale: { x: scaleX, y: scaleY }
            });

            // Создаем hotspot'ы для каждого компонента
            metadata.components.forEach((component) => {
                const $hotspot = $('<div>')
                    .addClass('component-hotspot')
                    .attr('data-component-id', component.component_id)
                    .attr('title', `${component.component_name} (${component.component_type})`)
                    .css({
                        'position': 'absolute',
                        'left': (component.x * scaleX) + 'px',
                        'top': (component.y * scaleY) + 'px',
                        'width': (component.width * scaleX) + 'px',
                        'height': (component.height * scaleY) + 'px',
                        'border': '2px solid transparent',
                        'cursor': 'pointer',
                        'pointer-events': 'all',
                        'transition': 'all 0.2s ease'
                    });

                // Добавляем обработчики событий
                $hotspot.on('mouseenter', () => {
                    $hotspot.css({
                        'border-color': '#ff6b35',
                        'background-color': 'rgba(255, 107, 53, 0.1)'
                    });
                    this.showComponentTooltip(component, $hotspot);
                });

                $hotspot.on('mouseleave', () => {
                    $hotspot.css({
                        'border-color': 'transparent',
                        'background-color': 'transparent'
                    });
                    this.hideComponentTooltip();
                });

                $hotspot.on('click', () => {
                    this.handleComponentClick(component);
                });

                $overlay.append($hotspot);
            });

        } catch (error) {
            console.error('❌ Ошибка создания hotspot\'ов:', error);
        }
        */
    },

    // =========================================================================
    // TOOLTIPS И УВЕДОМЛЕНИЯ
    // =========================================================================

    showComponentTooltip: function(component, $hotspot) {
        // ВРЕМЕННО ОТКЛЮЧЕНО: Tooltip'ы будут добавлены позже
        return;
        /*
        const $tooltip = $('#terminalTooltip');
        const $content = $tooltip.find('.tooltip-content');

        const tooltipHtml = `
            <strong>${component.component_name}</strong><br>
            <small>Тип: ${component.component_type}</small><br>
            <small>Приоритет: ${component.priority}</small>
        `;

        $content.html(tooltipHtml);

        // Позиционируем tooltip
        const hotspotOffset = $hotspot.offset();
        $tooltip.css({
            'left': hotspotOffset.left + $hotspot.width() + 10,
            'top': hotspotOffset.top,
            'display': 'block'
        });
        */
    },

    hideComponentTooltip: function() {
        // ВРЕМЕННО ОТКЛЮЧЕНО: Tooltip'ы будут добавлены позже
        return;

        // $('#terminalTooltip').hide();
    },

    handleComponentClick: function(component) {
        console.log('🖱️ Обработка кликов по компонентам временно отключена:', component);
        return;
        // Здесь можно добавить дополнительную логику, например, открытие модального окна
    },

    // =========================================================================
    // УПРАВЛЕНИЕ СОСТОЯНИЯМИ
    // =========================================================================

    updateTerminalInfo: function(metadata) {
        const $terminalSizeInfo = $('#terminalSizeInfo');

        if (metadata && metadata.terminal_size) {
            const sizeText = `Габарит: ${metadata.terminal_size_name || `DB${metadata.terminal_size}`}`;
            const componentsText = `Компонентов: ${metadata.components_count || 0}`;

            $terminalSizeInfo.html(`
                <i class="fas fa-info-circle"></i>
                ${sizeText} | ${componentsText}
            `);
        }
    },

    showLoading: function() {
        $('#appearanceLoading').show();
        $('#appearanceError').hide();
        $('#terminalViewer').hide();
    },

    hideLoading: function() {
        $('#appearanceLoading').hide();
    },

    showError: function(errorMessage) {
        $('#appearanceLoading').hide();
        $('#terminalViewer').hide();

        const $error = $('#appearanceError');
        const $errorText = $('#appearanceErrorText');

        $errorText.text(errorMessage);
        $error.show();
    },

    hideError: function() {
        $('#appearanceError').hide();
    },

    clearAppearanceContent: function() {
        $('#terminalViewer').hide();
        $('#terminalContainer').empty();
        $('#terminalSizeInfo').empty();
        this.hideLoading();
        this.hideError();
    },

    // =========================================================================
    // УПРАВЛЕНИЕ РАССТАНОВКОЙ (ДЛЯ БУДУЩИХ ВЕРСИЙ)
    // =========================================================================

    resetLayout: function() {
        console.log('🔄 Сброс расстановки компонентов');
        // Реализовать сброс пользовательской расстановки
    },

    saveLayout: function() {
        console.log('💾 Сохранение расстановки компонентов');
        // Реализовать сохранение пользовательской расстановки
    },

    switchTab: function(tabName) {
        console.log('📑 Переключение вкладки:', tabName);
        // Реализовать переключение между "Вид сзади" и "Вид спереди"
    },

    // =========================================================================
    // ПУБЛИЧНЫЕ МЕТОДЫ ДЛЯ ОТЛАДКИ
    // =========================================================================

    getCurrentState: function() {
        return {
            config: this.config,
            currentModification: this.currentModification,
            isLoading: this.isLoading
        };
    }
};
