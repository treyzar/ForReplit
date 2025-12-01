# Register your models here.
import json

from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html
from django.utils.safestring import mark_safe
from simple_history.admin import SimpleHistoryAdmin

from .models import *


class AffiliateInline(admin.TabularInline):
    model = Order.affiliates.through
    raw_id_fields = ('affiliate',)
    extra = 3
    verbose_name = "Филиал"
    verbose_name_plural = "Филиалы"


class DivisionInline(admin.TabularInline):
    model = Order.divisions.through
    raw_id_fields = ('division',)
    extra = 3
    verbose_name = "Отдел филиала"
    verbose_name_plural = "Отделы филиала"


class ObjectInline(admin.TabularInline):
    model = Order.objects_order.through
    raw_id_fields = ('object',)
    extra = 3
    verbose_name = "Объект"
    verbose_name_plural = "Объекты"


class EquipmentInline(admin.TabularInline):
    model = Order.equipments.through
    raw_id_fields = ('equipment',)
    extra = 3
    verbose_name = "Оборудование"
    verbose_name_plural = "Оборудование"


class PQInline(admin.TabularInline):
    model = Order.pqs.through
    raw_id_fields = ('pq',)
    extra = 0
    can_delete = True
    verbose_name = "Участник запроса"
    verbose_name_plural = "Участники запроса"


class TypeOfWorkInline(admin.TabularInline):
    model = Order.works.through
    raw_id_fields = ('typeofwork',)
    extra = 3
    verbose_name = "Тип работ"
    verbose_name_plural = "Тип работ"


class ContactInline(admin.TabularInline):
    model = Order.contacts.through
    raw_id_fields = ('contact',)
    extra = 3
    verbose_name = "Контакт"
    verbose_name_plural = "Контакты"


class CountryAdmin(admin.ModelAdmin):
    search_fields = ('country',)
    list_display = ('id', 'country')
    list_per_page = 500


class PreviousNamesAdminMixin:
    """
    Mixin, который даёт админке:
      - отображение последнего previous_names
      - pretty-print поля previous_names (readonly)
      - расширённый поиск по previous_names
      - admin-action backfill_previous_names_from_history
    Классы, которые его используют, должны указать атрибут `history_field_name`
    — имя поля в модели истории, которое хранит отображаемое название
    (например 'customer', 'affiliate', 'division').
    """
    readonly_fields = ('previous_names_pretty',)

    def get_last_previous_name(self, obj):
        prev = getattr(obj, 'previous_names', []) or []
        if not prev:
            return ''
        last = prev[-1]
        name = last.get('name', '')
        changed = last.get('changed_at', '')
        return f"{name} ({changed})" if changed else name
    get_last_previous_name.short_description = 'Последнее прежнее имя'

    def previous_names_pretty(self, obj):
        try:
            pretty = json.dumps(getattr(obj, 'previous_names', []) or [], ensure_ascii=False, indent=2)
            return mark_safe(f'<pre style="white-space: pre-wrap;">{pretty}</pre>')
        except Exception:
            return getattr(obj, 'previous_names', '')
    previous_names_pretty.short_description = 'Previous names (JSON)'

    def get_search_results(self, request, queryset, search_term):
        queryset, use_distinct = super().get_search_results(request, queryset, search_term)
        if search_term:
            try:
                json_qs = self.model.objects.filter(previous_names__icontains=search_term)
                queryset = queryset | json_qs
                use_distinct = True
            except Exception:
                # если база/драйвер не поддерживает lookup — игнорируем
                pass
        return queryset, use_distinct

    def backfill_previous_names_from_history(self, request, queryset):
        """
        Admin action: для выбранных объектов заполняет previous_names на основе simple_history.
        Ожидается, что admin-класс задаёт атрибут `history_field_name`.
        """
        field = getattr(self, 'history_field_name', None)
        if not field:
            self.message_user(request, 'history_field_name не задан в Admin-классе.')
            return

        updated = 0
        for obj in queryset:
            hist = getattr(obj, 'history', None)
            if hist is None:
                continue
            hist_qs = hist.order_by('history_date')
            prev_list = []
            prev_name = None
            for h in hist_qs:
                cur_name = (getattr(h, field, '') or '').strip()
                if prev_name is None:
                    prev_name = cur_name
                    continue
                if cur_name != prev_name:
                    entry = {
                        "name": prev_name,
                        "changed_at": timezone.localtime(h.history_date).isoformat(),
                        "history_id": getattr(h, 'history_id', None),
                    }
                    prev_list.append(entry)
                    prev_name = cur_name
            if prev_list:
                existing = getattr(obj, 'previous_names', []) or []
                for e in prev_list:
                    if not any(ex.get('name') == e['name'] and ex.get('changed_at') == e['changed_at'] for ex in existing):
                        existing.append(e)
                obj.previous_names = existing
                obj.save(update_fields=['previous_names'])
                updated += 1

        self.message_user(request, f'Обновлено previous_names у {updated} объектов.')
    backfill_previous_names_from_history.short_description = 'Backfill previous_names из simple_history'


