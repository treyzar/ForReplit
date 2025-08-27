from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.utils import timezone

from otm_app import settings
from .models import Order, UserAction, Customer, Affiliate, Division, Object, PQ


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


def append_previous_name(field_name, note=None):
    """
        Фабрика: возвращает обработчик pre_save для модели, который
        при изменении поля field_name добавляет старое имя в previous_names JSONField.
        """

    def _handler(sender, instance, **kwargs):
        # при loaddata/raw не обрабатываем
        if kwargs.get('raw'):
            return

        # если новая запись — ничего не делаем
        if not instance.pk:
            return

        try:
            old = sender.objects.get(pk=instance.pk)
        except sender.DoesNotExist:
            return

        old_name = (getattr(old, field_name) or '').strip()
        new_name = (getattr(instance, field_name) or '').strip()

        # проверяем, что имя реально изменилось и что модель имеет поле previous_names
        if old_name and old_name != new_name and hasattr(instance, 'previous_names'):
            prev = instance.previous_names or []
            last_name = prev[-1].get('name') if prev else None
            # защита от дубликата
            if last_name != old_name:
                if settings.USE_TZ:
                    changed_at = timezone.localtime(timezone.now()).isoformat()
                else:
                    changed_at = timezone.now().isoformat()

                entry = {
                    "name": old_name,
                    "changed_at": changed_at,
                    "note": note or "Изменение названия",
                }
                prev.append(entry)
                instance.previous_names = prev

    return _handler


# Подключаем обработчики к моделям
pre_save.connect(append_previous_name('customer', note='Изменение названия заказчика'), sender=Customer)
pre_save.connect(append_previous_name('affiliate', note='Изменение названия филиала'), sender=Affiliate)
pre_save.connect(append_previous_name('division', note='Изменение названия отделения'), sender=Division)
pre_save.connect(append_previous_name('object', note='Изменение названия объекта'), sender=Object)
pre_save.connect(append_previous_name('pq', note='Изменение названия участника запроса'), sender=PQ)
