from tabnanny import verbose
import os

from django.db import models
from datetime import datetime
from users.models import User

from treebeard.mp_tree import MP_Node

from django.db.models.signals import post_delete
from django.dispatch import receiver
from django.core.exceptions import ValidationError


class DeviceClass(models.Model):
    device_class = models.CharField(max_length=350, blank=True, null=True, verbose_name='Вид устройства')

    class Meta:
        db_table = 'DeviceClass'
        ordering = ["id"]
        verbose_name = 'Вид устройства'
        verbose_name_plural = 'Виды устройства'

    def __str__(self):
        return f"{self.device_class}"


class DeviceType(models.Model):
    device_type = models.CharField(max_length=150, blank=True, null=True, verbose_name='Тип устройства')
    device_type_code = models.CharField(max_length=150, blank=True, null=True, verbose_name='Код типа устройства')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='device_types')

    class Meta:
        db_table = 'DeviceType'
        ordering = ["id"]
        verbose_name = 'Тип устройства'
        verbose_name_plural = 'Типы устройств'

    def __str__(self):
        return f"{self.device_type}"


class DeviceCategory(models.Model):
    device_category = models.CharField(max_length=350, blank=True, null=True, verbose_name='Категория устройства')

    class Meta:
        db_table = 'DeviceCategory'
        ordering = ["device_category"]
        verbose_name = 'Категория устройства'
        verbose_name_plural = 'Категории устройств'

    def __str__(self):
        return f"{self.device_category}"


# Подкатегория 1
class DeviceSubcategoryOne(models.Model):
    name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Название подкатегории')
    device_category = models.ForeignKey(DeviceCategory, models.CASCADE, blank=True, null=True, verbose_name="Категория",
                                        related_name="subcategories_one")

    class Meta:
        db_table = 'DeviceSubcategoryOne'
        ordering = ['name']
        verbose_name = "Подкатегория"
        verbose_name_plural = "Подкатегории"

    def __str__(self):
        return f"{self.name}"


# Подкатегория 2 (возможно в будущем пригодится)
class DeviceSubcategoryTwo(models.Model):
    name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Название подкатегории (2)')
    device_subcategory_one = models.ForeignKey(DeviceSubcategoryOne, models.CASCADE, blank=True, null=True,
                                               verbose_name="Подкатегория(1)", related_name="subcategories_two")

    class Meta:
        db_table = 'DeviceSubcategoryTwo'
        ordering = ['name']
        verbose_name = "Подкатегория (2)"
        verbose_name_plural = "Подкатегории (2)"

    def __str__(self):
        return f"{self.name}"


class VoltageClass(models.Model):
    voltage_class = models.CharField(max_length=350, blank=True, null=True,
                                     verbose_name='Классификация сетей по напряжению')
    voltage_class_name = models.CharField(max_length=350, blank=True, null=True,
                                          verbose_name='Название класса сети')

    class Meta:
        db_table = 'VoltageClass'
        ordering = ["voltage_class"]
        verbose_name = 'Классификация сетей по напряжению'
        verbose_name_plural = 'Классификация сетей по напряжению'

    def __str__(self):
        return f"{self.voltage_class}"


class DeviceRZA(models.Model):
    rza_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование устройства')
    rza_name_rod = models.CharField(max_length=350, blank=True, null=True,
                                    verbose_name='Наименование устройства в родительском падеже')
    rza_short_name = models.CharField(max_length=250, blank=True, null=True,
                                      verbose_name='Сокращенное наименование устройства')
    rza_code = models.CharField(max_length=350, blank=True, null=True, verbose_name='Функциональный код устройства')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='rza_names')
    device_type = models.ManyToManyField(DeviceType)
    device_category = models.ForeignKey(DeviceCategory, models.DO_NOTHING, blank=True, null=True,
                                        verbose_name="Категория устройства", related_name='device_categories')
    voltage_class = models.ManyToManyField(VoltageClass, blank=True, verbose_name="Класс напряжения")

    class Meta:
        db_table = 'DeviceRZA'
        ordering = ["rza_code"]
        verbose_name = 'Устройства на базе терминалов РЗА'
        verbose_name_plural = 'Устройства на базе терминалов РЗА'

    def __str__(self):
        return f"{self.rza_code}"

    def add(self, device_name):
        pass


class ModRZA(models.Model):
    mod_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование модификации')
    mod_code = models.CharField(max_length=350, blank=True, null=True, verbose_name='Код модификации')
    alter_mod_code = models.CharField(max_length=1000, blank=True, null=True,
                                      verbose_name='Альтернативный код модификации')
    SEC_mod_code = models.CharField(max_length=500, blank=True, null=True, verbose_name='Код модификации согласно ШЭТ')
    device_rza = models.ForeignKey(DeviceRZA, models.DO_NOTHING, blank=True, null=True, verbose_name='Устройство РЗА')

    class Meta:
        db_table = 'ModRZA'
        ordering = ["id"]
        verbose_name = 'Модификации устройств РЗА'
        verbose_name_plural = 'Модификации устройств РЗА'
        constraints = [
            models.UniqueConstraint(fields=['device_rza', 'mod_code'], name='unique_mod_code_for_rza')
        ]

    def __str__(self):
        return f"{self.mod_code}"


