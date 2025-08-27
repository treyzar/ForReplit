from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.layers import get_channel_layer
import json
import redis
import logging
logger = logging.getLogger("otm.ws")

from users.models import User


class TrackModalOpenConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Принять соединение WebSocket
        await self.accept()
        # Декодируем заголовки для более читабельного лога
        headers = [(h[0].decode(), h[1].decode()) for h in self.scope.get('headers', [])]

        logger.info(
            "WS connect path=%s user=%s headers=%s cookies=%s",
            self.scope.get('path'),
            getattr(self.scope.get('user'), 'username', None),
            headers,
            self.scope.get('cookies'),
        )

        # Получить имя пользователя из запроса
        self.authenticated_username = self.scope["user"].username
        self.order_number = self.scope['url_route']['kwargs']['order_number']


        # Сохранить имя пользователя в Redis
        try:
            r = redis.Redis(host='localhost', port=6379, db=0)
            if self.authenticated_username:
                added = r.sadd(f"active_users:order_{self.order_number}", self.authenticated_username)
                logger.info("Redis SADD order=%s user=%s result=%s", self.order_number, self.authenticated_username,
                            added)
            else:
                logger.info("Anonymous user connected to order=%s; skipping Redis SADD", self.order_number)
        except Exception as e:
            logger.exception("Redis SADD failed: %s", e)

        # Получаем других пользователей
        other_users = await self.get_other_users(self.order_number)
        logger.info("Other users after connect (order=%s): %s", self.order_number, other_users)

        # Отправляем список других пользователей себе
        await self.send_other_users(other_users)

        # Добавить текущего пользователя в группу "order"
        channel_layer = get_channel_layer()
        await channel_layer.group_add(f"order_{self.order_number}", self.channel_name)

    async def disconnect(self, close_code):
        logger.info("WS disconnect: user=%s order=%s close_code=%s", self.authenticated_username, self.order_number,
                    close_code)
        # Удалить имя пользователя из Redis
        try:
            r = redis.Redis(host='localhost', port=6379, db=0)
            if self.authenticated_username:
                r.srem(f"active_users:order_{self.order_number}", self.authenticated_username)
                logger.info("Redis SREM order=%s user=%s", self.order_number, self.authenticated_username)
        except Exception as e:
            logger.exception("Redis SREM failed: %s", e)

        # Отправить пустое имя пользователя самому себе
        await self.send_username("", self.order_number)

        # Получаем других пользователей
        other_users = await self.get_other_users(self.order_number)

        # Отправляем список других пользователей себе
        await self.send_other_users(other_users)

        # Удалить текущего пользователя из группы "order"
        channel_layer = get_channel_layer()
        await channel_layer.group_discard(f"order_{self.order_number}", self.channel_name)

    async def receive(self, text_data):
        logger.info("WS receive: user=%s text=%s", getattr(self.scope.get('user'), 'username', None), text_data)

        # Обработка входящих сообщений WebSocket
        data = json.loads(text_data)
        message_type = data.get("type")

        if message_type == "username":
            username = data.get("username")
            # временно принимаем имя от клиента, если пользователь анонимен (см. дискуссию)
            if not getattr(self.scope.get('user'), 'is_authenticated', False):
                logger.warning("Anonymous socket sent username=%s — accepting as fallback", username)
                self.authenticated_username = username
                try:
                    r = redis.Redis(host='localhost', port=6379, db=0)
                    r.sadd(f"active_users:order_{self.order_number}", self.authenticated_username)
                except Exception as e:
                    logger.exception("Redis SADD fallback failed: %s", e)

            await self.send_username(username, self.order_number)

        elif message_type == "get_initial_usernames":
            other_users = await self.get_other_users(self.order_number)
            await self.send_other_users(other_users)

    async def send_username(self, username, order_number):
        # Отправка имени пользователя клиентам, кроме отправителя
        channel_layer = get_channel_layer()
        group_name = f"order_{order_number}"
        exclude_self = True  # Исключить отправителя из получателей

        await channel_layer.group_send(
            group_name,
            {
                "type": "username_message",
                "username": username,
                "exclude_self": exclude_self,
            },
        )

    async def username_message(self, event):
        # Обработка сообщения с именем пользователя
        username = event["username"]
        exclude_self = event["exclude_self"]

        if exclude_self and self.scope["user"].username == username:
            return  # Игнорировать сообщение, если исключен сам отправитель

        # Обновлённый список пользователей
        other_users = await self.get_other_users(self.order_number)

        # Отправляем обновлённый список
        await self.send_other_users(other_users)

        await self.send(text_data=json.dumps({
            "type": "username",
            "username": username,
        }))

    async def send_other_users(self, users):
        await self.send(text_data=json.dumps({
            "type": "other_users",
            "users": users,  # список словарей с username, first_name, last_name
        }))

    async def get_other_users(self, order_number):
        try:
            r = redis.Redis(host='localhost', port=6379, db=0)
            active_users = r.smembers(f"active_users:order_{order_number}")
            logger.info("Redis SMEMBERS order=%s raw=%s", order_number, active_users)
            usernames = [u.decode() for u in active_users if u]
        except Exception as e:
            logger.exception("Redis SMEMBERS failed: %s", e)
            usernames = []

        users = await self.get_users_data(usernames)
        logger.info("Resolved users for order=%s -> %s", order_number, users)
        return users

    @database_sync_to_async
    def get_users_data(self, usernames):
        users = User.objects.filter(username__in=usernames).values('username', 'first_name', 'last_name')
        return [
            {
                'username': u['username'],
                'first_name': u['first_name'],
                'last_name': u['last_name'],
            }
            for u in users
        ]