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
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.request import Request
from rest_framework.response import Response

from main.models import Order, Contract
from django.middleware.csrf import get_token
from rest_framework.views import APIView
from rest_framework import status
from .forms import CustomUserCreationForm, RegisterForm
from .serializers import UserSerializer, OrderSerializer, ContractSerializer
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

from .serializers import UserSerializer, RegisterSerializer
from django.http import HttpResponse
from rest_framework_simplejwt.tokens import RefreshToken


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


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            tokens = get_tokens_for_user(user)
            return Response({
                "status": {"message": "Пользователь успешно зарегистрирован", "code": status.HTTP_201_CREATED},
                "user": UserSerializer(user).data,
                "tokens": tokens
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        if not username or not password:
            return Response(
                {"error": "Требуются имя пользователя и пароль"},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = authenticate(username=username, password=password)
        if user is not None:
            tokens = get_tokens_for_user(user)
            return Response({
                "user": UserSerializer(user).data,
                "tokens": tokens
            }, status=status.HTTP_200_OK)
        else:
            return Response(
                {"error": "Неверные учетные данные"},
                status=status.HTTP_401_UNAUTHORIZED
            )

class AccountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        # Проверка группы
        if not user.groups.filter(name='менеджер по региону').exists():
            return Response({"redirect": "default_account"}, status=status.HTTP_403_FORBIDDEN)

        order_type = request.GET.get('type', 'current')
        search_query = request.GET.get('search', '')
        page = request.GET.get('page', 1)

        # Формируем заказы
        if order_type == 'current':
            orders_qs = Order.objects.filter(
                managers=user,
                order_number__icontains=search_query
            ).filter(
                order_status__in=['N', 'P', 'C'] | Order.objects.filter(order_status__isnull=True)
            ).order_by('-created_at')
        elif order_type == 'shipped':
            orders_qs = Order.objects.filter(
                managers=user,
                order_status__in=['T', 'A'],
                order_number__icontains=search_query
            ).order_by('-created_at')
        else:
            orders_qs = Order.objects.none()

        # Пагинация
        paginator = Paginator(orders_qs, 10)
        page_obj = paginator.get_page(page)

        # Получаем контракты
        order_ids = [order.id for order in page_obj]
        contracts = Contract.objects.filter(order_id__in=order_ids).select_related('order')

        # Сериализуем
        orders_data = OrderSerializer(page_obj, many=True).data
        contracts_data = ContractSerializer(contracts, many=True).data

        return Response({
            "orders": orders_data,
            "contracts": contracts_data,
            "has_next": page_obj.has_next(),
            "page": page_obj.number,
        })


class DefaultAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response({"user": serializer.data})


class ProfileInfoView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        if not user.groups.filter(name='менеджер по региону').exists():
            return Response({"redirect": "default_profile"}, status=status.HTTP_403_FORBIDDEN)
        return Response({"user": {"username": user.username, "email": user.email}})


class DefaultProfileInfoView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response({"user": serializer.data})


class SalesStatisticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sales_data = Order.objects.filter(
            manager=request.user,
            order_status__in=['T', 'A'],
            ship_date__isnull=False
        ).annotate(
            month=TruncMonth('ship_date')
        ).values('month').annotate(
            total=Count('id')
        ).order_by('month')

        result = [
            {
                "month": item['month'].strftime('%B %Y'),
                "total": item['total']
            }
            for item in sales_data
        ]
        return Response({"data": result})


class CalendarOrdersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start = request.GET.get('start')
        end = request.GET.get('end')

        if not start or not end:
            return Response({"error": "start and end required"}, status=400)

        start_date = datetime.fromisoformat(start.replace('Z', '+00:00')).date()
        end_date = datetime.fromisoformat(end.replace('Z', '+00:00')).date()

        orders = Order.objects.filter(
            manager=request.user,
            ship_date__range=[start_date, end_date]
        ).values('ship_date').annotate(count=Count('id'))

        data = {order['ship_date'].strftime('%Y-%m-%d'): order['count'] for order in orders}
        return Response(data)


class OrdersByDateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        date_str = request.GET.get('date')
        if not date_str:
            return Response({"error": "date required"}, status=400)

        date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
        orders = Order.objects.filter(
            manager=request.user,
            ship_date=date_obj
        ).values('order_number')

        return Response({"orders": list(orders)})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get("refresh")
            if not refresh_token:
                return Response(
                    {"error": "Refresh token is required"},
                    status=status.HTTP_400_BAD_REQUEST
                )

            token = RefreshToken(refresh_token)
            token.blacklist()

            return Response({"message": "Successfully logged out"}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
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


@api_view(["GET"])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def is_admin_view(request):
    """
    Возвращает флаг is_staff/is_superuser для аутентифицированного пользователя.
    JWT берётся из Authorization: Bearer <access>.
    """
    user = request.user
    return Response(
        {
            "ok": True,
            "id": user.id,
            "username": user.get_username(),
            "is_staff": bool(user.is_staff),
            "is_superuser": bool(user.is_superuser),
        },
        status=status.HTTP_200_OK,
    )
