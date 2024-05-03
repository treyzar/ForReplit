from django import template

register = template.Library()


@register.filter
def add_to_dict(value, arg):
    if isinstance(arg, dict):
        arg[value] = []
    return arg


@register.simple_tag
def add_cabinet_to_dict(cabinet, rza_code, cabinet_groups):
    cabinet_groups[rza_code].append(cabinet)
    return ''
