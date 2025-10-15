# users/models.py
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    genders = (
        ('m', 'Мужчина'),
        ('f', 'Женщина'),
    )

    third_name = models.CharField(max_length=150, blank=True, verbose_name='Отчество')
    gender = models.CharField(max_length=1, choices=genders, blank=True, verbose_name='Пол')
    birth_date = models.DateField(null=True, blank=True, verbose_name='Дата рождения')
    phone = models.CharField(max_length=150, blank=True, verbose_name='Телефон')
    extension_number = models.CharField(max_length=150, blank=True, verbose_name='Внутренний номер')
    post_job = models.CharField(max_length=150, blank=True, verbose_name='Должность')
    departament = models.CharField(max_length=150, blank=True, verbose_name='Отдел')
    company = models.CharField(max_length=150, blank=True, verbose_name='Компания')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True, verbose_name='Аватар')

    def get_full_name(self):
        full_name = f"{self.last_name} {self.first_name}".strip()
        if self.third_name:
            full_name += f" {self.third_name}"
        return full_name.strip()

    def __str__(self):
        return self.get_full_name()