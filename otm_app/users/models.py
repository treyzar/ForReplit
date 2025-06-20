from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.safestring import mark_safe


class User(AbstractUser):

    genders = (
        ('m', 'Мужчина'),
        ('f', 'Женщина'),
    )

    third_name = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Отчество')
    gender = models.CharField(max_length=1, choices=genders, default='', verbose_name='Пол')
    birth_date = models.DateField(default='2000-01-01', null=True, blank=True, verbose_name='Дата рождения')
    phone = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Телефон')
    extension_number = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Внутренний номер')
    post_job = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Должность')
    departament = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Отдел')
    company = models.CharField(max_length=150, default='', null=True, blank=True, verbose_name='Компания')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True, verbose_name='Аватар')

    def __str__(self):
        return f"{self.first_name} {self.last_name}"