@admin.register(Customer)
class CustomerAdmin(PreviousNamesAdminMixin, SimpleHistoryAdmin):
    history_field_name = 'customer'
    search_fields = ('customer', 'country__country')
    list_display = ('id', 'customer', 'get_last_previous_name', 'country')
    list_per_page = 500
    fields = ('customer', 'customer_full', 'country', 'previous_names_pretty')
    actions = ['backfill_previous_names_from_history']


@admin.register(Affiliate)
class AffiliateAdmin(PreviousNamesAdminMixin, SimpleHistoryAdmin):
    history_field_name = 'affiliate'
    search_fields = ('affiliate', 'customer__customer')
    list_display = ('id', 'affiliate', 'get_last_previous_name', 'get_customer_name_with_id')
    list_per_page = 500
    fields = ('affiliate', 'affiliate_full', 'customer', 'previous_names_pretty')
    actions = ['backfill_previous_names_from_history']

    def get_customer_name_with_id(self, obj):
        if not obj.customer:
            return '-'
        return format_html('{} <small class="text-muted">({})</small>', obj.customer, obj.customer.pk)
    get_customer_name_with_id.short_description = 'Заказчик (id)'
    get_customer_name_with_id.admin_order_field = 'customer__customer'


@admin.register(Division)
class DivisionAdmin(PreviousNamesAdminMixin, SimpleHistoryAdmin):
    history_field_name = 'division'
    search_fields = ('division', 'affiliate__affiliate')
    list_display = ('id', 'division', 'get_last_previous_name', 'get_affiliate_name_with_id')
    list_per_page = 500
    fields = ('division', 'affiliate', 'previous_names_pretty')
    actions = ['backfill_previous_names_from_history']

    def get_affiliate_name_with_id(self, obj):
        if not obj.affiliate:
            return '-'
        return format_html('{} <small class="text-muted">({})</small>', obj.affiliate, obj.affiliate.pk)
    get_affiliate_name_with_id.short_description = 'Филиал (id)'
    get_affiliate_name_with_id.admin_order_field = 'affiliate__affiliate'


@admin.register(Object)
class ObjectAdmin(PreviousNamesAdminMixin, SimpleHistoryAdmin):
    history_field_name = 'object'
    search_fields = ('object', 'division__division')
    list_display = ('id', 'object', 'get_last_previous_name', 'get_division_name_with_id')
    list_per_page = 500
    fields = ('object', 'division', 'affiliate', 'customer', 'previous_names_pretty')
    actions = ['backfill_previous_names_from_history']

    def get_division_name_with_id(self, obj):
        if not obj.division:
            return '-'
        return format_html('{} <small class="text-muted">({})</small>', obj.division, obj.division.pk)
    get_division_name_with_id.short_description = 'Отдел (id)'
    get_division_name_with_id.admin_order_field = 'division__division'

