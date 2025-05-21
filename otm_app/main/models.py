# This is an auto-generated Django model module.
# You'll have to do the following manually to clean this up:
#   * Rearrange models' order
#   * Make sure each model has one field with primary_key=True
#   * Make sure each ForeignKey and OneToOneField has `on_delete` set to the desired behavior
#   * Remove `managed = False` lines if you wish to allow Django to create, modify, and delete the table
# Feel free to rename the models, but don't rename db_table values or field names.
import os
from decimal import Decimal

from django.utils.translation import gettext_lazy as _
from dataclasses import field

from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models
from datetime import datetime
from django.db.models import Max
from django.db.models.signals import post_save
from django.dispatch import receiver
from simple_history.models import HistoricalRecords

from devices.models import *
from users.models import User


class Country(models.Model):
    country = models.CharField(max_length=250, blank=True, null=True, verbose_name='Страна')

    class Meta:
        db_table = 'Country'
        ordering = ["country"]
        verbose_name = 'Страна'
        verbose_name_plural = 'Страны'

    def __str__(self):
        return f"{self.country}"


class City(models.Model):
    city = models.CharField(max_length=250, blank=True, null=True, verbose_name='Город')
    country = models.ForeignKey(Country, models.DO_NOTHING, blank=True, null=True, verbose_name='Страна',
                                related_name='cities')

    class Meta:
        db_table = 'City'
        ordering = ["city"]
        verbose_name = 'Город'
        verbose_name_plural = 'Города'

    def __str__(self):
        return f"{self.city}"


class Customer(models.Model):
    customer = models.CharField(blank=True, null=True, verbose_name='Заказчик')
    country = models.ForeignKey(Country, models.DO_NOTHING, blank=True, null=True, verbose_name='Страна',
                                related_name='customers')
    customer_full = models.CharField(blank=True, null=True, verbose_name='Полное наименование заказчика')

    class Meta:
        db_table = 'Customer'
        ordering = ["customer"]
        verbose_name = 'Заказчик'
        verbose_name_plural = 'Заказчики'

    def __str__(self):
        return f"{self.customer}"


class Affiliate(models.Model):
    affiliate = models.CharField(blank=True, null=True, verbose_name='Филиал заказчика')
    customer = models.ForeignKey(Customer, models.DO_NOTHING, blank=True, null=True, verbose_name='Заказчик',
                                 related_name='affiliates')

    class Meta:
        db_table = 'Affiliate'
        ordering = ["affiliate"]
        verbose_name = 'Филиал заказчика'
        verbose_name_plural = 'Филиалы заказчика'

    def __str__(self):
        return f"{self.affiliate}"


class Division(models.Model):
    division = models.CharField(blank=True, null=True, verbose_name='Производственное отделение')
    affiliate = models.ForeignKey(Affiliate, models.DO_NOTHING, blank=True, null=True, verbose_name='Филиал заказчика',
                                  related_name='divisions')

    class Meta:
        db_table = 'Division'
        ordering = ["division"]
        verbose_name = 'Производственное отделение'
        verbose_name_plural = 'Производственные отделения'

    def __str__(self):
        return f"{self.division}"


class Object(models.Model):
    object = models.CharField(blank=True, null=True, verbose_name='Объект')
    division = models.ForeignKey(Division, models.DO_NOTHING, blank=True, null=True, verbose_name='Производственное отделение',
                                 related_name='objects_order')

    class Meta:
        db_table = 'Object'
        ordering = ["object"]
        verbose_name = 'Объект'
        verbose_name_plural = 'Объекты'

    def __str__(self):
        return f"{self.object}"


class Equipment(models.Model):
    equipment = models.CharField(blank=True, null=True, verbose_name='Оборудование')

    class Meta:
        db_table = 'Equipment'
        ordering = ["equipment"]
        verbose_name = 'Оборудование'
        verbose_name_plural = 'Оборудование'

    def __str__(self):
        return f"{self.equipment}"


class Intermediary(models.Model):
    intermediary = models.CharField(blank=True, null=True, verbose_name='Фирма-контрагент')

    class Meta:
        db_table = 'Intermediary'
        ordering = ["intermediary"]
        verbose_name = 'Фирма-контрагент'
        verbose_name_plural = 'Фирмы-контрагенты'

    def __str__(self):
        return f"{self.intermediary}"


class Designer(models.Model):
    designer = models.CharField(blank=True, null=True, verbose_name='Проектант')

    class Meta:
        db_table = 'Designer'
        ordering = ["designer"]
        verbose_name = 'Проектант'
        verbose_name_plural = 'Проектанты'

    def __str__(self):
        return f"{self.designer}"


class PQ(models.Model):
    pq = models.CharField(blank=True, null=True, verbose_name='Участник запроса')
    pq_full = models.CharField(blank=True, null=True, verbose_name='Полное наименование участника запроса')

    class Meta:
        db_table = 'PQ'
        ordering = ["pq"]
        verbose_name = 'Участник запроса'
        verbose_name_plural = 'Участники запроса'

    def __str__(self):
        return f"{self.pq}"


