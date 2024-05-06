from channels.generic.websocket import AsyncWebsocketConsumer
from channels.layers import get_channel_layer
import json
import redis


class TrackModalOpenConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Принять соединение WebSocket
        await self.accept()

        # Получить имя пользователя из запроса
        authenticated_username = self.scope["user"].username

        # Сохранить имя пользователя в Redis
        r = redis.Redis(host='localhost', port=6379, db=0)
        r.sadd("active_users", authenticated_username)

        # Получить имена других пользователей в группе "order"
        other_usernames = await self.get_other_usernames()

        # Отправить имена других пользователей самому себе
        await self.send_other_usernames(other_usernames)

        # Добавить текущего пользователя в группу "order"
        channel_layer = get_channel_layer()
        await channel_layer.group_add("order", self.channel_name)

    async def disconnect(self, close_code):
        # Удалить имя пользователя из Redis
        r = redis.Redis(host='localhost', port=6379, db=0)
        authenticated_username = self.scope["user"].username
        r.srem("active_users", authenticated_username)

        # Отправить пустое имя пользователя самому себе
        await self.send_username("")

        # Получить имена других пользователей в группе "order"
        other_usernames = await self.get_other_usernames()

        # Отправить имена других пользователей самому себе
        await self.send_other_usernames(other_usernames)

        # Удалить текущего пользователя из группы "order"
        channel_layer = get_channel_layer()
        await channel_layer.group_discard("order", self.channel_name)

    async def receive(self, text_data):
        # Обработка входящих сообщений WebSocket
        data = json.loads(text_data)
        message_type = data.get("type")

        if message_type == "username":
            username = data.get("username")
            await self.send_username(username)  # Отправить имя пользователя всем клиентам в группе

    async def send_username(self, username):
        # Отправка имени пользователя клиентам, кроме отправителя
        channel_layer = get_channel_layer()
        group_name = "order"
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

        # Получить имена других пользователей в группе "order"
        other_usernames = await self.get_other_usernames()

        # Отправить имена других пользователей самому себе
        await self.send_other_usernames(other_usernames)

        await self.send(text_data=json.dumps({
            "type": "username",
            "username": username,
        }))

    async def get_other_usernames(self):
        # Получить имена других пользователей из Redis
        r = redis.Redis(host='localhost', port=6379, db=0)
        active_users = r.smembers("active_users")
        other_usernames = [username.decode() for username in active_users]  # Преобразование байтовых строк в строки

        return other_usernames

    async def send_other_usernames(self, other_usernames):
        # Отправить имена других пользователей самому себе
        await self.send(text_data=json.dumps({
            "type": "other_usernames",
            "usernames": other_usernames,
        }))
