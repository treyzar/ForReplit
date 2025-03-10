from django.db.models.signals import post_delete
from django.dispatch import receiver
from .models import Parameter


@receiver(post_delete, sender=Parameter)
def update_parent_is_leaf_on_delete(sender, instance, **kwargs):
    parent = instance.get_parent()
    if parent and not parent.get_children().exists():
        parent._is_leaf = True
        parent.save()