class TypeOfWork(models.Model):
    TypeOfWork = models.CharField(blank=True, null=True, verbose_name='Тип работ')

    class Meta:
        db_table = 'TypeOfWork'
        ordering = ["TypeOfWork"]
        verbose_name = 'Тип работ'
        verbose_name_plural = 'Типы работ'

    def __str__(self):
        return f"{self.TypeOfWork}"


class Contact(models.Model):
    name = models.TextField(blank=True, null=True, verbose_name="ФИО")
    post = models.CharField(blank=True, null=True, verbose_name="Должность")
    country = models.CharField(blank=True, null=True, verbose_name="Страна")
    city = models.CharField(blank=True, null=True, verbose_name="Город")
    company = models.CharField(blank=True, null=True, verbose_name="Компания")
    email = models.CharField(blank=True, null=True, verbose_name="Эл. почта")
    phone = models.CharField(blank=True, null=True, verbose_name="Номер телефона")
    customers = models.ManyToManyField(Customer)
    affiliates = models.ManyToManyField(Affiliate)
    divisions = models.ManyToManyField(Division)
    objects_contact = models.ManyToManyField(Object)
    pqs = models.ManyToManyField(PQ)
    designers = models.ManyToManyField(Designer)
    intermediaries = models.ManyToManyField(Intermediary)

    class Meta:
        db_table = 'Contact'
        ordering = ["name"]
        verbose_name = "Контакт"
        verbose_name_plural = "Контакты"

    def __str__(self):
        return f"{self.name}"

def file_upload_path(instance, filename):
    # Получаем номер заказа из instance.order_number
    order_number = instance.order_number
    # Возвращаем путь для сохранения файла
    return os.path.join('order_files', str(order_number), 'otm', filename)


class FileOtm(models.Model):
    order_number = models.CharField(max_length=20, verbose_name="Номер заказа")
    file_otm = models.FileField(upload_to=file_upload_path, blank=True, null=True, verbose_name="Файлы от ОТМ")
    upload_time = models.DateTimeField(auto_now_add=True, verbose_name="Время загрузки файла")

    class Meta:
        db_table = 'FileOtm'
        ordering = ["file_otm"]
        verbose_name = "Файл от ОТМ"
        verbose_name_plural = "Файлы от ОТМ"

    def __str__(self):
        return f"{self.file_otm}"


class OrderPQ(models.Model):
    order = models.ForeignKey("Order", on_delete=models.CASCADE, verbose_name="Заказ")
    pq = models.ForeignKey("PQ", on_delete=models.CASCADE, verbose_name="Участник запроса")
    order_index = models.PositiveIntegerField(default=0, verbose_name="Порядок добавления")

    class Meta:
        db_table = 'OrderPQ'
        verbose_name = "Участник запроса в заказе"
        verbose_name_plural = "Участники запроса в заказах"
        ordering = ['order_index']


def number():
    no = Order.objects.aggregate(Max('order_number'))
    if not no or no['order_number__max'] is None:
        return 1
    else:
        return int(no.get('order_number__max', 0)) + 1