class EquipmentAdmin(admin.ModelAdmin):
    search_fields = ('equipment',)
    list_display = ('id', 'equipment')
    list_per_page = 500

@admin.register(PQ)
class PQAdmin(PreviousNamesAdminMixin, SimpleHistoryAdmin):
    history_field_name = 'pq'
    search_fields = ('pq',)
    list_display = ('id', 'pq', 'get_last_previous_name',)
    list_per_page = 500
    fields = ('pq', 'pq_full', 'previous_names_pretty')
    actions = ['backfill_previous_names_from_history']


class TypeOfWorkAdmin(admin.ModelAdmin):
    search_fields = ('TypeOfWork',)
    list_display = ('id', 'TypeOfWork')
    list_per_page = 500

class IntermediaryAdmin(admin.ModelAdmin):
    search_fields = ('intermediary',)
    list_display = ('id', 'intermediary')
    list_per_page = 500

class DesignerAdmin(admin.ModelAdmin):
    search_fields = ('designer',)
    list_display = ('id', 'designer')
    list_per_page = 500

class ContactAdmin(admin.ModelAdmin):
    search_fields = ('name',)
    list_display = ('id', 'name')
    list_per_page = 500

@admin.register(FileOtm)
class FileOtmAdmin(admin.ModelAdmin):

    model = FileOtm
    search_fields = ('file_otm',)
    list_display = ('id', 'file_otm')


@admin.register(OrderPQ)
class OrderPQAdmin(admin.ModelAdmin):
    list_display = ('id', 'pq', 'order', 'order_index')


class OrderAdmin(SimpleHistoryAdmin):
    search_fields = ('order_number',)
    list_display = ['id', 'order_number', 'tender_number', 'order_status', 'country', 'customer', 'get_affiliates',
                    'get_divisions', 'get_objects_order', 'get_equipments', 'get_pqs', 'get_works', 'get_contacts',
                    'intermediary', 'designer', 'note', 'created_at', ]

    class Media:
        js = ("js/ajax.js",)

    def get_affiliates(self, obj):
        return "\n".join([p.affiliate for p in obj.affiliates.all()]).upper()
    get_affiliates.short_description = 'Филиалы заказчика'

    def get_divisions(self, obj):
        return "\n".join([p.division for p in obj.divisions.all()])
    get_divisions.short_description = 'Отделы филиала'

    def get_objects_order(self, obj):
        return "\n".join([p.object for p in obj.objects_order.all()])
    get_objects_order.short_description = 'Объекты'

    def get_equipments(self, obj):
        return "\n".join([p.equipment for p in obj.equipments.all()])
    get_equipments.short_description = 'Оборудование'

    def get_pqs(self, obj):
        return "\n".join([p.pq for p in obj.pqs.all()])
    get_pqs.short_description = 'Участники запроса'

    def get_works(self, obj):
        return "\n".join([p.TypeOfWork for p in obj.works.all()])
    get_works.short_description = 'Тип работ'

    def get_contacts(self, obj):
        return "\n".join([p.name for p in obj.contacts.all()])
    get_contacts.short_description = 'Контакты'

    '''
    search_fields = ('order_number',)
    list_display = ('order_number', 'tender_number', 'order_status', 'country', 'customer', 'intermediary', 'designer',
                    'created_at')
    list_filter = ['order_status']
    inlines = [
        AffiliateInline,
        DivisionInline,
        ObjectInline,
        EquipmentInline,
        PQInline,
        TypeOfWorkInline,
        ContactInline
    ]
    exclude = ('affiliates', 'divisions', 'objects_order', 'equipments', 'pqs', 'works', 'contacts')
    raw_id_fields = ('country', 'customer', 'intermediary', 'designer')
    '''

HistoricalOrder = Order.history.model

@admin.register(HistoricalOrder)
class HistoricalOrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'history_date', 'history_type', 'history_user')
    list_filter = ('history_type', 'history_user')
    search_fields = ('order_number',)


