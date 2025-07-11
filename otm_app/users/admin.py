from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin
from .forms import CustomUserCreationForm, CustomUserChangeForm
from django.utils.safestring import mark_safe


User = get_user_model()


@admin.register(User)
class UserAdmin(UserAdmin):
    model = User
#    add_form = CustomUserCreationForm # Кастомная форма для создания пользователя косячная, с ней ошибка выходит
    form = CustomUserChangeForm

    list_display = ['id', 'username', 'get_avatar', 'first_name', 'last_name', 'third_name', 'post_job', 'departament', 'email', ]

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
        print(repr(obj.avatar))
        if obj.avatar:
            return mark_safe(f'<img src="{obj.avatar.url}" alt="" height="50px">')
        else:
            return mark_safe(f'<img src="/static/images/owl-svgrepo-com.svg" alt="" height="50px">')
    get_avatar.short_description = 'Аватар'