class DevicePOWER(models.Model):
    power_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование силового оборуд-ия')
    power_name_rod = models.CharField(max_length=350, blank=True, null=True,
                                      verbose_name='Наименование силового оборуд-ия в род. падеже')
    power_short_name = models.CharField(max_length=250, blank=True, null=True,
                                        verbose_name='Сокращенное наименование силового оборуд-ия')
    power_mod = models.CharField(max_length=500, blank=True, null=True, verbose_name='Модификация силового оборуд-ия')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='power_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DevicePOWER'
        ordering = ["power_name"]
        verbose_name = 'Силовое оборудование'
        verbose_name_plural = 'Силовое оборудование'

    def __str__(self):
        return f"{self.power_name} {self.power_short_name} {self.power_mod}"


class DeviceNKU(models.Model):
    nku_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование НКУ')
    nku_name_rod = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование НКУ в род. падеже')
    nku_short_name = models.CharField(max_length=250, blank=True, null=True,
                                      verbose_name='Сокращенное наименование НКУ')
    nku_mod = models.CharField(max_length=500, blank=True, null=True, verbose_name='Модификация НКУ')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='nku_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceNKU'
        ordering = ["nku_name"]
        verbose_name = 'НКУ'
        verbose_name_plural = 'НКУ'

    def __str__(self):
        return f"{self.nku_name} {self.nku_short_name} {self.nku_mod}"


class DeviceINBRES(models.Model):
    inbres_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование устройств ИНБРЭС')
    inbres_short_name = models.CharField(max_length=250, blank=True, null=True,
                                         verbose_name='Сокращенное наименование устройств ИНБРЭС')
    inbres_mod = models.CharField(max_length=500, blank=True, null=True, verbose_name='Модификация устройств ИНБРЭС')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='inbres_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceINBRES'
        ordering = ["inbres_name"]
        verbose_name = 'ИНБРЭС'
        verbose_name_plural = 'ИНБРЭС'

    def __str__(self):
        return f"{self.inbres_name} {self.inbres_short_name} {self.inbres_mod}"


class DeviceRelated(models.Model):
    related_name = models.CharField(max_length=350, blank=True, null=True,
                                    verbose_name='Наименование сопутствующего оборудования')
    related_short_name = models.CharField(max_length=250, blank=True, null=True,
                                          verbose_name='Сокращенное наименование сопутствующего оборудования')
    related_mod = models.CharField(max_length=500, blank=True, null=True,
                                   verbose_name='Модификация сопутствующего оборудования')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='accompanying_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceRelated'
        ordering = ["id"]
        verbose_name = 'Сопутствующее оборудование'
        verbose_name_plural = 'Сопутствующее оборудование'

    def __str__(self):
        return f"{self.related_name} {self.related_short_name} {self.related_mod}"


class DeviceSoft(models.Model):
    soft_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Название ПО')
    soft_short_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Короткое название ПО')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='soft_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceSoft'
        ordering = ["soft_name"]
        verbose_name = 'Софт для работы с терминалом'
        verbose_name_plural = 'Софт для работы с терминалом'

    def __str__(self):
        return f"{self.soft_name} {self.soft_short_name}"


class DeviceTerminalZIP(models.Model):
    terminal_zip_name = models.CharField(max_length=350, blank=True, null=True,
                                         verbose_name='Наименование ЗИП терминала')
    terminal_zip_code = models.CharField(max_length=350, blank=True, null=True,
                                         verbose_name='Обозначение ЗИП терминала')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='terminal_zip_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceTerminalZIP'
        ordering = ["terminal_zip_name"]
        verbose_name = 'ЗИП терминала'
        verbose_name_plural = 'ЗИП для терминала'

    def __str__(self):
        return f"{self.terminal_zip_name} {self.terminal_zip_code}"


class DeviceCabinetZIP(models.Model):
    cabinet_zip_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Наименование ЗИП шкафа')
    cabinet_zip_code = models.CharField(max_length=350, blank=True, null=True, verbose_name='Обозначение ЗИП шкафа')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='cabinet_zip_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceCabinetZIP'
        ordering = ["cabinet_zip_name"]
        verbose_name = 'ЗИП шкафа'
        verbose_name_plural = 'ЗИП шкафа'

    def __str__(self):
        return f"{self.cabinet_zip_name} {self.cabinet_zip_code}"