@admin.register(CabinetInOrder)
class CabinetInOrderAdmin(admin.ModelAdmin):

    model = CabinetInOrder
    list_display = ['order_number', 'cabinet_number', 'device_type']


@admin.register(TerminalInOrder)
class TerminalInOrderAdmin(admin.ModelAdmin):

    model = TerminalInOrder
    list_display = ['order_number', 'terminal_number', 'get_device_type', 'get_device_type_code', 'terminal']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(PowerDeviceInOrder)
class PowerDeviceInOrderAdmin(admin.ModelAdmin):

    model = PowerDeviceInOrder
    list_display = ['order_number', 'power_device_number', 'get_device_type', 'get_device_type_code', 'power_device']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(NkuInOrder)
class NkuInOrderAdmin(admin.ModelAdmin):

    model = NkuInOrder
    list_display = ['order_number', 'nku_number', 'get_device_type', 'get_device_type_code', 'nku']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(InbresInOrder)
class InbresInOrderAdmin(admin.ModelAdmin):

    model = InbresInOrder
    list_display = ['order_number', 'inbres_number', 'get_device_type', 'get_device_type_code', 'inbres']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(RelatedDeviceInOrder)
class RelatedDeviceInOrderAdmin(admin.ModelAdmin):

    model = RelatedDeviceInOrder
    list_display = ['order_number', 'related_device_number', 'get_device_type', 'get_device_type_code', 'related_device']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(SoftInOrder)
class SoftInOrderAdmin(admin.ModelAdmin):

    model = SoftInOrder
    list_display = ['order_number', 'soft_number', 'get_device_type', 'get_device_type_code', 'soft']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(ZipTerminalInOrder)
class ZipTerminalInOrderAdmin(admin.ModelAdmin):

    model = ZipTerminalInOrder
    list_display = ['order_number', 'zip_terminal_number', 'get_device_type', 'get_device_type_code', 'zip_terminal']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(ZipCabinetInOrder)
class ZipCabinetInOrderAdmin(admin.ModelAdmin):

    model = ZipCabinetInOrder
    list_display = ['order_number', 'zip_cabinet_number', 'get_device_type', 'get_device_type_code', 'zip_cabinet']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(OtherDeviceInOrder)
class OtherDeviceInOrderAdmin(admin.ModelAdmin):

    model = OtherDeviceInOrder
    list_display = ['order_number', 'other_device_number', 'get_device_type', 'get_device_type_code', 'other_device']

    def get_device_type(self, obj):
        return obj.device_type.device_type if obj.device_type else None
    get_device_type.short_description = 'Тип устройства'

    def get_device_type_code(self, obj):
        return obj.device_type.device_type_code if obj.device_type else None
    get_device_type_code.short_description = 'Код типа устройства'


@admin.register(Contract)
class ContractAdmin(admin.ModelAdmin):
    list_display = ('order', 'contract_number', 'contract_date', 'contract_status', 'advance', 'intermediate_payment', 'post_payment',
                    'contract_amount', 'payment_deadline_days')
    list_filter = ('order', 'contract_number',)
    search_fields = ('order', 'contract_number',)


@admin.register(DeliveryType)
class DeliveryTypeAdmin(admin.ModelAdmin):
    class Meta:
        model = DeliveryType
        list_display = ('name',)
        list_filter = ('name',)
        search_fields = ('name',)


@admin.register(Specification)
class SpecificationAdmin(admin.ModelAdmin):
    list_display = ('name', 'created_at')
    list_filter = ('name', 'created_at',)
    search_fields = ('name', 'created_at',)


@admin.register(SpecificationParameter)
class SpecificationParameterAdmin(admin.ModelAdmin):
    class Meta:
        model = SpecificationParameter
        list_display = ('specification', 'parameter', 'price', 'created_at')
        list_filter = ('specification', 'parameter', 'price', 'created_at',)
        search_fields = ('specification', 'parameter', 'price', 'created_at',)


