from main.models import Order, OrderPQ

for order in Order.objects.all():
    # ѕолучаем св€занные PQ дл€ текущего заказа и сортируем их по полю pq
    sorted_pqs = order.pqs.all().order_by('pq')

    # ѕрисваиваем индекс каждому PQ в промежуточной таблице OrderPQ
    for index, pq in enumerate(sorted_pqs, start=1):
        # ќбновл€ем поле order_index в промежуточной модели
        OrderPQ.objects.filter(order=order, pq=pq).update(order_index=index)

print("»ндексаци€ завершена.")