class DeviceOther(models.Model):
    other_device_name = models.CharField(max_length=350, blank=True, null=True,
                                         verbose_name='Название прочего оборудования')
    device_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='other_device_names')
    device_type = models.ManyToManyField(DeviceType)

    class Meta:
        db_table = 'DeviceOther'
        ordering = ["other_device_name"]
        verbose_name = 'Прочее оборудование'
        verbose_name_plural = 'Прочее оборудование'

    def __str__(self):
        return f"{self.other_device_name}"


class DeviceSupplyVoltage(models.Model):
    supply_voltage = models.CharField(max_length=350, blank=True, null=True,
                                      verbose_name='Напряжение питания')

    class Meta:
        db_table = 'DeviceSupplyVoltage'
        ordering = ["supply_voltage"]
        verbose_name = 'Напряжение питания устройства'
        verbose_name_plural = 'Варианты напряжения питания устройств'

    def __str__(self):
        return f"{self.supply_voltage}"


class TerminalSize(models.Model):
    terminal_size = models.CharField(max_length=350, blank=True, null=True, verbose_name='Габариты терминала')
    terminal_size_code = models.CharField(max_length=350, blank=True, null=True,
                                          verbose_name='Обозначение габаритов терминала')

    class Meta:
        db_table = 'TerminalSize'
        ordering = ["terminal_size"]
        verbose_name = 'Габариты терминала'
        verbose_name_plural = '9. Варианты габаритов терминала'

    def __str__(self):
        return f"{self.terminal_size}"


class TerminalPort(models.Model):
    terminal_port = models.CharField(max_length=350, blank=True, null=True, verbose_name='Порты связи терминала')
    terminal_port_code = models.CharField(max_length=350, blank=True, null=True,
                                          verbose_name='Обозначение портов связи терминала')
    terminal_port_location = models.CharField(max_length=350, blank=True, null=True, verbose_name='Место установки')

    class Meta:
        db_table = 'TerminalPort'
        ordering = ["terminal_port"]
        verbose_name = 'Порт связи терминала'
        verbose_name_plural = 'Варианты портов связи терминала'

    def __str__(self):
        return f"{self.terminal_port}"


class CabinetConstruction(models.Model):
    cabinet_construction = models.CharField(max_length=350, blank=True, null=True, verbose_name='Конструктив шкафа')

    class Meta:
        db_table = 'CabinetConstruction'
        ordering = ["cabinet_construction"]
        verbose_name = 'Конструктив шкафа'
        verbose_name_plural = 'Варианты конструктива шкафов'

    def __str__(self):
        return f"{self.cabinet_construction}"


class CabinetBase(models.Model):
    cabinet_base = models.CharField(max_length=350, blank=True, null=True, verbose_name='Цоколь шкафа')

    class Meta:
        db_table = 'CabinetBase'
        ordering = ["cabinet_base"]
        verbose_name = 'Цоколь шкафа'
        verbose_name_plural = 'Варианты цоколей шкафа'

    def __str__(self):
        return f"{self.cabinet_base}"


class CabinetCableEntry(models.Model):
    cabinet_cable_entry = models.CharField(max_length=350, blank=True, null=True, verbose_name='Ввод кабелей в шкаф')

    class Meta:
        db_table = 'CabinetCableEntry'
        ordering = ["cabinet_cable_entry"]
        verbose_name = 'Ввод кабелей в шкаф'
        verbose_name_plural = 'Варианты ввода кабелей в шкаф'

    def __str__(self):
        return f"{self.cabinet_cable_entry}"


class CabinetDoorOption(models.Model):
    cabinet_door_option = models.CharField(max_length=350, blank=True, null=True, verbose_name='Передняя / задняя дверь')

    class Meta:
        db_table = 'CabinetDoorOption'
        ordering = ["cabinet_door_option"]
        verbose_name = 'Передняя / задняя дверь'
        verbose_name_plural = 'Варианты исполнения дверей шкафа'

    def __str__(self):
        return f"{self.cabinet_door_option}"


class Parameter(MP_Node):
    PARAMETER_TYPE = [
        ('select', 'Выбор из списка'),
        ('custom', 'Пользовательское значение'),
        ('composite', 'Составной параметр'),
    ]

    name = models.CharField(max_length=350, verbose_name='Название')
    _is_leaf = models.BooleanField(default=True, db_column='is_leaf', verbose_name='Is Leaf')
    depth = models.PositiveIntegerField(editable=False, verbose_name='Глубина дерева')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания') # для сортировки в будущем
    comment = models.TextField(null=True, blank=True, verbose_name='Примечание')
    parameter_type = models.CharField(
        max_length=20,
        choices=PARAMETER_TYPE,
        default='select',
        verbose_name='Тип параметра'
    )
    can_add_multiple = models.BooleanField(default=False, verbose_name='Можно добавлять несколько')

    node_order_by = ['name']

    class Meta:
        db_table = 'Parameter'
        ordering = ['id']
        verbose_name = 'Параметр'
        verbose_name_plural = 'Params. Параметры'

    def __str__(self):
        return f"{self.name}"

    def is_leaf(self):
        return self._is_leaf

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        explicitly_set_non_leaf = is_new and not self._is_leaf
        super().save(*args, **kwargs)
        if not is_new or explicitly_set_non_leaf:
            self._is_leaf = not self.get_children().exists()
            Parameter.objects.filter(pk=self.pk).update(_is_leaf=self._is_leaf)

    def delete(self, *args, **kwargs):
        #удаляем всех потомков
        descendants = self.get_descendants()
        for descendant in descendants:
            descendant.delete()

        #удаляем сам объект
        super(Parameter, self).delete(*args, **kwargs)

    @classmethod
    def add_root(cls, **kwargs):
        instance = super().add_root(**kwargs)
        if not kwargs.get('_is_leaf', True):
            instance._is_leaf = False
            instance.save()
        return instance

    def add_child(self, **kwargs):
        child = super().add_child(**kwargs)
        self._is_leaf = False
        self.save()
        return child


