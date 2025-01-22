// Получаем элемент span с id "username"
const usernameSpan = document.getElementById('username');
const orderNumber = document.getElementById('orderDetailOrderNumber').getAttribute('data-key');

// Подключаемся к WebSocket серверу
const socket = new WebSocket('ws://' + window.location.host + '/ws/order/' + orderNumber + '/');
console.log(socket)

// Обработчик события при открытии соединения
socket.onopen = function (event) {
    console.log('WebSocket connection established');
    
    // Отправка имени авторизованного пользователя на сервер WebSocket
    const authenticatedUsername = document.getElementById('orderDetailAuthenticatedUsername').getAttribute('data-key'); // Получение имени пользователя из Django
    console.log('Sending username:', authenticatedUsername);
    socket.send(
        JSON.stringify({
            type: 'username',
            username: authenticatedUsername,
        })
    );
    
    // Отправка запроса на получение имен пользователей, которые уже находятся на странице редактирования заказа
    sendInitialUsernamesRequest();
};

// Обработчик события при получении сообщения от сервера
socket.onmessage = function (event) {
    const data = JSON.parse(event.data);
    if (data.type === 'initial_usernames') {
        console.log('Received initial usernames:', data.usernames);
        updateInitialUsernames(data.usernames);
    } else if (data.type === 'other_usernames') {
        console.log('Received other usernames:', data.usernames);
        updateOtherUsernames(data.usernames);
    } else {
        console.log('Received unknown message:', data);
    }
};


function updateOtherUsernames(usernames) {
    // Получение имени авторизованного пользователя
    const authenticatedUsername = document.getElementById('orderDetailAuthenticatedUsername').getAttribute('data-key');
    const otherUsernames = usernames.filter((name) => name !== authenticatedUsername);
    
    const usernameListSpan = document.getElementById('otherUsernamesList');
    if (usernameListSpan) {
        usernameListSpan.textContent = ''; // Очищаем содержимое span перед обновлением
        
        otherUsernames.forEach((username, index) => {
            const usernameElement = document.createElement('span');
            usernameElement.textContent = index === 0 ? `${username}` : `, ${username}`;
            usernameListSpan.appendChild(usernameElement);
        });
    }
}


// Обработчик события при закрытии соединения
socket.onclose = function (event) {
    console.log('WebSocket connection closed');
};

// Определяем функцию для обновления имен пользователей, которые уже находятся на странице редактирования заказа
function updateInitialUsernames(usernames) {
    // Получение имени авторизованного пользователя
    const authenticatedUsername = document.getElementById('orderDetailAuthenticatedUsername').getAttribute('data-key');
    const initialUsernames = usernames.filter((name) => name !== authenticatedUsername);
    usernameSpan.textContent = initialUsernames.join(', ');
}

// Отправка запроса на получение имен пользователей, которые уже находятся на странице редактирования заказа
function sendInitialUsernamesRequest() {
    socket.send(
        JSON.stringify({
            type: 'get_initial_usernames',
        })
    );
}