import csv
from django.utils.timezone import localtime
from openpyxl import Workbook
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.http import HttpResponse
from django.utils.safestring import mark_safe

from .forms import CustomUserCreationForm, CustomUserChangeForm

User = get_user_model()


@admin.action(description="Экспорт выбранных пользователей в XLSX")
def export_users_xlsx(modeladmin, request, queryset):
    fields = [
        'id', 'username', 'first_name', 'last_name', 'third_name',
        'post_job', 'departament', 'email', 'is_staff', 'is_active', 'date_joined',
    ]

    wb = Workbook()
    ws = wb.active
    ws.append(fields)

    for u in queryset:
        row = []
        for f in fields:
            value = getattr(u, f, '')
            # форматируем даты красиво
            if hasattr(value, 'isoformat'):
                try:
                    value = localtime(value).strftime('%Y-%m-%d %H:%M:%S')
                except Exception:
                    value = value.isoformat()
            row.append(value if value is not None else '')
        ws.append(row)

    response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    response['Content-Disposition'] = 'attachment; filename=users_export.xlsx'
    wb.save(response)
    return response


@admin.action(description="Экспорт выбранных пользователей в CSV")
def export_users_csv(modeladmin, request, queryset):
    # Поля, которые хотим экспортировать — добавьте/удалите по необходимости
    fields = [
        'id',
        'username',
        'first_name',
        'last_name',
        'third_name',
        'post_job',
        'departament',
        'email',
        'is_staff',
        'is_active',
        'date_joined',
    ]

    response = HttpResponse(content_type='text/csv; charset=utf-8')
    # Добавляем BOM для корректного открытия в Excel (особенно с русскими буквами)
    response.write('\ufeff')
    response['Content-Disposition'] = 'attachment; filename=users_export.csv'

    writer = csv.writer(response)
    writer.writerow(fields)

    for u in queryset:
        row = []
        for f in fields:
            # Берём значение аккуратно — если поля нет или None, ставим пустую строку
            value = getattr(u, f, '')
            # Если это FileField/ImageField (например avatar), отдаём URL, если есть
            if f == 'avatar':
                try:
                    value = u.avatar.url if u.avatar else ''
                except Exception:
                    value = ''
            # Для дат/времён можно отформатировать в строку
            if hasattr(value, 'isoformat'):
                value = value.isoformat()
            row.append(value if value is not None else '')
        writer.writerow(row)

    return response


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    model = User
    # add_form = CustomUserCreationForm  # Если форма создания сломана — оставляем закомментированной
    form = CustomUserChangeForm

    list_display = [
        'id',
        'username',
        'get_avatar',
        'first_name',
        'last_name',
        'third_name',
        'post_job',
        'departament',
        'email',
    ]

    # Регистрируем действие
    actions = [export_users_csv, export_users_xlsx]

    add_fieldsets = (
        (
            None,
            {
                'fields': (
                    'username',
                    'password1',
                    'password2',
                ),
            },
        ),
        (
            'Доп. информация',
            {
                'fields': (
                    'third_name',
                    'gender',
                    'birth_date',
                    'post_job',
                    'departament',
                    'avatar',
                    'groups',
                ),
            },
        ),
    )

    fieldsets = (
        (
            None,
            {
                'fields': (
                    'username',
                    'password',
                ),
            },
        ),
        (
            'Персональная информация',
            {
                'fields': (
                    'avatar',
                    'first_name',
                    'last_name',
                    'third_name',
                    'email',
                    'gender',
                    'birth_date',
                    'post_job',
                    'departament',
                ),
            },
        ),
        (
            'Разрешения',
            {
                'fields': (
                    'is_active',
                    'is_staff',
                    'is_superuser',
                    'groups',
                    'user_permissions',
                ),
            },
        ),
        (
            'Даты',
            {
                'fields': (
                    'last_login',
                    'date_joined',
                ),
            },
        ),
    )

    def get_avatar(self, obj):
        # убрал print — лучше не логировать в методах админки
        if obj.avatar:
            try:
                return mark_safe(f'<img src="{obj.avatar.url}" alt="" height="50px">')
            except Exception:
                return mark_safe(f'<img src="/static/images/owl-svgrepo-com.svg" alt="" height="50px">')
        else:
            return mark_safe(f'<img src="/static/images/owl-svgrepo-com.svg" alt="" height="50px">')
    get_avatar.short_description = 'Аватар'


from django import forms
from django.contrib.admin.widgets import FilteredSelectMultiple
from django.contrib.auth.models import Group
from django.contrib.auth.admin import GroupAdmin as DefaultGroupAdmin

class GroupForm(forms.ModelForm):
    # НЕ вызывать .objects на уровне модуля — выставим queryset в __init__
    users = forms.ModelMultipleChoiceField(
        queryset=None,
        required=False,
        widget=FilteredSelectMultiple('Пользователи', is_stacked=False)
    )

    class Meta:
        model = Group
        fields = ('name', 'permissions', 'users')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Устанавливаем queryset здесь — уже после того как Django загрузил модели
        self.fields['users'].queryset = User.objects.all()
        if self.instance.pk:
            # user_set будет работать если модель пользователя поддерживает groups M2M
            self.fields['users'].initial = self.instance.user_set.all()

    def save(self, commit=True):
        group = super().save(commit=commit)
        # Обновляем состав группы
        group.user_set.set(self.cleaned_data['users'])
        return group

class GroupAdmin(DefaultGroupAdmin):
    form = GroupForm
    filter_horizontal = ('permissions',)

# перерегистрируем Group (если уже зарегистрирован)
try:
    admin.site.unregister(Group)
except Exception:
    pass
admin.site.register(Group, GroupAdmin)