class ParameterValue(models.Model):
    parameter = models.ForeignKey(Parameter, models.DO_NOTHING, related_name='values', verbose_name='Параметры')
    value = models.CharField(max_length=350, blank=True, null=True, verbose_name='Значение')
    is_custom_value = models.BooleanField(default=False, verbose_name='Ввести своё значение')

    class Meta:
        db_table = 'ParameterValue'
        ordering = ['id']
        verbose_name = 'Значение параметра'
        verbose_name_plural = 'Params. Значения параметров'

    def __str__(self):
        return f"{self.parameter.name}: {self.value}"


class DeviceRZAParameter(models.Model):
    device_rza = models.ForeignKey(DeviceRZA, on_delete=models.CASCADE, related_name='device_parameters')
    parameter = models.ForeignKey(Parameter, on_delete=models.CASCADE, related_name='device_rza_assignments')
    price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True, verbose_name="Цена")

    class Meta:
        db_table = 'DeviceRZAParameter'
        unique_together = ('device_rza', 'parameter')
        verbose_name = 'Связь параметра с серией'
        verbose_name_plural = 'Params. Параметры для серий'

    def __str__(self):
        return f"{self.device_rza} - {self.parameter.name}"


class ModRZAParameter(models.Model):
    mod_rza = models.ForeignKey(ModRZA, on_delete=models.CASCADE, related_name='mod_parameters')
    parameter = models.ForeignKey(Parameter, on_delete=models.CASCADE, related_name='mod_rza_assignments')
    price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True, verbose_name="Цена")

    class Meta:
        db_table = 'ModRZAParameter'
        unique_together = ('mod_rza', 'parameter')
        verbose_name = 'Связь параметра с модификацией'
        verbose_name_plural = 'Params. Параметры для модификаций'

    def __str__(self):
        return f"{self.mod_rza} - {self.parameter.name}"


class TerminalParameter(models.Model):
    terminal = models.ForeignKey('main.TerminalInOrder', models.DO_NOTHING, related_name='parameters', verbose_name='Терминал')
    parameter_value = models.ForeignKey(ParameterValue, models.DO_NOTHING, null=True, blank=True,
                                        related_name='terminal', verbose_name='Параметры')
    custom_value = models.CharField(max_length=350, blank=True, null=True, verbose_name='Пользовательское значение')
    group_id = models.UUIDField(null=True, blank=True, verbose_name='ID группы составного параметра')

    class Meta:
        unique_together = ('terminal', 'parameter_value', 'group_id')
        db_table = 'TerminalParameter'
        ordering = ['id']
        verbose_name = 'Параметры терминала'
        verbose_name_plural = 'Params. База параметров заказанных терминалов'

    def __str__(self):
        display_value = self.custom_value if self.parameter_value.is_custom_value else self.parameter_value.value
        return f"{self.terminal.terminal_number} - {self.parameter_value.parameter.name}: {display_value}"

    def terminal_number(self):
        return self.terminal.terminal_number

    terminal_number.short_description = 'Номер терминала'
    terminal_number.admin_order_field = 'terminal__terminal_number'

    def rza_code(self):
        return self.terminal.terminal.rza_code

    rza_code.short_description = 'Серия терминала'
    rza_code.admin_order_field = 'terminal__terminal__rza_code'

    def mod_rza(self):
        return self.terminal.terminal_mod.mod_code

    mod_rza.short_description = 'Модификация'
    mod_rza.admin_order_field = 'terminal__terminal_mod__mod_code'

    def parameter(self):
        return self.parameter_value.parameter.name

    parameter.short_description = 'Параметры'
    parameter.admin_order_field = 'parameter_value__parameter__name'

    def value(self):
        return self.parameter_value.value

    value.short_description = 'Значение'
    value.admin_order_field = 'parameter_value__value'


