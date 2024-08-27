from django import template

register = template.Library()

@register.filter
def filter_by_order_id(contracts, order_id):
    return contracts.filter(order_id=order_id)