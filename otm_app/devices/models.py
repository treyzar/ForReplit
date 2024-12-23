from django.db import models
from treebeard.mp_tree import MP_Node

from django.db.models.signals import post_delete
from django.dispatch import receiver
from django.core.exceptions import ValidationError


from datetime import datetime
from users.models import User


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
    voltage_class = models.ManyToManyField(VoltageClass, blank=True, null=True, verbose_name="Класс напряжения")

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
    device_rza = models.ForeignKey(DeviceRZA, models.DO_NOTHING, blank=True, null=True, verbose_name='Устройство РЗА',
                                   related_name='mod_rza')

    class Meta:
        db_table = 'ModRZA'
        ordering = ["id"]
        verbose_name = 'Модификации устройств РЗА'
        verbose_name_plural = 'Модификации устройств РЗА'

    def __str__(self):
        return f"{self.device_rza.rza_code}.{self.mod_code}"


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
    name = models.CharField(max_length=350, verbose_name='Название')
    _is_leaf = models.BooleanField(default=True, db_column='is_leaf', verbose_name='Is Leaf')
    depth = models.PositiveIntegerField(editable=False, verbose_name='Глубина дерева')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания') # для сортировки в будущем
    comment = models.TextField(null=True, blank=True, verbose_name='Примечание')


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


@receiver(post_delete, sender=Parameter)
def update_parent_is_leaf_on_delete(sender, instance, **kwargs):
    parent = instance.get_parent()
    if parent and not parent.get_children().exists():
        parent._is_leaf = True
        parent.save()


class ParameterValue(models.Model):
    parameter = models.ForeignKey(Parameter, models.DO_NOTHING, related_name='values', verbose_name='Параметры')
    value = models.CharField(max_length=350, blank=True, null=True, verbose_name='Значение')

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

    class Meta:
        db_table = 'ModRZAParameter'
        unique_together = ('mod_rza', 'parameter')
        verbose_name = 'Связь параметра с модификацией'
        verbose_name_plural = 'Params. Параметры для модификаций'

    def __str__(self):
        return f"{self.mod_rza} - {self.parameter.name}"


class DeviceRZAParameterValue(models.Model):
    device_rza_parameter = models.ForeignKey(DeviceRZAParameter, on_delete=models.CASCADE, related_name='allowed_values')
    parameter_value = models.ForeignKey(ParameterValue, on_delete=models.CASCADE)

    class Meta:
        db_table = 'DeviceRZAParameterValue'
        unique_together = ('device_rza_parameter', 'parameter_value')
        verbose_name = 'Доступное значение параметра для серии'
        verbose_name_plural = 'Params. Значения параметров для серий'

    def __str__(self):
        return f"{self.device_rza_parameter} - {self.parameter_value.value}"

class ModRZAParameterValue(models.Model):
    mod_rza_parameter = models.ForeignKey(ModRZAParameter, on_delete=models.CASCADE, related_name='allowed_values')
    parameter_value = models.ForeignKey(ParameterValue, on_delete=models.CASCADE)

    class Meta:
        db_table = 'ModRZAParameterValue'
        unique_together = ('mod_rza_parameter', 'parameter_value')
        verbose_name = 'Доступное значение параметра для модификации'
        verbose_name_plural = 'Params. Значения параметров для модификаций'

    def __str__(self):
        return f"{self.mod_rza_parameter} - {self.parameter_value.value}"


class TerminalParameter(models.Model):
    terminal = models.ForeignKey('main.TerminalInOrder', models.DO_NOTHING, related_name='parameters', verbose_name='Терминал')
    parameter_value = models.ForeignKey(ParameterValue, models.DO_NOTHING, related_name='terminal', verbose_name='Параметры')

    class Meta:
        unique_together = ('terminal', 'parameter_value')
        db_table = 'TerminalParameter'
        ordering = ['id']
        verbose_name = 'Параметры терминала'
        verbose_name_plural = 'Params. База параметров заказанных терминалов'

    def __str__(self):
        return f"{self.terminal.terminal_number} - {self.parameter_value} ({self.terminal.terminal.rza_code})"

    def terminal_number(self):
        return self.terminal.terminal_number

    terminal_number.short_description = 'Номер терминала'
    terminal_number.admin_order_field = 'terminal__terminal_number'

    def rza_code(self):
        return self.parameter_value.parameter.device_rza.rza_code

    rza_code.short_description = 'Серия терминала'
    rza_code.admin_order_field = 'parameter_value__parameter__device_rza__rza_code'

    def parameter(self):
        return self.parameter_value.parameter.name

    parameter.short_description = 'Параметры'
    parameter.admin_order_field = 'parameter_value__parameter__name'

    def value(self):
        return self.parameter_value.value

    value.short_description = 'Значение'
    value.admin_order_field = 'parameter_value__value'