# Модель для шаблонов составных параметров
class CompositeParameterTemplate(models.Model):
    parameter = models.ForeignKey(Parameter, on_delete=models.CASCADE, related_name='composite_templates',
                                  verbose_name='Составной параметр')
    name = models.CharField(max_length=350, verbose_name='Название шаблона')

    class Meta:
        db_table = 'CompositeParameterTemplate'
        verbose_name = 'Шаблон составного параметра'
        verbose_name_plural = 'Params. Шаблоны составных параметров'

    def __str__(self):
        return f"{self.parameter.name}: {self.name}"


# Модель для подпараметров составного параметра
class CompositeParameterField(models.Model):
    FIELD_TYPE_CHOICES = [
        ('text', 'Текстовое поле'),
        ('number', 'Числовое поле'),
        ('select', 'Выбор из списка'),
    ]

    composite_parameter = models.ForeignKey(Parameter, on_delete=models.CASCADE, related_name='composite_fields',
                                            verbose_name='Составной параметр')
    name = models.CharField(max_length=350, verbose_name='Название поля')
    field_type = models.CharField(max_length=20, choices=FIELD_TYPE_CHOICES, default='text',
                                  verbose_name='Тип поля')
    order = models.PositiveIntegerField(default=0, verbose_name='Порядок отображения')

    # Новое поле - связь с параметром для выбора значений
    select_parameter = models.ForeignKey(
        Parameter,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='used_in_composite_fields',
        verbose_name='Параметр для выбора значений',
        help_text='Только для полей типа "Выбор из списка"'
    )

    class Meta:
        db_table = 'CompositeParameterField'
        ordering = ['order']
        verbose_name = 'Поле составного параметра'
        verbose_name_plural = 'Params. Поля составных параметров'

    def __str__(self):
        return f"{self.composite_parameter.name}: {self.name}"


# Модель для значений полей составного параметра
class CompositeFieldValue(models.Model):
    terminal_parameter = models.ForeignKey(TerminalParameter, on_delete=models.CASCADE,
                                           related_name='composite_values',
                                           verbose_name='Связь с терминалом')
    field = models.ForeignKey(CompositeParameterField, on_delete=models.CASCADE,
                              verbose_name='Поле составного параметра')
    value = models.CharField(max_length=350, verbose_name='Значение')

    class Meta:
        db_table = 'CompositeFieldValue'
        unique_together = ('terminal_parameter', 'field')
        verbose_name = 'Значение поля составного параметра'
        verbose_name_plural = 'Params. Значения полей составных параметров'

    def __str__(self):
        return f"{self.field.name}: {self.value}"


class ComponentType(models.Model):
    """Модель типов терминалов"""
    name = models.CharField(max_length=350, unique=True, verbose_name='Название типа компонента')

    def __str__(self):
        return self.name

    class Meta:
        db_table = 'ComponentType'
        verbose_name = 'Тип компонента'
        verbose_name_plural = 'Типы компонентов'


class DeviceComponent(models.Model):
    """Модель компонентов терминала (универсальная)"""
    produx_id = models.IntegerField(default=0, verbose_name='Идентификатор в БД ProdUX')
    component_name = models.CharField(max_length=500, verbose_name='Наименование компонента')
    component_type = models.ForeignKey(
        ComponentType,
        on_delete=models.CASCADE,
        verbose_name='Тип компонента',
        related_name='components',
        db_column='component_type_id',
    )
    is_active = models.BooleanField(default=True, verbose_name='Статус')
    additional_data = models.JSONField(blank=True, null=True, verbose_name='Дополнительные данные')

    # Поля для внешнего вида
    slots_width = models.PositiveIntegerField(default=1, verbose_name='Ширина в слотах',
                                              help_text='Сколько слотов занимает компонент по ширине')
    priority_order = models.PositiveIntegerField(default=100, verbose_name='Приоритет размещения',
                                                 help_text='Чем меньше число, тем выше приоритет')
    is_required = models.BooleanField(default=False, verbose_name='Обязательный компонент')
    fixed_slot = models.PositiveIntegerField(null=True, blank=True, verbose_name='Фиксированный слот',
                                             help_text='Номер слота, где компонент должен располагаться (1-20)')

    # Размеры компонента в миллиметрах (для правильного отображения)
    width_mm = models.FloatField(null=True, blank=True, verbose_name='Ширина в мм')
    height_mm = models.FloatField(null=True, blank=True, verbose_name='Высота в мм')

    def __str__(self):
        return f"{self.component_name} ({self.component_type.name})"

    class Meta:
        db_table = 'DeviceComponent'
        ordering = ["component_name"]
        verbose_name = 'Компонент терминала'
        verbose_name_plural = 'Компоненты терминала'
        indexes = [
            models.Index(fields=["component_type", "is_active"]),
            models.Index(fields=["priority_order"]),
        ]


