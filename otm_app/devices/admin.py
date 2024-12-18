from django.contrib import admin
from django.utils.html import format_html
from django.contrib import messages
from django.urls import reverse
from django.core.exceptions import ValidationError

from treebeard.admin import TreeAdmin
from treebeard.forms import movenodeform_factory

from .models import *
from django import forms

# admin.site.empty_value_display = format_html('<span style="color: lightblue;">(None)</span>')

@admin.register(DeviceClass)
class DeviceClassAdmin(admin.ModelAdmin):
    search_fields = ('device_class', )
    list_display = ('id', 'device_class')
    ordering = ('id',)


@admin.register(DeviceType)
class DeviceTypeAdmin(admin.ModelAdmin):
    search_fields = ('device_type', 'device_type_code', 'device_class')
    list_display = ('id', 'device_type', 'device_type_code', 'device_class')
    ordering = ('id',)


@admin.register(DeviceCategory)
class DeviceCategoryAdmin(admin.ModelAdmin):
    search_fields = ('device_category', )
    list_display = ('id', 'device_category')
    ordering = ('id',)


@admin.register(VoltageClass)
class VoltageClassAdmin(admin.ModelAdmin):
    search_fields = ('voltage_class', 'voltage_class_name')
    list_display = ('id', 'voltage_class', 'voltage_class_name')
    ordering = ('id',)


@admin.register(DeviceRZA)
class DeviceRZAAdmin(admin.ModelAdmin):
    search_fields = ('rza_name', 'rza_short_name', 'rza_code', 'first_code_mod', 'second_code_mod',
                     'third_code_mod', 'fourth_code_mod', 'alter_code_mod', 'SEC_code_mod',
                     'device_class__device_class', 'device_category__device_category')
    list_display = ('id', 'rza_name', 'rza_short_name', 'rza_code', 'first_code_mod', 'second_code_mod',
                    'third_code_mod', 'fourth_code_mod', 'alter_code_mod', 'SEC_code_mod', 'device_class',
                    'device_category', 'get_device_type', 'get_voltage_class')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'

    def get_voltage_class(self, obj):
        return "\n".join([p.voltage_class for p in obj.voltage_class.all()]).upper()
    get_voltage_class.short_description = 'Класс напряжения'


@admin.register(ModRZA)
class ModRZAAdmin(admin.ModelAdmin):
    search_fields = ('mod_code', 'mod_name', 'alter_mod_code', 'SEC_mod_code', 'device_rza')
    list_display = ('mod_code', 'mod_name', 'alter_mod_code', 'SEC_mod_code', 'device_rza')
    list_filter = ('device_rza',)
    ordering = ('id',)
    list_editable = ('mod_name',)


@admin.register(DevicePOWER)
class DevicePOWERAdmin(admin.ModelAdmin):
    search_fields = ('power_name', 'power_short_name', 'power_mod', 'device_class__device_class')
    list_display = ('id', 'power_name', 'power_short_name', 'power_mod', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceNKU)
class DeviceNKUAdmin(admin.ModelAdmin):
    search_fields = ('nku_name', 'nku_short_name', 'nku_mod', 'device_class__device_class')
    list_display = ('id', 'nku_name', 'nku_short_name', 'nku_mod', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceINBRES)
class DeviceINBRESAdmin(admin.ModelAdmin):
    search_fields = ('inbres_name', 'inbres_short_name', 'inbres_mod', 'device_class__device_class')
    list_display = ('id', 'inbres_name', 'inbres_short_name', 'inbres_mod', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceRelated)