class Order(models.Model):
    NEW = 'N'
    PROD = 'P'
    COMPLETED = 'C'
    TRANSPORT = 'T'
    ARCHIVE = 'A'

    statuses = [
        (NEW, "Создан"),
        (PROD, "Производство"),
        (COMPLETED, "Собран"),
        (TRANSPORT, "Отгружен"),
        (ARCHIVE, "")
    ]

    order_number = models.PositiveIntegerField(blank=True, unique=True, verbose_name="Номер заказа", default=number)
    tender_number = models.CharField(blank=True, null=True, verbose_name="Номер тендера")
    order_status = models.CharField(blank=True, null=True, max_length=1, choices=statuses, default=NEW, verbose_name="Статус заказа")
    country = models.ForeignKey(Country, models.DO_NOTHING, blank=True, null=True, verbose_name="Страна",
                                related_name='countries')
    customer = models.ForeignKey(Customer, models.DO_NOTHING, blank=True, null=True, verbose_name="Заказчик")
    affiliates = models.ManyToManyField(Affiliate, blank=True, null=True, verbose_name="Филиалы")
    divisions = models.ManyToManyField(Division, blank=True, null=True, verbose_name="Производственные отделения")
    objects_order = models.ManyToManyField(Object, blank=True, null=True, verbose_name="Объекты")
    equipments = models.ManyToManyField(Equipment, blank=True, null=True, verbose_name="Оборудование")
    pqs = models.ManyToManyField("PQ", through=OrderPQ, blank=True, null=True, related_name="orders", verbose_name="Участники запроса")
    works = models.ManyToManyField(TypeOfWork, blank=True, null=True, verbose_name="Типы работ")
    contacts = models.ManyToManyField(Contact, blank=True, null=True, verbose_name="Контакты")
    intermediary = models.ForeignKey(Intermediary, models.DO_NOTHING, blank=True, null=True, verbose_name="Фирма-контрагент")
    designer = models.ForeignKey(Designer, models.DO_NOTHING, blank=True, null=True, verbose_name="Проектант")
    note = models.TextField(blank=True, null=True, verbose_name="Заметки")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Дата создания заказа")
    manager = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True, verbose_name="Менеджер по региону")
    start_date = models.DateField(verbose_name="Дата запуска в производство", blank=True, null=True)
    ship_date = models.DateField(verbose_name="Предполагаемая дата отгрузки", blank=True, null=True)
    file_otm = models.ManyToManyField(FileOtm, blank=True, null=True, verbose_name="Файлы от ОТМ")
    related_orders = models.ManyToManyField('self', blank=True, null=True, verbose_name="Связанные заказы")
    history = HistoricalRecords(m2m_fields=[related_orders, affiliates, divisions, objects_order, equipments, pqs, works, contacts])

    class Meta:
        db_table = 'Order'
        ordering = ["-order_number"]
        verbose_name = "заказ"
        verbose_name_plural = "! База заказов"

    def __str__(self):
        return f"{self.order_number}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class Contract(models.Model):
    STATUS_CHOICES = [
        ('not_paid', 'Не оплачено'),
        ('advance_paid', 'Аванс оплачен'),
        ('intermediate_payment_received', 'Промежуточная оплата поступила'),
        ('fully_paid', 'Полностью оплачен'),
    ]

    order = models.OneToOneField(Order, models.DO_NOTHING, blank=True, null=True, related_name='order')
    contract_number = models.CharField(max_length=100, unique=True, blank=True, null=True, verbose_name='Номер договора')
    contract_date = models.DateField(verbose_name="Дата заключения", blank=True, null=True)
    contract_status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='not_paid', verbose_name='Статус договора')
    advance = models.PositiveIntegerField(verbose_name='Аванс (%)', blank=True, null=True, default=0,  validators=[
        MinValueValidator(0),
        MaxValueValidator(100)
    ])
    intermediate_payment = models.PositiveIntegerField(verbose_name='Промежуточная оплата (%)',default=0,
                                                       blank=True, null=True, validators=[
        MinValueValidator(0),
        MaxValueValidator(100)
    ])
    post_payment = models.PositiveIntegerField(verbose_name='Постоплата (%)', default=0, blank=True, null=True,
                                               validators=[
        MinValueValidator(0),
        MaxValueValidator(100)
    ])
    contract_amount = models.DecimalField(max_digits=20, decimal_places=2, blank=True, null=True,
                                          verbose_name='Сумма договора')
    payment_deadline_days = models.PositiveIntegerField(verbose_name='Срок оплаты (дней)', blank=True, null=True,
                                                        validators=[
        MinValueValidator(0)
    ])
    history_contract = HistoricalRecords()

    class Meta:
        db_table = 'Contract'
        ordering = ["id"]
        verbose_name = "Договор"
        verbose_name_plural = "Договоры"

    def __str__(self):
        return self.contract_number


class Specification(models.Model):
    name = models.CharField(max_length=255, blank=True, null=True, verbose_name="Идентификатор спецификации")
    created_at = models.DateField(auto_now_add=True, blank=True, null=True, verbose_name="Дата создания")

    class Meta:
        db_table = 'Specification'
        ordering = ["created_at"]
        verbose_name = "Спецификация оборудования"
        verbose_name_plural = "Спецификации оборудования"

    def __str__(self):
        return self.name


class SpecificationDeviceGroup(models.Model):
    specification    = models.ForeignKey('Specification', on_delete=models.CASCADE, related_name='device_groups')
    object           = models.ForeignKey('Object',        on_delete=models.CASCADE, related_name='device_groups')
    device_category  = models.ForeignKey(DeviceCategory,on_delete=models.CASCADE, related_name='device_groups')
    project_coefficient  = models.DecimalField('Проектный %', max_digits=5, decimal_places=2, default=100)
    discount_coefficient = models.DecimalField('Скидочный %', max_digits=5, decimal_places=2, default=100)

    class Meta:
        db_table = 'SpecificationDeviceGroup'
        ordering = ["specification"]
        verbose_name = "Группа оборудования в спецификации"
        verbose_name_plural = "Группа оборудования в спецификации"
        unique_together = ('specification','object','device_category')


