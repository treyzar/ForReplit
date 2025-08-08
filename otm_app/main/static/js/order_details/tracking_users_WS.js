// Адаптированный JavaScript для нового блока отображения пользователей
document.addEventListener('DOMContentLoaded', function() {
    // Получаем номер заказа и имя текущего пользователя
    const orderNumber = document.getElementById('orderDetailOrderNumber').getAttribute('data-key');
    const authenticatedUsername = document.getElementById('orderDetailAuthenticatedUsername').getAttribute('data-key');
    
    // Подключаемся к WebSocket серверу
    const socket = new WebSocket((location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/ws/order/' + orderNumber + '/');
    console.log('Connecting to WebSocket server...');
    
    // Обработчик события при открытии соединения
    socket.onopen = function(event) {
        console.log('WebSocket connection established');
        
        // Отправка имени авторизованного пользователя на сервер WebSocket
        socket.send(
            JSON.stringify({
                type: 'username',
                username: authenticatedUsername,
            })
        );
        
        // Отправка запроса на получение имен пользователей, которые уже находятся на странице
        sendInitialUsernamesRequest();
    };
    
    // Обработчик события при получении сообщения от сервера
    socket.onmessage = function(event) {
        const data = JSON.parse(event.data);
        if (data.type === 'other_users') {
            console.log('Received other users:', data.users);
            updateUserAvatars(data.users);
        } else {
            console.log('Received unknown message:', data);
        }
    };
    
    // Обработчик события при закрытии соединения
    socket.onclose = function(event) {
        console.log('WebSocket connection closed');
    };
    
    // Отправка запроса на получение имен пользователей
    function sendInitialUsernamesRequest() {
        socket.send(
            JSON.stringify({
                type: 'get_initial_usernames',
            })
        );
    }
    
   // Функция обновления аватаров
    function updateUserAvatars(users) {
        const otherUsers = users.filter(u => u.username !== authenticatedUsername);
        const container = document.getElementById('userAvatarsContainer');
        container.innerHTML = '';

        if (otherUsers.length === 0) {
            document.querySelector('.user-presence-container').style.display = 'none';
            return;
        }
        document.querySelector('.user-presence-container').style.display = 'inline-flex';

        const maxVisible = 3;
        const visible = otherUsers.slice(0, maxVisible);
        const hidden = otherUsers.slice(maxVisible);

        // Добавляем видимые аватары
        visible.forEach(user => {
            container.appendChild(createUserAvatar(user));
        });

        // Если есть скрытые — добавляем кнопку "+N"
        if (hidden.length > 0) {
            container.appendChild(createMoreAvatarsButton(hidden));
        }
    }
    
     // Создание одного аватара
    function createUserAvatar(user) {
        const avatar = document.createElement('div');
        avatar.className = 'user-avatar';
        avatar.style.backgroundColor = stringToColor(user.username);

        const initials = document.createElement('div');
        initials.className = 'user-avatar-initials';
        initials.textContent = getInitials(user.username);
        avatar.appendChild(initials);

        const status = document.createElement('div');
        status.className = 'user-status user-status-online';
        avatar.appendChild(status);

        const tooltip = document.createElement('div');
        tooltip.className = 'user-tooltip';
        tooltip.textContent = user.first_name + ' ' + user.last_name;
        avatar.appendChild(tooltip);

        return avatar;
    }
    
    // Функция для создания кнопки "еще пользователей"
    function createMoreAvatarsButton(hiddenUsers) {
        const moreButton = document.createElement('div');
        moreButton.className = 'user-avatar user-avatar-more';

        const moreText = document.createElement('div');
        moreText.textContent = '+' + hiddenUsers.length;
        moreButton.appendChild(moreText);

        const dropdown = document.createElement('div');
        dropdown.className = 'user-presence-dropdown';

        hiddenUsers.forEach(user => {
            const item = document.createElement('div');
            item.className = 'user-presence-dropdown-item';

            const miniAvatar = document.createElement('div');
            miniAvatar.className = 'user-presence-dropdown-avatar';
            miniAvatar.style.backgroundColor = stringToColor(user.username);

            const miniInitials = document.createElement('div');
            miniInitials.className = 'user-avatar-initials';
            miniInitials.style.fontSize = '0.6rem';
            miniInitials.textContent = getInitials(user.username);
            miniAvatar.appendChild(miniInitials);

            const miniStatus = document.createElement('div');
            miniStatus.className = 'user-status user-status-online';
            miniAvatar.appendChild(miniStatus);

            const nameElement = document.createElement('div');
            nameElement.className = 'user-presence-dropdown-name';
            nameElement.textContent = user.first_name + ' ' + user.last_name;

            item.appendChild(miniAvatar);
            item.appendChild(nameElement);
            dropdown.appendChild(item);
        });

        moreButton.appendChild(dropdown);
        return moreButton;
    }
    
    // Вспомогательная функция для получения инициалов из имени пользователя
    function getInitials(username) {
        if (!username) return '?';
        
        // Разбиваем имя на части по пробелам или подчеркиваниям
        const parts = username.split(/[\s_]+/);
        
        if (parts.length === 1) {
            // Если имя состоит из одного слова, берем первые две буквы
            return username.substring(0, 2).toUpperCase();
        } else {
            // Иначе берем первые буквы первых двух слов
            return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
        }
    }
    
    // Вспомогательная функция для генерации цвета на основе строки
    function stringToColor(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        
        const colors = [
            '#4c6ef5', // Индиго
            '#15aabf', // Голубой
            '#40c057', // Зеленый
            '#fab005', // Желтый
            '#fd7e14', // Оранжевый
            '#e64980', // Розовый
            '#7950f2', // Фиолетовый
            '#1864ab', // Темно-синий
            '#2b8a3e', // Темно-зеленый
            '#e67700'  // Темно-оранжевый
        ];
        
        // Используем хеш для выбора цвета из палитры
        const colorIndex = Math.abs(hash) % colors.length;
        return colors[colorIndex];
    }
});
