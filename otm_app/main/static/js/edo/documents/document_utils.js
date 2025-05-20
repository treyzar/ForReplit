// document_utils.js

/**
 * Namespace для утилит работы с документами
 * @namespace EDO
 */
const EDO = {
    utils: {
        /**
         * Получение CSRF токена из cookie
         * @returns {string|null} CSRF токен
         */
        getCsrfToken: function() {
            let cookieValue = null;
            if (document.cookie && document.cookie !== '') {
                const cookies = document.cookie.split(';');
                for (let i = 0; i < cookies.length; i++) {
                    const cookie = cookies[i].trim();
                    if (cookie.substring(0, 'csrftoken'.length + 1) === ('csrftoken=')) {
                        cookieValue = decodeURIComponent(cookie.substring('csrftoken'.length + 1));
                        break;
                    }
                }
            }
            return cookieValue;
        },

        /**
         * Форматирование размера файла в читаемый вид
         * @param {number} bytes - размер в байтах
         * @returns {string} форматированный размер файла
         */
        formatFileSize: function(bytes) {
            if (bytes === 0) return '0 Bytes';

            const k = 1024;
            const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));

            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        },

        /**
         * Определение иконки для типа файла
         * @param {string} fileName - имя файла
         * @returns {string} класс иконки
         */
        getFileIconClass: function(fileName) {
            let iconClass = 'fas fa-file';
            const fileExt = fileName.split('.').pop().toLowerCase();

            if (['pdf'].includes(fileExt)) {
                iconClass = 'fas fa-file-pdf';
            } else if (['doc', 'docx'].includes(fileExt)) {
                iconClass = 'fas fa-file-word';
            } else if (['xls', 'xlsx'].includes(fileExt)) {
                iconClass = 'fas fa-file-excel';
            } else if (['ppt', 'pptx'].includes(fileExt)) {
                iconClass = 'fas fa-file-powerpoint';
            } else if (['zip', 'rar'].includes(fileExt)) {
                iconClass = 'fas fa-file-archive';
            } else if (['jpg', 'jpeg', 'png', 'gif'].includes(fileExt)) {
                iconClass = 'fas fa-file-image';
            }

            return iconClass;
        },

        /**
         * Фикс для проблемы с backdrop после закрытия модального окна
         */
        fixBackdropIssue: function() {
            // Находим и удаляем все оставшиеся backdrop элементы
            const backdrops = document.querySelectorAll('.modal-backdrop');
            backdrops.forEach(backdrop => {
                backdrop.remove();
            });

            // Удаляем класс modal-open с body для восстановления скролла
            document.body.classList.remove('modal-open');
            document.body.style.removeProperty('padding-right');
            document.body.style.removeProperty('overflow');
        },

        /**
         * Функция для обрезания длинных имён файлов
         * @param {string} fileName - имя файла
         * @param {number} maxLength - максимальная длина
         * @returns {string} обрезанное имя файла
         */
        truncateFileName: function(fileName, maxLength = 30) {
            if (fileName.length <= maxLength) {
                return fileName;
            }

            // Получаем расширение файла
            const lastDotIndex = fileName.lastIndexOf('.');
            let extension = '';
            let name = fileName;

            if (lastDotIndex !== -1) {
                extension = fileName.substring(lastDotIndex);
                name = fileName.substring(0, lastDotIndex);
            }

            // Вычисляем, сколько символов оставить от имени
            const nameLength = maxLength - 3 - extension.length;
            if (nameLength < 5) {
                return fileName.substring(0, maxLength - 3) + '...';
            }

            // Возвращаем обрезанное имя с расширением
            return name.substring(0, nameLength) + '...' + extension;
        }
    }
};