class TerminalInSpecification(models.Model):
    IN = 'Y'
    NOT_IN = 'N'

    in_cab = [
        (IN, "да"),
        (NOT_IN, "нет")
    ]

    spec_index = models.PositiveIntegerField(blank=True, null=True, verbose_name="Индекс терминала в спецификации")
    device_category = models.ForeignKey(DeviceCategory, on_delete=models.SET_NULL, null=True, blank=True)
    cabinet = models.ForeignKey("CabinetInSpecification", on_delete=models.SET_NULL, null=True, blank=True,
                                related_name='specification_terminals', verbose_name="Шкаф")
    specification = models.ForeignKey(Specification, on_delete=models.CASCADE, related_name='terminals',
                                      verbose_name="Спецификация")
    terminal_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    terminal_number = models.PositiveIntegerField(blank=True, null=True, db_index=True, verbose_name="Номер терминала")
    terminal = models.ForeignKey(DeviceRZA, models.DO_NOTHING, blank=True, null=True, verbose_name="Терминал")
    terminal_mod = models.ForeignKey(ModRZA, models.DO_NOTHING, blank=True, null=True, verbose_name="Модификация терминала")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='terminal_in_specifications')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала')
    terminal_size = models.ForeignKey(TerminalSize, models.DO_NOTHING, blank=True, null=True,
                                      verbose_name='Габариты терминала')
    terminal_port = models.ManyToManyField(TerminalPort, blank=True, verbose_name='Порты терминала')
    terminal_in_cab = models.CharField(blank=True, null=True, max_length=1, choices=in_cab,
                                       verbose_name="В составе шкафа")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов", related_name='specification_engineers')
    price_per_terminal = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                             verbose_name="Цена за единицу")
    total_price_terminal = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                               verbose_name="Цена")
    project_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                       verbose_name='Проектный % (override)')
    discount_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                        verbose_name='Скидочный % (override)')

    class Meta:
        db_table = 'TerminalInSpecification'
        ordering = ["id"]
        verbose_name = "Терминал в спецификации"
        verbose_name_plural = "! База терминалов в спецификациях"
        constraints = [
            models.UniqueConstraint(
                fields=['terminal', 'terminal_number'],
                name='unique_terminal_number_per_specification_device'
            )
        ]

    def __str__(self):
        return f"{self.terminal_number} {self.device_type} {self.terminal}"

    def clean(self):
        # Проверка уникальности перед сохранением
        if self.terminal and self.terminal_number:
            qs = TerminalInSpecification.objects.filter(
                terminal=self.terminal,
                terminal_number=self.terminal_number
            )
            if self.pk:
                qs = qs.exclude(pk=self.pk)

            if qs.exists():
                raise ValidationError(
                    f"Терминал {self.terminal} уже имеет номер {self.terminal_number}"
                )
        super().clean()

    def get_full_name(self):
        base_name = f"Терминал {self.terminal.rza_name_rod} Бреслер-0107" if self.terminal else "Терминал"
        code = f".{self.terminal.rza_code}" if self.terminal else ""
        mod = f".{self.terminal_mod.mod_code}" if self.terminal_mod else ""
        return f"{base_name}{code}{mod}"

    def save(self, *args, **kwargs):
        # 1) Валидируем входные данные
        self.full_clean()

        # 2) Берём из override, если задан, иначе — из группы (object + category)
        if self.project_coefficient_override is not None:
            proj_pc = self.project_coefficient_override / Decimal('100')
        else:
            grp = SpecificationDeviceGroup.objects.get_or_create(
                specification=self.specification,
                object=self.terminal_in_object,
                device_category=self.device_category,
                defaults={'project_coefficient': 100, 'discount_coefficient': 100}
            )[0]
            proj_pc = grp.project_coefficient / Decimal('100')

        if self.discount_coefficient_override is not None:
            disc_pc = self.discount_coefficient_override / Decimal('100')
        else:
            # grp уже загружен выше, если не было override
            disc_pc = grp.discount_coefficient / Decimal('100')

        # 3) Считаем итоговую цену и сохраняем в total_price_terminal
        base_price = self.price_per_terminal or Decimal('0')
        self.total_price_terminal = (base_price * proj_pc * disc_pc).quantize(Decimal('0.01'))

        # 4) Сохраняем
        super().save(*args, **kwargs)


