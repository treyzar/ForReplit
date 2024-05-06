from django.urls import re_path

from .consumers import TrackModalOpenConsumer

websocket_urlpatterns = [
    re_path(r'ws/order/$', TrackModalOpenConsumer.as_asgi()),
]