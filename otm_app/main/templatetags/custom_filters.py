from django import template
from django.utils import timezone
from datetime import datetime
import re

register = template.Library()

@register.filter
def filter_by_order_id(contracts, order_id):
    return contracts.filter(order_id=order_id)


@register.filter
def parse_iso_date(value):
    """Преобразует ISO-строку в datetime объект с учетом временной зоны"""
    if not value:
        return None

    try:
        # Пробуем стандартный ISO формат
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except ValueError:
        # Пробуем парсить вручную для старых форматов
        match = re.match(r'(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(\.\d+)?([+-]\d{2}:\d{2}|Z)?', value)
        if match:
            date_part, time_part, _, tz_part = match.groups()
            dt_str = f"{date_part} {time_part}"
            dt = datetime.strptime(dt_str, "%Y-%m-%d %H:%M:%S")
            if tz_part and tz_part != 'Z':
                dt = dt.replace(tzinfo=timezone.get_fixed_timezone(int(tz_part[:3]) * 60))
        else:
            return None

    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt)

    return timezone.localtime(dt)