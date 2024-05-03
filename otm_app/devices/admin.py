from django.contrib import admin

from .models import *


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
    ordering = ('id',)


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
    list_display = ('id', 'terminal_zip_name', 'terminal_zip_name', 'device_class', 'get_device_type')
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