class CabinetInSpecification(models.Model):
    spec_index = models.PositiveIntegerField(blank=True, null=True, verbose_name="Индекс шкафа в спецификации")
    device_category = models.ForeignKey(DeviceCategory, on_delete=models.SET_NULL, null=True, blank=True)
    specification = models.ForeignKey(Specification, on_delete=models.CASCADE, related_name='cabinets',
                                      verbose_name="Спецификация")
    cabinet_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    cabinet_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Номер шкафа")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='cabinet_in_specifications')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала')
    cabinet_construction = models.ForeignKey(CabinetConstruction, models.DO_NOTHING, blank=True, null=True,
                                             verbose_name="Конструктив шкафа")
    cabinet_base = models.ForeignKey(CabinetBase, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="Цоколь шкафа")
    cabinet_cable_entry = models.ForeignKey(CabinetCableEntry, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Ввод кабеля в шкаф")
    cabinet_door_option = models.ForeignKey(CabinetDoorOption, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Передняя / задняя шкафа")
    engineer_e3 = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                    verbose_name="Ответственный за Э3, Э4", related_name="specification_cabinet_engineer_e3")
    engineer_e7 = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                    verbose_name="Ответственный за Э7, СБ", related_name="specification_cabinet_engineer_e7")
    price_per_cabinet = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена за единицу")
    total_price_cabinet = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                              verbose_name="Цена")
    project_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                       verbose_name='Проектный % (override)')
    discount_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                        verbose_name='Скидочный % (override)')

    class Meta:
        db_table = 'CabinetInSpecification'
        ordering = ["id"]
        verbose_name = "Шкаф в спецификации"
        verbose_name_plural = "! База шкафов в спецификациях"

    def __str__(self):
        return f"{self.cabinet_number} {self.device_type}"

    def get_full_name(self):
        # Получаем названия терминалов в родительном падеже
        rza_names_rod = []
        unique_terminals = set()
        for terminal in self.specification_terminals.all():
            if terminal.terminal and terminal.terminal.rza_name_rod:
                if terminal.terminal.rza_name_rod not in unique_terminals:
                    rza_names_rod.append(terminal.terminal.rza_name_rod)
                    unique_terminals.add(terminal.terminal.rza_name_rod)

        # Формируем список функциональных кодов и модификаций
        key_parts = []
        unique_codes = set()
        for terminal in self.specification_terminals.all():
            if terminal.terminal and terminal.terminal.rza_code:
                if terminal.terminal.rza_code not in unique_codes:
                    code = terminal.terminal.rza_code
                    mod = terminal.terminal_mod.mod_code if terminal.terminal_mod else None
                    key_parts.append((code, mod))
                    unique_codes.add(terminal.terminal.rza_code)
                else:
                    mod = terminal.terminal_mod.mod_code if terminal.terminal_mod else None
                    key_parts.append(('', mod))

        # Формирование полного наименования
        name = f"Шкаф {', '.join(rza_names_rod)} Бреслер-0117"

        # Добавление функциональных кодов и модификаций
        key_str = ''
        for code, mod in key_parts:
            if code:
                key_str += f".{code}"
            if mod and mod != 'None':
                key_str += f".{mod}"

        name += key_str

        return name

    def save(self, *args, **kwargs):
        # 1) Валидация
        self.full_clean()

        # 2) Override или групповая запись
        if self.project_coefficient_override is not None:
            proj_pc = self.project_coefficient_override / Decimal('100')
        else:
            grp = SpecificationDeviceGroup.objects.get_or_create(
                specification=self.specification,
                object=self.cabinet_in_object,
                device_category=self.device_category,
                defaults={'project_coefficient': 100, 'discount_coefficient': 100}
            )[0]
            proj_pc = grp.project_coefficient / Decimal('100')

        if self.discount_coefficient_override is not None:
            disc_pc = self.discount_coefficient_override / Decimal('100')
        else:
            disc_pc = grp.discount_coefficient / Decimal('100')

        # 3) Подсчёт итоговой цены
        base_price = self.price_per_cabinet or Decimal('0')
        self.total_price_cabinet = (base_price * proj_pc * disc_pc).quantize(Decimal('0.01'))

        # 4) Сохраняем
        super().save(*args, **kwargs)


