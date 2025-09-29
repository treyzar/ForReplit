from datetime import datetime

from django.contrib.auth import authenticate, login
from django.contrib.auth.mixins import AccessMixin
from django.core.paginator import Paginator
from django.db.models import Count
from django.db.models.functions import TruncMonth
from django.http import JsonResponse
from django.template.loader import render_to_string
from django.utils import timezone
from django.views import View
from django.urls import reverse_lazy
from django.contrib.auth.models import Group
from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_GET
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from main.models import Order, Contract
from django.middleware.csrf import get_token
from rest_framework.views import APIView
from rest_framework import status
from .forms import CustomUserCreationForm, RegisterForm
from .serializers import UserSerializer
from django.views.decorators.csrf import ensure_csrf_cookie


@api_view(['GET'])
def user(request):
    try:
        if request.user.is_authenticated:
            data = UserSerializer(request.user).data
            return Response({'data': data})
        else:
            return Response({'error': 'User is not logged in'}, status=401)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


class RegisterAPIView(APIView):
    def post(self, request):
        form = RegisterForm(request.data)
        if form.is_valid():
            user = form.save()
            # Добавь в нужную группу, если нужно
            # group = Group.objects.get(name='менеджер по региону')
            # user.groups.add(group)
            login(request, user)
            return Response({'message': 'User registered and logged in'}, status=status.HTTP_201_CREATED)
        return Response(form.errors, status=status.HTTP_400_BAD_REQUEST)


class Register(View):
    form_class = RegisterForm
    success_url = '/'
    template_name = 'registration/register.html'

    def get(self, request):
        return render(request, self.template_name, {
            'form': self.form_class()
        })

    def post(self, request):
        form = self.form_class(request.POST)
        if form.is_valid():
            user = form.save()  # сохраняем нового пользователя
            user = authenticate(
                username=form.cleaned_data['username'],
                password=form.cleaned_data['password1']
            )
            if user:
                login(request, user)  # сразу логиним
            return redirect(self.success_url)
        # при ошибках валидации — рендерим форму с ошибками
        return render(request, self.template_name, {'form': form})


@login_required
def account(request):
    # Проверяем, принадлежит ли пользователь к группе "менеджер по региону"
    if not request.user.groups.filter(name='менеджер по региону').exists():
        return redirect('default_account_page')  # Перенаправляем на дефолтную страницу, если пользователь не в группе

    order_type = request.GET.get('type', 'current')
    search_query = request.GET.get('search', '')

    orders = []
    if order_type == 'current':
        orders_with_status = Order.objects.filter(
            managers=request.user,
            order_status__in=['N', 'P', 'C'],
            order_number__icontains=search_query
        )
        orders_with_none_status = Order.objects.filter(
            managers=request.user,
            order_status__isnull=True,
            order_number__icontains=search_query
        )
        orders = orders_with_status.union(orders_with_none_status).order_by('-created_at')
    elif order_type == 'shipped':
        orders = Order.objects.filter(
            managers=request.user,
            order_status__in=['T', 'A'],
            order_number__icontains=search_query
        ).order_by('-created_at')

    # Получаем список id заказов
    order_ids = orders.values_list('id', flat=True)

    # Фильтруем контракты по id заказов
    contracts = Contract.objects.filter(order_id__in=order_ids).select_related('order')

    paginator = Paginator(orders, 10)
    page_number = request.GET.get('page', 1)
    page_obj = paginator.get_page(page_number)

    if request.headers.get('x-requested-with') == 'XMLHttpRequest':
        html = render_to_string(
            template_name="orders_list.html",
            context={"orders": page_obj, "contracts": contracts}
        )
        data_dict = {"html_from_view": html, "has_next": page_obj.has_next()}
        return JsonResponse(data=data_dict, safe=False)

    current_orders_with_status = Order.objects.filter(
        managers=request.user,
        order_status__in=['N', 'P', 'C'],
        order_number__icontains=search_query
    )
    current_orders_with_none_status = Order.objects.filter(
        managers=request.user,
        order_status__isnull=True,
        order_number__icontains=search_query
    )
    current_orders = current_orders_with_status.union(current_orders_with_none_status).order_by('-created_at')
    shipped_orders = Order.objects.filter(
        managers=request.user,
        order_status__in=['T', 'A', None],
        order_number__icontains=search_query
    ).order_by('-created_at')

    paginator_current = Paginator(current_orders, 10)
    paginator_shipped = Paginator(shipped_orders, 10)

    page_obj_current = paginator_current.get_page(1)
    page_obj_shipped = paginator_shipped.get_page(1)

    # Получаем список id заказов
    shipped_order_ids = shipped_orders.values_list('id', flat=True)

    # Фильтруем контракты по id заказов
    shipped_contracts = Contract.objects.filter(order_id__in=shipped_order_ids).select_related('order')

    context = {
        'page_obj_current': page_obj_current,
        'page_obj_shipped': page_obj_shipped,
        'contracts': contracts,
        'shipped_contracts': shipped_contracts,
    }

    return render(request, 'account.html', context)


@login_required
def default_account(request):
    return render(request, 'default_account.html')


@login_required
def profile_info(request):
    # Проверяем, принадлежит ли пользователь к группе "менеджер по региону"
    if not request.user.groups.filter(name='менеджер по региону').exists():
        return redirect('default_profile_info')  # Перенаправляем на дефолтную страницу, если пользователь не в группе
    return render(request, 'profile_info.html')


@login_required
def default_profile_info(request):
    return render(request, 'default_profile_info.html')


@login_required
def sales_statistics(request):
    # Группируем заказы по месяцам на основе ship_date и считаем количество заказов в каждом месяце
    sales_data = Order.objects.filter(
        manager=request.user,
        order_status__in=['T', 'A'],  # отгруженные заказы
        ship_date__isnull=False
    ).annotate(
        month=TruncMonth('ship_date')
    ).values('month').annotate(
        total=Count('id')
    ).order_by('month')

    # Подготовка данных для графика
    months = [data['month'].strftime('%B %Y') for data in sales_data]
    sales_count = [data['total'] for data in sales_data]

    context = {
        'months': months,
        'sales_count': sales_count,
    }

    return render(request, 'sales_statistics.html', context)


@login_required
def get_orders_for_calendar(request):
    start_date = request.GET.get('start')
    end_date = request.GET.get('end')

    # Преобразуем строки дат в объекты datetime
    start_date = timezone.datetime.fromisoformat(start_date.replace('Z', '+00:00'))
    end_date = timezone.datetime.fromisoformat(end_date.replace('Z', '+00:00'))

    # Преобразуем в дату (без времени)
    start_date = start_date.date()
    end_date = end_date.date()

    orders = Order.objects.filter(
        manager=request.user,
        ship_date__range=[start_date, end_date]
    ).values('ship_date').annotate(count=Count('id'))

    data = {order['ship_date'].strftime('%Y-%m-%d'): order['count'] for order in orders}
    return JsonResponse(data)


@login_required
def get_orders_for_date(request):
    date = request.GET.get('date')
    date_obj = datetime.strptime(date, '%Y-%m-%d').date()

    orders = Order.objects.filter(
        manager=request.user,
        ship_date=date_obj
    ).values('order_number')

    data = {'orders': list(orders)}
    return JsonResponse(data)

@require_GET
@ensure_csrf_cookie
def get_csrf_token(request):
    token = get_token(request)
    return JsonResponse({'csrftoken': token})
