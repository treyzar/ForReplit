from rest_framework import serializers
from .models import *


class CountrySerializer(serializers.ModelSerializer):

    class Meta:
        model = Country
        fields = '__all__'


class CustomerSerializer(serializers.ModelSerializer):
    country = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = ['id', 'customer', 'country']

    def get_country(self, obj):
        # Возвращаем название страны или пустую строку, если страна не указана
        return obj.country.country if obj.country else ''


class AffiliateSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()

    class Meta:
        model = Affiliate
        fields = ['id','affiliate', 'customer']

    def get_customer(self, obj):
        # Возвращаем название заказчика или пустую строку, если заказчик не указан
        return obj.customer.customer if obj.customer else ''


class DivisionSerializer(serializers.ModelSerializer):
    affiliate = serializers.SerializerMethodField()

    class Meta:
        model = Division
        fields = ['id','division', 'affiliate']

    def get_affiliate(self, obj):
        # Возвращаем название филиала или пустую строку, если филиал не указан
        return obj.affiliate.affiliate if obj.affiliate else ''


class ObjectSerializer(serializers.ModelSerializer):
    division = serializers.SerializerMethodField()

    class Meta:
        model = Object
        fields = ['id','object', 'division']

    def get_division(self, obj):
        # Возвращаем название отдела или пустую строку, если отдел не указан
        return obj.division.division if obj.division else ''


class EquipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = '__all__'


class IntermediarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Intermediary
        fields = '__all__'


class DesignerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Designer
        fields = '__all__'


class PQSerializer(serializers.ModelSerializer):
    contacts = serializers.SerializerMethodField()

    class Meta:
        model = PQ
        fields = ['id', 'pq', 'contacts']

    def get_contacts(self, obj):
        contacts = obj.contact_set.all()
        result = []
        for contact in contacts:
            formatted = (
                '<div style="margin-bottom: 5px;">'
                f'<div><strong>ФИО:</strong> {contact.name}</div>'
                f'<div><strong>Должность:</strong> {contact.post or "-"} </div>'
                f'<div><strong>Номер телефона:</strong> {contact.phone or "-"} </div>'
                f'<div><strong>Эл. почта:</strong> {contact.email or "-"} </div>'
                '</div>'
            )
            result.append(formatted)
        # Объединяем блоки для всех контактов
        return " ".join(result)


class TypeOfWorkSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeOfWork
        fields = '__all__'


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contact
        fields = '__all__'


class OrderSerializer(serializers.ModelSerializer):
    related_orders = serializers.StringRelatedField(many=True)
    country = serializers.CharField(source='country.country', read_only=True)
    customer = serializers.CharField(source='customer.customer', read_only=True)
    affiliates = serializers.StringRelatedField(many=True)
    #divisions = serializers.StringRelatedField(many=True)
    objects_order = serializers.StringRelatedField(many=True)
    equipments = serializers.StringRelatedField(many=True)
    pqs = serializers.StringRelatedField(many=True)
    works = serializers.StringRelatedField(many=True)
    #contacts = serializers.StringRelatedField(many=True)
    order_status = serializers.SerializerMethodField()

    def get_order_status(self, obj):
        if obj.order_status:
            return dict(Order.statuses)[obj.order_status]
        return ''

    class Meta:
        model = Order
        #fields = '__all__'
        fields = ['order_number', 'related_orders', 'country', 'customer', 'affiliates', 'objects_order', 'equipments',
                  'works', 'pqs', 'tender_number', 'order_status', 'ship_date']


class DeviceRzaSerializer(serializers.ModelSerializer):
    device_category = serializers.CharField(source='device_category.device_category', read_only=True)
    voltage_class = serializers.StringRelatedField(many=True)

    class Meta:
        model = DeviceRZA
        fields = ['id','rza_name', 'rza_name_rod', 'rza_short_name', 'rza_code', 'device_category', 'voltage_class']


class DevicePowerSerializer(serializers.ModelSerializer):

    class Meta:
        model = DevicePOWER
        fields = ['id','power_name', 'power_name_rod', 'power_short_name', 'power_mod']


class DeviceNkuSerializer(serializers.ModelSerializer):

    class Meta:
        model = DeviceNKU
        fields = ['id','nku_name', 'nku_name_rod', 'nku_short_name', 'nku_mod']


class TCOSerializer(serializers.ModelSerializer):
    status_info = serializers.SerializerMethodField()

    class Meta:
        model = TechnicalCommercialOffer
        fields = '__all__'

    def get_status_info(self, obj):
        return {
            'color': obj.get_status_info().get('color', 'secondary'),
            'icon': obj.get_status_info().get('icon', 'fa-circle'),
            'description': str(obj.get_status_info().get('description', ''))
        }