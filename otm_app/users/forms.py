from django.contrib.auth import get_user_model
from django.contrib.auth.forms import UserCreationForm, UserChangeForm
from django.contrib.auth.models import Group
from django import forms
from django.utils.translation import gettext_lazy as _
from crispy_forms.helper import FormHelper
from crispy_forms.layout import Layout, Row, Column, Submit

User = get_user_model()


class CustomUserCreationForm(UserCreationForm):
    email = forms.EmailField(label=_("Email"), max_length=254, widget=forms.EmailInput(attrs={'autocomplete': 'email'}))
    #groups = forms.ModelChoiceField(queryset=Group.objects.all())

    class Meta(UserCreationForm.Meta):
        model = User
        fields = ("username", "email", "first_name", "last_name", "third_name", "gender", "birth_date", "post_job",
                  "departament")


class CustomUserChangeForm(UserChangeForm):
    class Meta:
        model = User
        fields = ("username", "email", "first_name", "last_name", "third_name", "gender", "birth_date", "post_job",
                  "departament")


class RegisterForm(UserCreationForm):
    email = forms.EmailField(label="Электронная почта", required=True)
    first_name = forms.CharField(label="Имя", required=False)
    last_name = forms.CharField(label="Фамилия", required=False)
    third_name = forms.CharField(label="Отчество", required=False)
    gender = forms.ChoiceField(
        label="Пол",
        choices=[('m', 'Мужчина'), ('f', 'Женщина')],
        required=False
    )
    birth_date = forms.DateField(
        label="Дата рождения",
        required=False,
        widget=forms.TextInput(attrs={'placeholder': 'YYYY-MM-DD'})
    )
    post_job = forms.CharField(label="Должность", required=False)
    departament = forms.CharField(label="Подразделение", required=False)

    class Meta:
        model = User
        fields = [
            'username', 'email',
            'first_name', 'last_name', 'third_name',
            'gender', 'birth_date', 'post_job', 'departament',
            'password1', 'password2'
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Конфигурируем Crispy Forms
        self.helper = FormHelper()
        self.helper.form_method = 'post'
        self.helper.form_tag = False
        self.helper.layout = Layout(
            Row(
                Column('username', css_class='mb-3'),
                Column('email', css_class='mb-3'),
            ),
            Row(
                Column('first_name', css_class='mb-3'),
                Column('last_name', css_class='mb-3'),
            ),
            Row(
                Column('third_name', css_class='mb-3'),
                Column('gender', css_class='mb-3'),
            ),
            Row(
                Column('birth_date', css_class='mb-3'),
                Column('post_job', css_class='mb-3'),
            ),
            Row(
                Column('departament', css_class='mb-3'),
            ),
            Row(
                Column('password1', css_class='mb-3'),
                Column('password2', css_class='mb-3'),
            )
        )