class DeviceRZAComponent(models.Model):
    device_rza = models.ForeignKey(DeviceRZA, on_delete=models.CASCADE, related_name='device_components')
    component = models.ForeignKey(DeviceComponent, on_delete=models.CASCADE, related_name='device_rza_components')
    price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True, verbose_name="Цена")

    class Meta:
        db_table = 'DeviceRZAComponent'
        unique_together = ('device_rza', 'component')
        verbose_name = 'Связь блока с серией'
        verbose_name_plural = 'Params. Блоки для серий'

    def __str__(self):
        return f"{self.device_rza} - {self.component.component_name}"


class ModRZAComponent(models.Model):
    mod_rza = models.ForeignKey(ModRZA, on_delete=models.CASCADE, related_name='mod_components')
    component = models.ForeignKey(DeviceComponent, on_delete=models.CASCADE, related_name='mod_rza_components')
    price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True, verbose_name="Цена")

    class Meta:
        db_table = 'ModRZAComponent'
        unique_together = ('mod_rza', 'component')
        verbose_name = 'Связь блока с модификацией'
        verbose_name_plural = 'Params. Блоки для модификаций'

    def __str__(self):
        return f"{self.mod_rza} - {self.component.component_name}"


def component_image_upload_path(instance, filename):
    """Функция для определения пути загрузки изображений компонентов"""
    # Получаем тип компонента и имя компонента
    component_type = instance.component.component_type.name.replace(' ', '_').replace('/', '_')
    component_name = instance.component.component_name.replace(' ', '_').replace('/', '_')

    # Возвращаем путь: components/<component_type>/<component_name>/filename
    return f'images/components/{component_type}/{component_name}/{filename}'


class ComponentVisual(models.Model):
    """Модель для хранения визуальных данных компонентов"""

    VISUAL_TYPE_CHOICES = [
        ('rear', 'Вид сзади'),
        ('front', 'Вид спереди'),
        ('outline', 'Контур терминала'),  # Добавляем тип для контуров габаритов
    ]

    component = models.ForeignKey(DeviceComponent, on_delete=models.CASCADE,
                                  related_name='visuals', verbose_name='Компонент')
    visual_type = models.CharField(max_length=10, choices=VISUAL_TYPE_CHOICES,
                                   default='rear', verbose_name='Тип вида')

    # Основная картинка для использования
    is_primary = models.BooleanField(default=False, verbose_name='Основная картинка',
                                     help_text='Использовать эту картинку для отображения')

    # Файлы изображений
    image_file = models.ImageField(upload_to=component_image_upload_path,
                                   verbose_name='Изображение компонента (JPG/PNG)')
    svg_data = models.TextField(null=True, blank=True, verbose_name='SVG данные',
                                help_text='Автоматически генерируется из изображения')

    # Метаданные
    name = models.CharField(max_length=200, verbose_name='Название изображения')
    description = models.TextField(null=True, blank=True, verbose_name='Описание')

    # Размеры изображения (автоматически определяются)
    image_width = models.PositiveIntegerField(null=True, blank=True, verbose_name='Ширина изображения (px)')
    image_height = models.PositiveIntegerField(null=True, blank=True, verbose_name='Высота изображения (px)')

    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Дата обновления')

    def save(self, *args, **kwargs):
        # Автоматически определяем размеры изображения и генерируем SVG
        if self.image_file:
            self.extract_image_dimensions()
            if not self.svg_data:
                self.generate_svg_from_image()
        super().save(*args, **kwargs)

    def extract_image_dimensions(self):
        """Извлекает размеры изображения"""
        try:
            from PIL import Image
            img = Image.open(self.image_file)
            self.image_width, self.image_height = img.size
        except Exception as e:
            print(f"Ошибка определения размеров изображения: {e}")

    def generate_svg_from_image(self):
        """Генерирует SVG элемент из загруженного изображения"""
        if self.image_file and self.image_width and self.image_height:
            # Создаем SVG с встроенным изображением
            self.svg_data = f'''<image href="{self.image_file.url}" 
                               width="{self.image_width}" height="{self.image_height}" 
                               x="0" y="0" />'''

    def get_static_path(self):
        """Возвращает путь к статическому файлу"""
        return self.image_file.url if self.image_file else None

    @classmethod
    def get_terminal_outline(cls, terminal_size):
        """Получает контур терминала для указанного габарита"""
        from .constants import TERMINAL_SIZES

        if terminal_size not in TERMINAL_SIZES:
            return None

        component_name = TERMINAL_SIZES[terminal_size]['component_name']

        try:
            # Ищем компонент габарита
            component = DeviceComponent.objects.get(component_name=component_name)
            # Ищем контур для этого компонента
            outline = cls.objects.filter(
                component=component,
                visual_type='outline',
                is_primary=True
            ).first()
            return outline
        except DeviceComponent.DoesNotExist:
            return None

    class Meta:
        db_table = 'ComponentVisual'
        ordering = ['-is_primary', 'created_at']
        verbose_name = 'Визуальные данные компонента'
        verbose_name_plural = 'Визуальные данные компонентов'
        constraints = [
            # Для каждого компонента и типа вида может быть только одна основная картинка
            models.UniqueConstraint(
                fields=['component', 'visual_type', 'is_primary'],
                condition=models.Q(is_primary=True),
                name='unique_primary_visual_per_component_type'
            )
        ]