class DeviceComponent(models.Model):
    """Модель компонентов терминала (универсальная)"""
    BLOCK_TYPES = [
        ("PowerSupply", "Блок питания"),
        ("ProcessorBlock", "Блок процессора"),
        ("DiscreteInputsBlock", "Блок дискретных входов"),
        ("DiscreteOutputsBlock", "Блок дискретных выходов"),
        ("AnalogInputsBlock", "Блок аналоговых входов"),
        ("CombinedBlock", "Блок комбинированный"),
        ("MilliampereInputsBlock", "Блок миллиамперных входов"),
        ("Bus", "Шина"),
        ("FrontPanel", "Лицевая плата"),
        ("FrontCover", "Лицевая плёнка"),
        ("Enclosure", "Корпус"),
    ]

    component_name = models.CharField(max_length=500, unique=True, verbose_name='Наименование компонента')
    component_type = models.CharField(max_length=150, choices=BLOCK_TYPES, verbose_name='Тип компонента')
    is_active = models.BooleanField(default=True, verbose_name='Статус')
    additional_data = models.JSONField(blank=True, null=True, verbose_name='Дополнительные данные')

    def __str__(self):
        return f"{self.component_name} ({self.get_component_type_display()})"

    class Meta:
        db_table = 'DeviceComponent'
        ordering = ["component_name"]
        verbose_name = 'Компонент терминала'
        verbose_name_plural = 'Компоненты терминала'
        indexes = [
            models.Index(fields=["component_type", "is_active"]),
        ]


class Bus(models.Model):
    """Шина"""
    name = models.CharField(max_length=250, unique=True, verbose_name="Название шины")
    additional_data = models.JSONField(blank=True, null=True, verbose_name="Дополнительные данные")

    def __str__(self):
        return self.name

    class Meta:
        db_table = 'Bus'
        ordering = ["name"]
        verbose_name = 'Шина'
        verbose_name_plural = 'Шины'


class Case(models.Model):
    """Корпус"""
    name = models.CharField(max_length=250, unique=True, verbose_name="Название корпуса")
    buses = models.ManyToManyField(Bus, through="CaseBus", verbose_name="Доступные шины", related_name="cases")
    additional_data = models.JSONField(blank=True, null=True, verbose_name="Дополнительные данные")

    def __str__(self):
        return self.name

    class Meta:
        db_table = 'Case'
        ordering = ["name"]
        verbose_name = 'Корпус'
        verbose_name_plural = 'Корпуса'


class CaseBus(models.Model):
    """Промежуточная модель, связывающая корпус и шину"""
    case = models.ForeignKey(Case, on_delete=models.DO_NOTHING, related_name="case_buses", verbose_name="Ссылка на корпус")
    bus = models.ForeignKey(Bus, on_delete=models.DO_NOTHING, related_name="case_buses", verbose_name="Ссылка на шину")
    max_slots = models.PositiveIntegerField(verbose_name="Количество слотов для плат") # Максимальное количество слотов под платы в корпусе с этой шиной

    def __str__(self):
        return f"{self.case.name}({self.bus.name}): {self.max_slots} слотов"

    class Meta:
        db_table = 'CaseBus'
        ordering = ["case"]


class SlotAllocationRule(models.Model):
    """Модель описывает правила распределения слотов"""
    component = models.ForeignKey(DeviceComponent, on_delete=models.DO_NOTHING, related_name="slot_rules",
                                  verbose_name="Ссылка на блок(плату)")
    case_bus = models.ForeignKey(CaseBus, on_delete=models.DO_NOTHING, related_name="slot_rules",
                                 verbose_name="Ссылка на комбинацию корпуса и шины")
    slots_required = models.PositiveIntegerField(default=1, verbose_name="Количество слотов, которое занимает блок")
    conditions = models.JSONField(blank=True, null=True, verbose_name="Дополнительные параметры")

    def __str__(self):
        return f"{self.component.component_name} in {self.case_bus}: {self.slots_required} slots"

    class Meta:
        db_table = 'SlotAllocationRule'
        ordering = ["component", "case_bus"]


class CompatibilityRuleComponent(models.Model):
    """Модель для универсальных условий совместимости компонентов(плат)"""
    component = models.ForeignKey(DeviceComponent, on_delete=models.DO_NOTHING, related_name="compatibility_rules")
    mod_rza = models.ForeignKey(ModRZA, on_delete=models.DO_NOTHING, related_name="compatibility_rules")
    conditions = models.JSONField(blank=True, null=True, verbose_name="Дополнительные правила")

    def __str__(self):
        return f"Правило для {self.component.component_name} -> {self.mod_rza.mod_name}"

    class Meta:
        db_table = 'CompatibilityRuleComponent'
        ordering = ["component"]
        verbose_name = 'Условие совместимости'
        verbose_name_plural = 'Условия совместимости'
        unique_together = ("component", "mod_rza")   # Условие для уникальности пары блок-терминал


class ConfigurationRuleComponent(models.Model):
    """Модель описывает правила конфигурации терминалов"""
    mod_rza = models.ForeignKey(ModRZA, on_delete=models.DO_NOTHING, related_name="configuration_rules")
    conditions = models.JSONField(blank=True, null=True) # Выбранный блок
    impact = models.JSONField(blank=True, null=True) # Влияние выбора блока на другие компоненты

    def __str__(self):
        return f"Конфигурация для {self.mod_rza.mod_name}"

    class Meta:
        db_table = 'ConfigurationRuleComponent'
        ordering = ["mod_rza"]
        verbose_name = 'Правило конфигурации'
        verbose_name_plural = 'Правила конфигурации'