@admin.register(SpecificationWork)
class SpecificationWorkAdmin(admin.ModelAdmin):
    class Meta:
        model = SpecificationWork
        list_display = ('specification', 'work', 'price', 'created_at')
        list_filter = ('specification', 'work', 'price', 'created_at',)
        search_fields = ('specification', 'work', 'price', 'created_at',)


@admin.register(SpecificationDelivery)
class SpecificationDeliveryAdmin(admin.ModelAdmin):
    class Meta:
        model = SpecificationDelivery
        list_display = ('specification', 'delivery', 'price', 'created_at')
        list_filter = ('specification', 'delivery', 'price', 'created_at',)
        search_fields = ('specification', 'delivery', 'price', 'created_at',)


@admin.register(TechnicalCommercialOffer)
class TCOAdmin(admin.ModelAdmin):
    list_display = ['status', 'order', 'pq', 'offer_number', 'offer_number', 'version', 'created_at', 'expiration_days',
                    'manager', 'note', 'get_specifications', 'spec_advance', 'spec_intermediate_payment',
                    'spec_post_payment', 'spec_contract_amount', 'spec_payment_deadline_days', 'spec_production_time',
                    'get_spec_works', 'delivery', 'additional_conditions', 'tax_rate', 'delivery_city', ]

    def get_specifications(self, obj):
        return "\n".join([p.name for p in obj.specification.all()]).upper()
    get_specifications.short_description = 'Спецификации'

    def get_spec_works(self, obj):
        return "\n".join([p.TypeOfWork for p in obj.spec_works.all()])
    get_spec_works.short_description = 'Тип работ'


@admin.register(CabinetInSpecification)
class CabinetInSpecificationAdmin(admin.ModelAdmin):

    model = CabinetInSpecification
    list_display = ['id', 'cabinet_index', 'specification', 'cabinet_in_object', 'supply_voltage', ]


@admin.register(TerminalInSpecification)
class TerminalInSpecificationAdmin(admin.ModelAdmin):

    model = TerminalInSpecification
    list_display = ['id', 'terminal_index', 'cabinet', 'specification', 'terminal_in_object', 'terminal', 'terminal_mod', ]


@admin.register(DeviceInSpecification)
class DeviceInSpecificationAdmin(admin.ModelAdmin):

    model = DeviceInSpecification
    list_display = ['id', 'parent', 'specification', 'device_type', 'obj', 'index', 'terminal',
                    'terminal_mod', 'terminal_in_cab', 'price_per_terminal', 'price_per_cabinet', ]


@admin.register(DeviceParameter)
class DeviceParameterAdmin(admin.ModelAdmin):
    class Meta:
        model = DeviceParameter
        list_display = ('device', 'parameter', 'price', 'created_at')
        list_filter = ('device', 'parameter', 'price', 'created_at',)
        search_fields = ('device', 'parameter', 'price', 'created_at',)


@admin.register(DeviceWork)
class DeviceWorkAdmin(admin.ModelAdmin):
    class Meta:
        model = DeviceWork
        list_display = ('device', 'work', 'price', 'created_at')
        list_filter = ('device', 'work', 'price', 'created_at',)
        search_fields = ('device', 'work', 'price', 'created_at',)


@admin.register(DeviceDelivery)
class DeviceDeliveryAdmin(admin.ModelAdmin):
    class Meta:
        model = DeviceDelivery
        list_display = ('device', 'delivery_type', 'price', 'created_at')
        list_filter = ('device', 'delivery_type', 'price', 'created_at',)
        search_fields = ('device', 'delivery_type', 'price', 'created_at',)


admin.site.register(Order, OrderAdmin)
admin.site.register(Country, CountryAdmin)
admin.site.register(Equipment, EquipmentAdmin)
admin.site.register(TypeOfWork, TypeOfWorkAdmin)
admin.site.register(Intermediary, IntermediaryAdmin)
admin.site.register(Designer, DesignerAdmin)
admin.site.register(Contact, ContactAdmin)