class TerminalLayout(models.Model):
    """Модель для сохранения пользовательских расстановок компонентов"""

    mod_rza = models.ForeignKey(ModRZA, on_delete=models.CASCADE,
                                related_name='layouts', verbose_name='Модификация')
    user = models.ForeignKey('users.User', on_delete=models.CASCADE,
                             verbose_name='Пользователь', null=True, blank=True)

    # JSON структура:
    # {
    #   "terminal_size": 2,  // габарит терминала
    #   "slots": {
    #     "1": {"component_id": 123, "slots_occupied": [1]},
    #     "2": {"component_id": 124, "slots_occupied": [2]},
    #     "3": {"component_id": 125, "slots_occupied": [3, 4]}  // компонент на 2 слота
    #   }
    # }
    layout_data = models.JSONField(default=dict, verbose_name='Данные расстановки')

    is_auto_generated = models.BooleanField(default=True, verbose_name='Автоматически сгенерирована',
                                            help_text='False если пользователь вручную изменил расстановку')

    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Дата обновления')

    class Meta:
        db_table = 'TerminalLayout'
        ordering = ['-updated_at']
        verbose_name = 'Расстановка терминала'
        verbose_name_plural = 'Расстановки терминалов'
        constraints = [
            # Для каждой модификации может быть только одна актуальная расстановка
            models.UniqueConstraint(
                fields=['mod_rza'],
                name='unique_layout_per_modification'
            )
        ]


class TemplateTerminal(models.Model):
    """Модель для шаблонных терминалов"""
    IN = 'Y'
    NOT_IN = 'N'
    in_cab = [
        (IN, "да"),
        (NOT_IN, "нет")
    ]
    device_category = models.ForeignKey(DeviceCategory, on_delete=models.SET_NULL, null=True, blank=True,
                                        verbose_name="Категория устройства")
    template_terminal_cabinet = models.ForeignKey("TemplateCabinet", on_delete=models.SET_NULL, null=True, blank=True,
                                                   related_name='template_terminals', verbose_name="Шкаф")
    template_terminal_device = models.ForeignKey(DeviceRZA, models.DO_NOTHING, blank=True, null=True,
                                                 verbose_name="Терминал", related_name='template_terminals')
    template_terminal_mod = models.ForeignKey(ModRZA, models.DO_NOTHING, blank=True, null=True,
                                              verbose_name="Модификация терминала", related_name='template_terminals')
    template_terminal_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                                verbose_name='Вид устройства', related_name='template_terminals')
    template_terminal_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True,
                                               verbose_name="Тип устройства", related_name='template_terminals')
    template_terminal_supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала', related_name='template_terminals')
    template_terminal_size = models.ForeignKey(TerminalSize, models.DO_NOTHING, blank=True, null=True,
                                               verbose_name='Габариты терминала', related_name='template_terminals')
    template_terminal_port = models.ManyToManyField(TerminalPort, blank=True, verbose_name='Порты терминала')
    template_terminal_in_cab = models.CharField(blank=True, null=True, max_length=1, choices=in_cab,
                                                verbose_name="В составе шкафа")
    template_terminal_price_list = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                                       verbose_name="Прайсовая цена")
    template_terminal_cost_price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True, null=True,
                                                       verbose_name="Цена себестоимости")
    project_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                       verbose_name='Проектный % (override)')
    discount_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                        verbose_name='Скидочный % (override)')

    def __str__(self):
        return f"Терминал Бреслер-0107.{self.template_terminal_device.rza_code}.{self.template_terminal_mod.mod_code}"

    class Meta:
        db_table = 'TemplateTerminal'
        ordering = ['template_terminal_device']
        verbose_name = 'Шаблон терминала'
        verbose_name_plural = 'Шаблоны терминалов'


