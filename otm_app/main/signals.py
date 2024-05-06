from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Order, UserAction


# @receiver(post_save, sender=Order)
# def create_user_action(sender, instance, created, **kwargs):
#     if created:
#         action_type = 'addition'
#     else:
#         action_type = 'change'
#
#     # Получаем пользователя, внесшего изменения, из текущего авторизованного пользователя
#     request = kwargs.get('request')
#     user = str(request.user) if request and request.user.is_authenticated else None
#     print(request, user)
#
#     # Получаем список измененных полей
#     field_changed = []
#     for field in instance._meta.fields:
#         field_name = field.name
#         if getattr(instance, field_name) != getattr(instance, field_name):
#             field_changed.append(field_name)
#
#     UserAction.objects.create(
#         action_type=action_type,
#         field_changed=', '.join(field_changed),
#         order=instance,
#         user=user
#     )