class DeviceRelatedAdmin(admin.ModelAdmin):
    search_fields = ('related_name', 'related_short_name', 'related_mod', 'device_class__device_class')
    list_display = ('id', 'related_name', 'related_short_name', 'related_mod', 'device_class',
                    'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceSoft)
class DeviceSoftAdmin(admin.ModelAdmin):
    search_fields = ('soft_name', 'soft_short_name', 'device_class__device_class')
    list_display = ('id', 'soft_name', 'soft_short_name', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceTerminalZIP)
class DeviceTerminalZIPAdmin(admin.ModelAdmin):
    search_fields = ('terminal_zip_name', 'terminal_zip_code', 'device_class__device_class')
    list_display = ('id', 'terminal_zip_name', 'terminal_zip_code', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceCabinetZIP)
class DeviceCabinetZIPAdmin(admin.ModelAdmin):
    search_fields = ('cabinet_zip_name', 'cabinet_zip_code', 'device_class__device_class')
    list_display = ('id', 'cabinet_zip_name', 'cabinet_zip_name', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceOther)
class DeviceOtherAdmin(admin.ModelAdmin):
    search_fields = ('other_device_name', 'device_class__device_class')
    list_display = ('id', 'other_device_name', 'device_class', 'get_device_type')
    ordering = ('id',)

    def get_device_type(self, obj):
        return "\n".join([p.device_type for p in obj.device_type.all()]).upper()

    get_device_type.short_description = 'Тип устройства'


@admin.register(DeviceSupplyVoltage)
class DeviceSupplyVoltageAdmin(admin.ModelAdmin):
    search_fields = ('supply_voltage', )
    list_display = ('id', 'supply_voltage')
    ordering = ('id',)


@admin.register(TerminalSize)
class TerminalSizeAdmin(admin.ModelAdmin):
    search_fields = ('terminal_size', )
    list_display = ('id', 'terminal_size')
    ordering = ('id',)


@admin.register(TerminalPort)
class TerminalPortAdmin(admin.ModelAdmin):
    search_fields = ('terminal_port', )
    list_display = ('id', 'terminal_port')
    ordering = ('id',)


@admin.register(CabinetConstruction)
class CabinetConstructionAdmin(admin.ModelAdmin):
    search_fields = ('cabinet_construction', )
    list_display = ('id', 'cabinet_construction')
    ordering = ('id',)


@admin.register(CabinetCableEntry)
class CabinetCableEntryAdmin(admin.ModelAdmin):
    search_fields = ('cabinet_cable_entry', )
    list_display = ('id', 'cabinet_cable_entry')
    ordering = ('id',)


@admin.register(CabinetDoorOption)
class CabinetDoorOptionAdmin(admin.ModelAdmin):
    search_fields = ('cabinet_door_option', )
    list_display = ('id', 'cabinet_door_option')
    ordering = ('id',)


class ParameterForm(movenodeform_factory(Parameter)):
    class Meta:
        model = Parameter
        fields = ['name', '_ref_node_id', '_position', 'comment']  # Исключаем _is_leaf из полей формы

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        self.fields['_ref_node_id'].label = 'Вложить в'
        self.fields['_ref_node_id'].help_text = 'Выберите куда вложить новый элемент'

        # Принудительно устанавливаем выбор только "Вложенный" (position='sorted-child')
        self.fields['_position'].initial = 'sorted-child'
        self.fields['_position'].widget = forms.HiddenInput()  # Скрываем поле выбора позиции

    def clean(self):
        cleaned_data = super().clean()
        parent_id = self.data.get('_ref_node_id')
        if parent_id:
            try:
                parent = Parameter.objects.get(id=parent_id)
            except Parameter.DoesNotExist:
                raise ValidationError("Указанный родительский узел не существует.")
        return cleaned_data


@admin.register(Parameter)
class ParameterAdmin(TreeAdmin):
    form = ParameterForm
    labels = {
        'name': 'Название параметра',  # Переименование поля name
        '_position': 'Позиция',
        '_ref_node_id': 'Вставить в'
    }

    list_display = ('name', 'is_leaf', 'depth', 'comment', )
    list_filter = ('_is_leaf', )
    search_fields = ('name', 'comment', )

    ordering = ['path']

    class Media:
        js = (
            'js/admin/checkbox.js',
            'js/admin/clear_form.js',
            'js/admin/save_and_add.js',
            'js/admin/treebeard/toggle_tree.js',
            'js/admin/treebeard/disable_drag_and_drop.js' #временно убираю Drag and Drop, т.к. не настроен
        )
        css = {
            'all': ('css/admin/treebeard/toggle_tree.css',)
        }

    def get_fields(self, request, obj=None):
        fields = super().get_fields(request, obj)
        if '_is_leaf' in fields:
            fields.remove('_is_leaf')
        return fields

    def save_model(self, request, obj, form, change):
        try:
            super().save_model(request, obj, form, change)
            if obj.get_parent():
                parent = obj.get_parent()
                parent._is_leaf = False
                parent.save()
        except ValidationError as e:
            self.message_user(request, str(e), level=messages.ERROR)

        # Обновляем is_leaf для родительского узла
        if obj.get_parent():
            parent = obj.get_parent()
            parent._is_leaf = not parent.get_children().exists()
            parent.save()

    def is_leaf(self, obj):
        return obj.is_leaf()

    is_leaf.boolean = True
    is_leaf.short_description = 'Конечный элемент в дереве?'

    # Чтобы при поиске отображались как сами элементы, так и их родительские и дочерние элементы
    def get_search_results(self, request, queryset, search_term):
        # Вызов стандартной логики поиска
        queryset, use_distinct = super().get_search_results(request, queryset, search_term)

        # Находим элементы, соответствующие запросу
        filtered_queryset = queryset.filter(name__icontains=search_term)

        # Добавляем дочерние элементы для каждого найденного элемента
        for item in filtered_queryset:
            queryset |= item.get_descendants()  # get_descendants - метод treebeard для получения всех потомков

            parent = item.get_parent()
            while parent:
                queryset |= Parameter.objects.filter(pk=parent.pk)
                parent = parent.get_parent()

        return queryset.distinct(), use_distinct


@admin.register(DeviceRZAParameter)
class DeviceRZAParameterAdmin(admin.ModelAdmin):
    list_display = ('device_rza', 'parameter')
    search_fields = ('device_rza__rza_code', 'parameter__name')
    list_filter = ('device_rza',)

@admin.register(ModRZAParameter)
class ModRZAParameterAdmin(admin.ModelAdmin):
    list_display = ('mod_rza', 'parameter')
    search_fields = ('mod_rza__mod_code', 'parameter__name')
    list_filter = ('mod_rza',)

@admin.register(DeviceRZAParameterValue)
class DeviceRZAParameterValueAdmin(admin.ModelAdmin):
    list_display = ('device_rza_parameter', 'parameter_value')
    search_fields = ('device_rza_parameter__device_rza__rza_code', 'parameter_value__value')
    list_filter = ('device_rza_parameter__device_rza',)

@admin.register(ModRZAParameterValue)
class ModRZAParameterValueAdmin(admin.ModelAdmin):
    list_display = ('mod_rza_parameter', 'parameter_value')
    search_fields = ('mod_rza_parameter__mod_rza__mod_code', 'parameter_value__value')
    list_filter = ('mod_rza_parameter__mod_rza',)


@admin.register(ParameterValue)
class ParameterValueAdmin(admin.ModelAdmin):
    list_display = ('parameter', 'value')
    search_fields = ('parameter__name', 'value')


@admin.register(TerminalParameter)
class TerminalParameterAdmin(admin.ModelAdmin):
    list_display = ('terminal_number', 'rza_code', 'parameter', 'value',)
    list_filter = ('terminal__terminal__rza_code',)
    search_fields = ('terminal__terminal_number',
                     'parameter_value__parameter__name',
                     'parameter_value__value', )