class TemplateCabinet(models.Model):
    """Модель для шаблонных шкафов"""
    device_category = models.ForeignKey(DeviceCategory, on_delete=models.SET_NULL, null=True, blank=True,
                                        verbose_name="Категория устройства")
    template_cabinet_class = models.ForeignKey(DeviceClass, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name='Вид устройства', related_name='template_cabinets')
    template_cabinet_type = models.ForeignKey(DeviceType, models.DO_NOTHING, blank=True, null=True,
                                              verbose_name="Тип устройства", related_name='template_cabinets')
    template_cabinet_supply_voltage = models.ForeignKey(DeviceSupplyVoltage, models.DO_NOTHING, blank=True, null=True,
                                       verbose_name='Напряжение питания терминала', related_name='template_cabinets')
    template_cabinet_construction = models.ForeignKey(CabinetConstruction, models.DO_NOTHING, blank=True, null=True,
                                             verbose_name="Конструктив шкафа", related_name='template_cabinets')
    template_cabinet_base = models.ForeignKey(CabinetBase, models.DO_NOTHING, blank=True, null=True,
                                     verbose_name="Цоколь шкафа", related_name='template_cabinets')
    template_cabinet_cable_entry = models.ForeignKey(CabinetCableEntry, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Ввод кабеля в шкаф", related_name='template_cabinets')
    template_cabinet_door_option = models.ForeignKey(CabinetDoorOption, models.DO_NOTHING, blank=True, null=True,
                                            verbose_name="Передняя / задняя шкафа", related_name='template_cabinets')
    template_cabinet_price_list = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True,
                                                       null=True,
                                                       verbose_name="Прайсовая цена")
    template_cabinet_cost_price = models.DecimalField(max_digits=15, decimal_places=2, default=0, blank=True,
                                                       null=True,
                                                       verbose_name="Цена себестоимости")
    project_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                       verbose_name='Проектный % (override)')
    discount_coefficient_override = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True,
                                                        verbose_name='Скидочный % (override)')

    def __str__(self):
        return self.get_full_name()

    class Meta:
        db_table = 'TemplateCabinet'
        ordering = ['template_cabinet_class']
        verbose_name = 'Шаблонный шкаф'
        verbose_name_plural = 'Шаблонные шкафы'

    def get_full_name(self):
        # Получаем названия терминалов в родительном падеже
        rza_names_rod = []
        unique_terminals = set()
        for terminal in self.template_terminals.all():
            if terminal.template_terminal_device and terminal.template_terminal_device.rza_name_rod:
                if terminal.template_terminal_device.rza_name_rod not in unique_terminals:
                    rza_names_rod.append(terminal.template_terminal_device.rza_name_rod)
                    unique_terminals.add(terminal.template_terminal_device.rza_name_rod)

        # Формируем список функциональных кодов и модификаций
        key_parts = []
        unique_codes = set()
        for terminal in self.template_terminals.all():
            if terminal.template_terminal_device and terminal.template_terminal_device.rza_code:
                if terminal.template_terminal_device.rza_code not in unique_codes:
                    code = terminal.template_terminal_device.rza_code
                    mod = terminal.template_terminal_mod.mod_code if terminal.template_terminal_mod else None
                    key_parts.append((code, mod))
                    unique_codes.add(terminal.template_terminal_device.rza_code)
                else:
                    mod = terminal.template_terminal_mod.mod_code if terminal.template_terminal_mod else None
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



def file_upload_path(instance, filename):
    # Получаем номер заказа из instance.order_number
    order_number = instance.order_number
    # Возвращаем путь для сохранения файла
    return os.path.join('typical_schemes', str(order_number), 'scheme', filename)


class TypicalSchemes(models.Model):
    """Модель для типовых схем"""
    scheme_name = models.CharField(max_length=350, blank=True, null=True, verbose_name='Название')
    scheme_image = models.FileField(upload_to=file_upload_path, blank=True, null=True, verbose_name='Изображения для типовых схем')
    scheme_desc = models.TextField(blank=True, null=True, verbose_name='Описание')

    def __str__(self):
        return f"{self.scheme_name}"

    class Meta:
        db_table = 'TypicalSchemes'
        ordering = ['scheme_name']
        verbose_name = 'Типовые схемы'
        verbose_name_plural = 'Типовые схемы'


class SchemeTerminal(models.Model):
    typical_scheme = models.ForeignKey(TypicalSchemes, on_delete=models.CASCADE, related_name='template_terminals')
    template_terminal = models.ForeignKey(TemplateTerminal, on_delete=models.CASCADE, related_name='typical_schemes')
    quantity = models.PositiveIntegerField(default=1, verbose_name='Количество')

    class Meta:
        db_table = 'SchemeTerminal'
        verbose_name = 'Связь типовой схемы с терминалом'
        verbose_name_plural = 'Связи типовых схем с терминалами'

    def __str__(self):
        return f"{self.typical_scheme.scheme_name} - {self.template_terminal}"


class SchemeCabinet(models.Model):
    typical_scheme = models.ForeignKey(TypicalSchemes, on_delete=models.CASCADE, related_name='template_cabinets')
    template_cabinet = models.ForeignKey(TemplateCabinet, on_delete=models.CASCADE, related_name='typical_schemes')
    quantity = models.PositiveIntegerField(default=1, verbose_name='Количество')

    class Meta:
        db_table = 'SchemeCabinet'
        verbose_name = 'Связь типовой схемы со шкафом'
        verbose_name_plural = 'Связи типовых схем со шкафами'

    def __str__(self):
        return f"{self.typical_scheme.scheme_name} - {self.template_cabinet}"
