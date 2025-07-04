from django.contrib import admin

from django.utils.html import format_html
from django.contrib import messages
from django.utils.safestring import mark_safe

from treebeard.admin import TreeAdmin
from treebeard.forms import movenodeform_factory

from .forms import ModRZAComponentForm, ModRZAParameterForm
from .models import *
from django import forms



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


class DeviceSubcategoryOneInline(admin.TabularInline):
    model = DeviceSubcategoryOne
    extra = 1
    fields = ('name',)
    show_change_link = True


@admin.register(DeviceCategory)
class DeviceCategoryAdmin(admin.ModelAdmin):
    search_fields = ('device_category', )
    list_display = ('id', 'device_category', 'subcategory_count')
    ordering = ('id',)
    inlines = [DeviceSubcategoryOneInline]

    def subcategory_count(self, obj):
        return obj.subcategories_one.count()

    subcategory_count.short_description = 'Кол-во подкатегорий'


@admin.register(DeviceSubcategoryOne)
class DeviceSubcategoryOneAdmin(admin.ModelAdmin):
    list_display = ('name', 'device_category')
    search_fields = ('name', 'device_category__device_category')
    list_filter = ('device_category',)


@admin.register(DeviceSubcategoryTwo)
class DeviceSubcategoryTwoAdmin(admin.ModelAdmin):
    list_display = ('name', 'device_subcategory_one')
    search_fields = ('name', 'device_subcategory_one__name')
    list_filter = ('device_subcategory_one',)


@admin.register(VoltageClass)
class VoltageClassAdmin(admin.ModelAdmin):
    search_fields = ('voltage_class', 'voltage_class_name')
    list_display = ('id', 'voltage_class', 'voltage_class_name')
    ordering = ('id',)