class TechnicalCommercialOffer(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'DRAFT', _('Черновик')
        UNDER_REVIEW = 'REVIEW', _('На согласовании')
        SENT = 'SENT', _('Отправлен')
        ACCEPTED = 'ACCEPTED', _('Принят')
        REJECTED = 'REJECTED', _('Отклонен')
        ARCHIVED = 'ARCHIVED', _('Архивный')

    DELIVERY_YES = 'Y'
    DELIVERY_NO = 'N'

    DELIVERY_CHOICES = [
        (DELIVERY_YES, "Есть доставка"),
        (DELIVERY_NO, "Без доставки"),
    ]

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT, verbose_name=_("Статус ТКП"),
                              db_index=True)
    order = models.ForeignKey(Order, models.DO_NOTHING, verbose_name="Заказ")
    pq = models.ForeignKey(PQ, models.DO_NOTHING, verbose_name="Участник запроса")
    offer_number = models.CharField(max_length=100, unique=True, blank=True, null=True, verbose_name="Номер ТКП")
    version = models.PositiveIntegerField(default=1, blank=True, null=True, verbose_name="Версия ТКП")
    created_at = models.DateField(auto_now_add=True, blank=True, null=True, verbose_name="Дата создания")
    expiration_days = models.PositiveIntegerField(default=30, blank=True, null=True, verbose_name="Срок действия (дней)")
    manager = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                limit_choices_to={'groups__name': 'менеджер по региону'},
                                verbose_name="Менеджер по региону")
    note = models.TextField(blank=True, null=True, verbose_name="Примечание")
    specification = models.ManyToManyField(Specification, blank=True, null=True,
                                      verbose_name="Спецификация оборудования")
    spec_advance = models.PositiveIntegerField(verbose_name='Аванс (%)', blank=True, null=True, default=0, validators=[
        MinValueValidator(0),
        MaxValueValidator(100)
    ])
    spec_intermediate_payment = models.PositiveIntegerField(verbose_name='Промежуточная оплата (%)', default=0,
                                                       blank=True, null=True, validators=[
            MinValueValidator(0),
            MaxValueValidator(100)
    ])
    spec_post_payment = models.PositiveIntegerField(verbose_name='Постоплата (%)', default=0, blank=True, null=True,
                                               validators=[
                                                   MinValueValidator(0),
                                                   MaxValueValidator(100)
                                               ])
    spec_contract_amount = models.DecimalField(max_digits=20, decimal_places=2, blank=True, null=True,
                                          verbose_name='Сумма договора')
    spec_payment_deadline_days = models.PositiveIntegerField(verbose_name='Срок оплаты (дней)', blank=True, null=True,
                                                        validators=[
                                                            MinValueValidator(0)
                                                        ])
    spec_production_time = models.PositiveIntegerField(verbose_name='Срок изготовления (дней)', blank=True, null=True,
                                                             validators=[
                                                                 MinValueValidator(0)
                                                             ])
    spec_works = models.ManyToManyField(TypeOfWork, blank=True, null=True, verbose_name="Работы")
    delivery = models.CharField(
        max_length=1,
        choices=DELIVERY_CHOICES,
        default=DELIVERY_NO,
        verbose_name="Доставка"
    )
    additional_conditions = models.TextField(blank=True, null=True, verbose_name="Дополнительные условия")
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, verbose_name='Ставка НДС (%)', blank=True,
                                   null=True, default=0, validators=[
        MinValueValidator(0),
        MaxValueValidator(100)
    ])
    delivery_city = models.ForeignKey(City, models.SET_NULL, blank=True, null=True, verbose_name="Город доставки")

    class Meta:
        db_table = 'TechnicalCommercialOffer'
        ordering = ["offer_number"]
        verbose_name = "Технико-коммерческое предложение"
        verbose_name_plural = "Технико-коммерческие предложения"

    def __str__(self):
        return self.offer_number

    def get_status_display(self):
        return dict(self.Status.choices).get(self.status)

    def get_status_info(self):
        """Возвращает расширенную информацию о статусе"""
        status_info = {
            self.Status.DRAFT: {
                'color': 'secondary',
                'icon': 'fa-edit',
                'description': _('Черновик можно редактировать')
            },
            self.Status.UNDER_REVIEW: {
                'color': 'warning',
                'icon': 'fa-clock',
                'description': _('Находится на согласовании у руководства')
            },
            self.Status.SENT: {
                'color': 'info',
                'icon': 'fa-paper-plane',
                'description': _('Отправлен клиенту, ожидает ответа')
            },
            self.Status.ACCEPTED: {
                'color': 'success',
                'icon': 'fa-check-circle',
                'description': _('Принят клиентом, переход к договору')
            },
            self.Status.REJECTED: {
                'color': 'danger',
                'icon': 'fa-times-circle',
                'description': _('Отклонен клиентом или руководством')
            },
            self.Status.ARCHIVED: {
                'color': 'dark',
                'icon': 'fa-archive',
                'description': _('В архиве, доступен только для просмотра')
            }
        }
        return status_info.get(self.status, {})

    def save(self, *args, **kwargs):
        if not self.offer_number:
            # Найти порядок участника запроса
            pq_order = OrderPQ.objects.get(order=self.order, pq=self.pq).order_index

            # Проверить существующие ТКП для того же заказа и участника
            existing_tco = TechnicalCommercialOffer.objects.filter(order=self.order, pq=self.pq).order_by('-version')

            if existing_tco.exists():
                # Если уже есть ТКП, взять максимальную версию и увеличить её на 1
                self.version = existing_tco.first().version + 1
            else:
                # Если нет существующих ТКП, установить версию по умолчанию
                self.version = 1

            # Формирование номера ТКП: XXXX/Y-Z
            self.offer_number = f"{self.order.order_number}/{pq_order}-{self.version}"

        super().save(*args, **kwargs)


class TerminalInOrder(models.Model):
    IN = 'Y'
    NOT_IN = 'N'

    in_cab = [
        (IN, "да"),
        (NOT_IN, "нет")
    ]

    cabinet = models.ForeignKey("CabinetInOrder", on_delete=models.SET_NULL, null=True, blank=True,
                                related_name='order_terminals', verbose_name="Шкаф")
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    terminal_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    terminal_number = models.PositiveIntegerField(blank=True, null=True, db_index=True, verbose_name="Номер терминала")
    terminal = models.ForeignKey(DeviceRZA, models.DO_NOTHING, blank=True, null=True, verbose_name="Терминал")
    terminal_mod = models.ForeignKey(ModRZA, models.DO_NOTHING, blank=True, null=True, verbose_name="Модификация терминала")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='terminal_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала')
    terminal_size = models.ForeignKey(TerminalSize, models.DO_NOTHING, blank=True, null=True,
                                      verbose_name='Габариты терминала')
    terminal_port = models.ManyToManyField(TerminalPort, blank=True, null=True, verbose_name='Порты терминала')
    terminal_in_cab = models.CharField(blank=True, null=True, max_length=1, choices=in_cab,
                                       verbose_name="В составе шкафа")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов", related_name='terminal_engineers')
    price_per_terminal = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                             verbose_name="Цена за единицу")
    total_price_terminal = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                               verbose_name="Цена")

    class Meta:
        db_table = 'TerminalInOrder'
        ordering = ["id"]
        verbose_name = "Терминал"
        verbose_name_plural = "! База отгруженных терминалов"
        constraints = [
            models.UniqueConstraint(
                fields=['terminal', 'terminal_number'],
                name='unique_terminal_number_per_device'
            )
        ]

    def __str__(self):
        return f"{self.terminal_number} {self.device_type} {self.terminal}"

    def clean(self):
        # Проверка уникальности перед сохранением
        if self.terminal and self.terminal_number:
            qs = TerminalInOrder.objects.filter(
                terminal=self.terminal,
                terminal_number=self.terminal_number
            )
            if self.pk:
                qs = qs.exclude(pk=self.pk)

            if qs.exists():
                raise ValidationError(
                    f"Терминал {self.terminal} уже имеет номер {self.terminal_number}"
                )
        super().clean()

    def save(self, *args, **kwargs):
        self.full_clean()   # Вызываем полную валидацию
        super().save(*args, **kwargs)


class CabinetInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    cabinet_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    cabinet_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Номер шкафа")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='cabinet_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала')
    cabinet_construction = models.ForeignKey(CabinetConstruction, models.DO_NOTHING, blank=True, null=True,
                                             verbose_name="Конструктив шкафа")
    cabinet_base = models.ForeignKey(CabinetBase, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="Цоколь шкафа")
    cabinet_cable_entry = models.ForeignKey(CabinetCableEntry, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Ввод кабеля в шкаф")
    cabinet_door_option = models.ForeignKey(CabinetDoorOption, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Передняя / задняя шкафа")
    engineer_e3 = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                    verbose_name="Ответственный за Э3, Э4", related_name="cabinet_engineer_e3")
    engineer_e7 = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                    verbose_name="Ответственный за Э7, СБ", related_name="cabinet_engineer_e7")
    price_per_cabinet = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена за единицу")
    total_price_cabinet = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                              verbose_name="Цена")

    class Meta:
        db_table = 'CabinetInOrder'
        ordering = ["id"]
        verbose_name = "Шкаф"
        verbose_name_plural = "! База отгруженных шкафов"

    def __str__(self):
        return f"{self.cabinet_number} {self.device_type}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class PanelInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    panel_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    panel_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Номер шкафа")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='panel_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    terminal = models.ManyToManyField(TerminalInOrder, verbose_name="Терминалы", related_name="panel_terminals")
    panel_mod = models.CharField(blank=True, null=True, verbose_name="Модификация шкафа")
    supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала')
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный инженер", related_name="panel_engineers")
    price_per_panel = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                          verbose_name="Цена за единицу")
    total_price_panel = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена")

    class Meta:
        db_table = 'PanelInOrder'
        ordering = ["id"]
        verbose_name = "Ячейка/Панель"
        verbose_name_plural = "! База отгруженных ячеек/панелей"

    def __str__(self):
        return f"{self.panel_number} {self.device_type} {self.terminal}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class PowerDeviceInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    power_device_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    power_device_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    power_device = models.ForeignKey(DevicePOWER, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="Силовое оборудование")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='power_device_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name="power_device_engineers")
    price_per_power = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                          verbose_name="Цена за единицу")
    total_price_power = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена")

    class Meta:
        db_table = 'PowerDeviceInOrder'
        ordering = ["id"]
        verbose_name = "Силовое оборудование"
        verbose_name_plural = "! База отгруженного силового оборудования"

    def __str__(self):
        return f"{self.power_device_number} {self.device_type} {self.power_device}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class NkuInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    nku_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    nku_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    nku = models.ForeignKey(DeviceNKU, models.DO_NOTHING, blank=True, null=True, verbose_name="НКУ")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='nku_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов", related_name='nku_engineers')
    price_per_nku = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                        verbose_name="Цена за единицу")
    total_price_nku = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                          verbose_name="Цена")

    class Meta:
        db_table = 'NkuInOrder'
        ordering = ["id"]
        verbose_name = "НКУ"
        verbose_name_plural = "! База отгруженных НКУ"

    def __str__(self):
        return f"{self.nku_number} {self.device_type} {self.nku}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class InbresInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    nku_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    inbres_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    inbres = models.ForeignKey(DeviceINBRES, models.DO_NOTHING, blank=True, null=True,
                               verbose_name="Оборудование АСУ ТП")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='inbres_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов", related_name='inbres_engineers')
    price_per_inbres = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                           verbose_name="Цена за единицу")
    total_price_inbres = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                             verbose_name="Цена")

    class Meta:
        db_table = 'InbresInOrder'
        ordering = ["id"]
        verbose_name = "Оборудование АСУ ТП"
        verbose_name_plural = "! База отгруженного оборудования АСУ ТП"

    def __str__(self):
        return f"{self.inbres_number} {self.device_type} {self.inbres}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class RelatedDeviceInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    related_device_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    related_device_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    related_device = models.ForeignKey(DeviceRelated, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name="Сопутствующее оборудование")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='related_device_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name='related_device_engineers')
    price_per_related = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена за единицу")
    total_price_related = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                              verbose_name="Цена")

    class Meta:
        db_table = 'RelatedDeviceInOrder'
        ordering = ["id"]
        verbose_name = "Сопутствующее оборудование"
        verbose_name_plural = "! База отгруженного сопутствующего оборудования"

    def __str__(self):
        return f"{self.related_device_number} {self.device_type} {self.related_device}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class SoftInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    soft_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    soft_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    soft = models.ForeignKey(DeviceSoft, models.DO_NOTHING, blank=True, null=True,
                             verbose_name="Программное обеспечение")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='soft_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name='soft_engineers')
    price_per_soft = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                         verbose_name="Цена за единицу")
    total_price_soft = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                           verbose_name="Цена")

    class Meta:
        db_table = 'SoftInOrder'
        ordering = ["id"]
        verbose_name = "Программное обеспечение"
        verbose_name_plural = "! База отгруженного ПО"

    def __str__(self):
        return f"{self.soft_number} {self.device_type} {self.soft}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class ZipTerminalInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    zip_terminal_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    zip_terminal_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    zip_terminal = models.ForeignKey(DeviceTerminalZIP, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="ЗИП терминала")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='zip_terminal_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name='zip_terminal_engineers')
    price_per_zipter = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                           verbose_name="Цена за единицу")
    total_price_zipter = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                             verbose_name="Цена")

    class Meta:
        db_table = 'ZipTerminalInOrder'
        ordering = ["id"]
        verbose_name = "ЗИП терминала"
        verbose_name_plural = "! База отгруженного ЗИП терминала"

    def __str__(self):
        return f"{self.zip_terminal_number} {self.device_type} {self.zip_terminal}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class ZipCabinetInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    zip_cabinet_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    zip_cabinet_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    zip_cabinet = models.ForeignKey(DeviceTerminalZIP, models.DO_NOTHING, blank=True, null=True,
                                    verbose_name="ЗИП шкафа")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='zip_cabinet_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name='zip_cabinet_engineers')
    price_per_zipcab = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                           verbose_name="Цена за единицу")
    total_price_zipcab = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                             verbose_name="Цена")

    class Meta:
        db_table = 'ZipCabinetInOrder'
        ordering = ["id"]
        verbose_name = "ЗИП шкафа"
        verbose_name_plural = "! База отгруженного ЗИП шкафа"

    def __str__(self):
        return f"{self.zip_cabinet_number} {self.device_type} {self.zip_cabinet}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class OtherDeviceInOrder(models.Model):
    order_number = models.ForeignKey(Order, models.DO_NOTHING, blank=True, null=True, verbose_name="Номер заказа")
    other_device_in_object = models.ForeignKey(Object, models.DO_NOTHING, blank=True, null=True, verbose_name="Объект")
    other_device_number = models.PositiveIntegerField(blank=True, null=True, verbose_name="Серийный номер")
    other_device = models.ForeignKey(DeviceTerminalZIP, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="Прочее оборудование")
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='other_device_in_orders')
    device_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True, verbose_name="Тип устройства")
    engineer = models.ForeignKey(User, models.DO_NOTHING, blank=True, null=True,
                                 verbose_name="Ответственный за подготовку файлов",
                                 related_name='other_device_engineers')
    price_per_other = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                          verbose_name="Цена за единицу")
    total_price_other = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                            verbose_name="Цена")

    class Meta:
        db_table = 'OtherDeviceInOrder'
        ordering = ["id"]
        verbose_name = "Прочее оборудование"
        verbose_name_plural = "! База отгруженного прочего оборудования"

    def __str__(self):
        return f"{self.other_device_number} {self.device_type} {self.other_device}"

    def save(self, *args, **kwargs):
        self.last_updated_dt = datetime.now()
        super().save(*args, **kwargs)


class UserAction(models.Model):
    timestamp = models.DateTimeField(auto_now_add=True)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, default=None)
    action_type = models.CharField(max_length=100, blank=True, null=True)
    field_changed = models.CharField(blank=True, null=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, default=None)