@admin.register(DeviceRZA)
class DeviceRZAAdmin(admin.ModelAdmin):
    search_fields = ('rza_name', 'rza_short_name', 'rza_code',
                     'device_class__device_class', 'device_category__device_category')
    list_display = ('id', 'rza_name', 'rza_short_name', 'rza_code', 'device_class',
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
    list_display = ('device_rza', 'mod_code', 'mod_name', 'alter_mod_code', 'SEC_mod_code')
    list_display_links = ('mod_code', 'mod_name')
    list_filter = ('device_rza',)
    ordering = ('device_rza', 'mod_code')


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
        fields = ['name', 'parameter_type', 'can_add_multiple', '_ref_node_id', '_position', 'comment']  # Исключаем _is_leaf из полей формы

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        self.fields['_ref_node_id'].label = 'Вложить в'
        self.fields['_ref_node_id'].help_text = 'Выберите куда вложить новый элемент'
        self.fields['name'].help_text = 'Введите название параметра'
        self.fields['parameter_type'].help_text = 'Выберите тип параметра'
        self.fields['comment'].help_text = 'Дополнительная информация о параметре'

        # Стилизация полей
        for field_name in self.fields:
            if field_name not in ['_position']:
                self.fields[field_name].widget.attrs.update({'class': 'form-control'})

        # Принудительно устанавливаем выбор только "Вложенный" (position='sorted-child')
        self.fields['_position'].initial = 'sorted-child'
        self.fields['_position'].widget = forms.HiddenInput()  # Скрываем поле выбора позиции

        # Делаем динамическое поведение в зависимости от типа параметра
        if self.instance.pk and self.instance.parameter_type == 'composite':
            self.fields['can_add_multiple'].initial = True
            self.fields['can_add_multiple'].help_text = 'Для составных параметров рекомендуется включить'

    def clean(self):
        cleaned_data = super().clean()

        field_type = cleaned_data.get('field_type')

        # Если тип поля не 'select', очищаем значение select_parameter
        if field_type and field_type != 'select':
            cleaned_data['select_parameter'] = None

        parent_id = self.data.get('_ref_node_id')
        if parent_id:
            try:
                parent = Parameter.objects.get(id=parent_id)
                # Проверка на логические ограничения
                if parent.parameter_type == 'custom' and cleaned_data.get('parameter_type') not in ['select', 'custom']:
                    self.add_error('parameter_type',
                                   'Для пользовательского параметра можно создавать только подпараметры типа "Выбор из списка" или "Пользовательское значение"')
            except Parameter.DoesNotExist:
                raise ValidationError("Указанный родительский узел не существует.")
        return cleaned_data


@admin.register(Parameter)
class ParameterAdmin(TreeAdmin):
    form = ParameterForm
    labels = {
        'name': 'Название параметра',  # Переименование поля name
        'parameter_type': 'Тип параметра',
        'can_add_multiple': 'Можно добавлять несколько',
        '_position': 'Позиция',
        '_ref_node_id': 'Вставить в'
    }

    list_display = ('name', 'parameter_type', 'is_leaf_icon', 'depth', 'can_add_multiple', 'comment')
    list_filter = ('_is_leaf', 'parameter_type', 'can_add_multiple')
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

            # Обновляем родителя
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

    def is_leaf_icon(self, obj):
        icon = '✅' if obj.is_leaf() else '📁'
        return format_html('{} {}', icon, 'Конечный' if obj.is_leaf() else 'Содержит подпараметры')

    is_leaf_icon.short_description = 'Тип узла'

    # Улучшенный поиск
    def get_search_results(self, request, queryset, search_term):
        queryset, use_distinct = super().get_search_results(request, queryset, search_term)

        # Находим элементы, соответствующие запросу
        filtered_queryset = queryset.filter(name__icontains=search_term)

        # Добавляем родителей и детей
        expanded_queryset = queryset
        for item in filtered_queryset:
            # Добавляем всех потомков
            expanded_queryset |= item.get_descendants()

            # Добавляем всех предков
            parent = item.get_parent()
            while parent:
                expanded_queryset |= Parameter.objects.filter(pk=parent.pk)
                parent = parent.get_parent()

        return expanded_queryset.distinct(), use_distinct


@admin.register(DeviceRZAParameter)
class DeviceRZAParameterAdmin(admin.ModelAdmin):
    list_display = ('device_rza', 'parameter', 'price')
    search_fields = ('device_rza__rza_code', 'parameter__name')
    list_filter = ('device_rza',)


@admin.register(ModRZAParameter)
class ModRZAParameterAdmin(admin.ModelAdmin):
    form = ModRZAParameterForm

    list_display = ('get_device_rza', 'mod_rza', 'parameter', 'price')  # Добавляем кастомное поле
    list_display_links = ('get_device_rza', 'mod_rza', 'parameter')
    search_fields = ('mod_rza__mod_code', 'parameter__name', 'mod_rza__device_rza__rza_code')
    list_filter = ('mod_rza__device_rza',)  # Фильтр по device_rza
    ordering = ('mod_rza__device_rza__rza_code', 'mod_rza__mod_code')

    # Метод для отображения device_rza из ModRZA
    def get_device_rza(self, obj):
        return obj.mod_rza.device_rza
    get_device_rza.short_description = 'Устройство РЗА'  # Название колонки
    get_device_rza.admin_order_field = 'mod_rza__device_rza__rza_code'  # Сортировка


@admin.register(ParameterValue)
class ParameterValueAdmin(admin.ModelAdmin):
    list_display = ('parameter', 'value', 'is_custom_value')
    list_filter = ('parameter', 'is_custom_value')
    search_fields = ('parameter__name', 'value')


@admin.register(TerminalParameter)
class TerminalParameterAdmin(admin.ModelAdmin):
    # Отображаем также поле group_id, чтобы видеть группировку составных параметров
    list_display = ('terminal_number', 'rza_code', 'mod_rza', 'parameter', 'display_value', 'group_display')
    list_filter = ('terminal__terminal__rza_code', 'parameter_value__parameter__parameter_type')
    search_fields = (
        'terminal__terminal_number',
        'parameter_value__parameter__name',
        'parameter_value__value',
        'custom_value'
    )

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        # Предзагрузка для оптимизации
        return qs.select_related('terminal', 'terminal__terminal', 'terminal__terminal_mod',
                                 'parameter_value', 'parameter_value__parameter')

    def display_value(self, obj):
        if obj.parameter_value.is_custom_value and obj.custom_value:
            return format_html('<span style="color:#0066cc;">{}</span>', obj.custom_value)
        return obj.parameter_value.value

    display_value.short_description = 'Значение'

    def group_display(self, obj):
        if obj.group_id:
            # Визуализация группы составных параметров
            siblings = TerminalParameter.objects.filter(
                terminal=obj.terminal,
                group_id=obj.group_id
            ).count()

            return format_html('<span title="Группа содержит {} элементов">🔗 Группа</span>', siblings)
        return ''

    group_display.short_description = 'Группа'


@admin.register(CompositeParameterTemplate)
class CompositeParameterTemplateAdmin(admin.ModelAdmin):
    list_display = ('name', 'parameter', 'field_count')
    search_fields = ('name', 'parameter__name')
    list_filter = ('parameter',)

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        # Предзагрузка для оптимизации
        return qs.select_related('parameter')

    def field_count(self, obj):
        """Показываем количество полей в шаблоне"""
        field_count = CompositeParameterField.objects.filter(composite_parameter=obj.parameter).count()
        return field_count

    field_count.short_description = 'Количество полей'


@admin.register(CompositeParameterField)
class CompositeParameterFieldAdmin(admin.ModelAdmin):
    list_display = ('name', 'composite_parameter', 'field_type', 'select_parameter_display', 'order')
    list_filter = ('composite_parameter', 'field_type')
    search_fields = ('name', 'composite_parameter__name')
    ordering = ('composite_parameter', 'order')

    class Media:
        js = ('js/admin/composite_field_form.js',)

    def select_parameter_display(self, obj):
        if obj.field_type == 'select' and obj.select_parameter:
            return format_html('<a href="/admin/devices/parameter/{}/change/">{}</a>',
                               obj.select_parameter.id, obj.select_parameter.name)
        return '-'

    select_parameter_display.short_description = 'Параметр для выбора'

    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        if form.base_fields and 'select_parameter' in form.base_fields:
            # Ограничиваем выбор параметрами с типом 'select'
            form.base_fields['select_parameter'].queryset = Parameter.objects.filter(parameter_type='select')
        return form



@admin.register(CompositeFieldValue)
class CompositeFieldValueAdmin(admin.ModelAdmin):
    list_display = ('terminal_display', 'parameter_display', 'field_display', 'value')
    search_fields = ('terminal_parameter__terminal__terminal_number', 'field__name', 'value')
    list_filter = ('field__field_type',)

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        # Предзагрузка связанных моделей для оптимизации запросов
        return qs.select_related(
            'terminal_parameter',
            'terminal_parameter__terminal',
            'terminal_parameter__parameter_value__parameter',
            'field'
        )

    def terminal_display(self, obj):
        return obj.terminal_parameter.terminal.terminal_number

    terminal_display.short_description = 'Терминал'
    terminal_display.admin_order_field = 'terminal_parameter__terminal__terminal_number'

    def parameter_display(self, obj):
        return obj.terminal_parameter.parameter_value.parameter.name

    parameter_display.short_description = 'Параметр'

    def field_display(self, obj):
        return obj.field.name

    field_display.short_description = 'Поле'


@admin.register(ComponentVisual)
class ComponentVisualAdmin(admin.ModelAdmin):
    list_display = ('component', 'visual_type', 'name', 'is_primary', 'image_preview', 'image_dimensions', 'created_at')
    list_filter = ('visual_type', 'is_primary', 'component__component_type')
    search_fields = ('component__component_name', 'name', 'description')
    ordering = ('component__component_name', 'visual_type', '-is_primary')

    fields = (
        'component', 'visual_type', 'is_primary', 'name', 'description',
        'image_file', 'image_preview_large', 'image_dimensions_info',
        'svg_preview'
    )
    readonly_fields = ('image_preview_large', 'image_dimensions_info', 'svg_preview')

    def image_preview(self, obj):
        """Маленький превью в списке"""
        if obj.image_file:
            return format_html(
                '<img src="{}" style="width: 50px; height: auto; border-radius: 4px;" />',
                obj.image_file.url
            )
        return "Нет изображения"

    image_preview.short_description = 'Превью'

    def image_preview_large(self, obj):
        """Большой превью в форме редактирования"""
        if obj.image_file:
            return format_html(
                '<img src="{}" style="max-width: 300px; max-height: 200px; border: 1px solid #ddd; border-radius: 4px;" />',
                obj.image_file.url
            )
        return "Изображение не загружено"

    image_preview_large.short_description = 'Превью изображения'

    def image_dimensions(self, obj):
        """Отображение размеров в списке"""
        if obj.image_width and obj.image_height:
            return f"{obj.image_width}×{obj.image_height}px"
        return "—"

    image_dimensions.short_description = 'Размеры'

    def image_dimensions_info(self, obj):
        """Подробная информация о размерах"""
        if obj.image_width and obj.image_height:
            return format_html(
                '<strong>Размеры изображения:</strong> {}×{}px<br>'
                '<strong>Размер файла:</strong> {} КБ',
                obj.image_width, obj.image_height,
                round(obj.image_file.size / 1024, 1) if obj.image_file else '—'
            )
        return "Размеры не определены"

    image_dimensions_info.short_description = 'Информация об изображении'

    def svg_preview(self, obj):
        """Превью сгенерированного SVG"""
        if obj.svg_data:
            return format_html(
                '<div style="border: 1px solid #ddd; padding: 10px; background: #f9f9f9; border-radius: 4px;">'
                '<strong>Сгенерированный SVG:</strong><br>'
                '<code style="font-size: 12px; word-break: break-all;">{}</code>'
                '</div>',
                obj.svg_data[:200] + '...' if len(obj.svg_data) > 200 else obj.svg_data
            )
        return "SVG не сгенерирован"

    svg_preview.short_description = 'SVG данные'

    def save_model(self, request, obj, form, change):
        """Переопределяем сохранение для логирования"""
        super().save_model(request, obj, form, change)

        if obj.is_primary:
            # Убираем флаг is_primary у других изображений того же типа для этого компонента
            ComponentVisual.objects.filter(
                component=obj.component,
                visual_type=obj.visual_type,
                is_primary=True
            ).exclude(id=obj.id).update(is_primary=False)


# Добавляем inline для ComponentVisual в DeviceComponentAdmin
class ComponentVisualInline(admin.TabularInline):
    model = ComponentVisual
    extra = 1
    fields = ('visual_type', 'name', 'is_primary', 'image_file', 'image_preview')
    readonly_fields = ('image_preview',)

    def image_preview(self, obj):
        if obj.image_file:
            return format_html(
                '<img src="{}" style="width: 40px; height: auto;" />',
                obj.image_file.url
            )
        return "—"

    image_preview.short_description = 'Превью'


@admin.register(DeviceComponent)
class DeviceComponentAdmin(admin.ModelAdmin):
    list_display = ('produx_id', 'component_name', 'component_type', 'is_active',
                    'slots_width', 'priority_order', 'is_required', 'fixed_slot')
    list_filter = ('component_type', 'is_active', 'is_required', 'slots_width')
    search_fields = ('component_name', 'produx_id')
    ordering = ('priority_order', 'component_name')

    fieldsets = (
        ('Основная информация', {
            'fields': ('produx_id', 'component_name', 'component_type', 'is_active')
        }),
        ('Размещение в терминале', {
            'fields': ('slots_width', 'priority_order', 'is_required', 'fixed_slot'),
            'description': 'Настройки для автоматического размещения компонента в терминале'
        }),
        ('Физические размеры', {
            'fields': ('width_mm', 'height_mm'),
            'description': 'Реальные размеры компонента в миллиметрах'
        }),
        ('Дополнительно', {
            'fields': ('additional_data',),
            'classes': ('collapse',)
        }),
    )

    inlines = [ComponentVisualInline]


@admin.register(TerminalLayout)
class TerminalLayoutAdmin(admin.ModelAdmin):
    list_display = ('mod_rza', 'get_terminal_size', 'is_auto_generated', 'updated_at')
    list_filter = ('is_auto_generated', 'created_at')
    search_fields = ('mod_rza__mod_name', 'mod_rza__device_rza__rza_code')
    readonly_fields = ('created_at', 'updated_at', 'layout_preview')

    fields = ('mod_rza', 'user', 'is_auto_generated', 'layout_data', 'layout_preview',
              'created_at', 'updated_at')

    def get_terminal_size(self, obj):
        """Извлекает габарит из layout_data"""
        if obj.layout_data and 'terminal_size' in obj.layout_data:
            return f"Габарит {obj.layout_data['terminal_size']}"
        return "—"

    get_terminal_size.short_description = 'Габарит'

    def layout_preview(self, obj):
        """Превью расстановки в удобном формате"""
        if obj.layout_data and 'slots' in obj.layout_data:
            slots_info = []
            for slot, data in obj.layout_data['slots'].items():
                try:
                    component = DeviceComponent.objects.get(id=data.get('component_id'))
                    slots_info.append(f"Слот {slot}: {component.component_name}")
                except DeviceComponent.DoesNotExist:
                    slots_info.append(f"Слот {slot}: Компонент не найден (ID: {data.get('component_id')})")

            return format_html('<br>'.join(slots_info))
        return "Нет данных о расстановке"

    layout_preview.short_description = 'Превью расстановки'


@admin.register(DeviceRZAComponent)
class DeviceRZAComponentAdmin(admin.ModelAdmin):
    list_display = ('device_rza', 'component', 'price')
    search_fields = ('device_rza__rza_code', 'component__component_name')
    list_filter = ('device_rza',)


@admin.register(ModRZAComponent)
class ModRZAComponentAdmin(admin.ModelAdmin):
    form = ModRZAComponentForm

    list_display = ('get_device_rza', 'mod_rza', 'component', 'price')
    list_display_links = ('get_device_rza', 'mod_rza', 'component')
    search_fields = ('mod_rza__device_rza__rza_code', 'mod_rza__mod_code', 'component__component_name')
    list_filter = ('mod_rza__device_rza',)  # Фильтр по device_rza
    ordering = ('mod_rza__device_rza__rza_code', 'mod_rza__mod_code')

    # Метод для отображения device_rza из ModRZA
    def get_device_rza(self, obj):
        return obj.mod_rza.device_rza

    get_device_rza.short_description = 'Устройство РЗА'  # Название колонки
    get_device_rza.admin_order_field = 'mod_rza__device_rza__rza_code'  # Сортировка



@admin.register(TemplateTerminal)
class TemplateTerminalAdmin(admin.ModelAdmin):
    list_display = ('id', 'template_terminal_device', 'template_terminal_mod', 'template_terminal_type',
                    'template_terminal_price_list', 'template_terminal_cost_price')
    search_fields = ('template_terminal_device__rza_code', 'template_terminal_mod__mod_code')
    list_filter = ('template_terminal_type', 'template_terminal_supply_voltage')
    filter_horizontal = ('template_terminal_port',)


@admin.register(TemplateCabinet)
class TemplateCabinetAdmin(admin.ModelAdmin):
    list_display = ('id', 'template_cabinet_class', 'template_cabinet_type', 'template_cabinet_price_list',
                    'template_cabinet_cost_price')
    search_fields = ('template_cabinet_class__device_class', 'template_cabinet_type__device_type')
    list_filter = ('template_cabinet_class', 'template_cabinet_supply_voltage')


class SchemeTerminalInline(admin.StackedInline):
    model = SchemeTerminal
    extra = 1  # Количество пустых форм для добавления новых записей


class SchemeCabinetInline(admin.StackedInline):
    model = SchemeCabinet
    extra = 1


@admin.register(TypicalSchemes)
class TypicalSchemesAdmin(admin.ModelAdmin):
    list_display = ('id', 'scheme_name', 'scheme_image', 'scheme_desc')
    inlines = [SchemeTerminalInline, SchemeCabinetInline]
    search_fields = ('scheme_name',)
