from rest_framework import serializers

from users.serializers import UserSerializer
from .models import *


class CountrySerializer(serializers.ModelSerializer):

    class Meta:
        model = Country
        fields = '__all__'


class CustomerSerializer(serializers.ModelSerializer):
    has_previous_names = serializers.SerializerMethodField()
    previous_names_count = serializers.SerializerMethodField()
    country = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = ['id', 'customer', 'country', 'has_previous_names', 'previous_names_count',]

    def get_country(self, obj):
        # Возвращаем название страны или пустую строку, если страна не указана
        return obj.country.country if obj.country else ''

    def get_has_previous_names(self, obj):
        return bool(obj.previous_names)  # True если список не пуст

    def get_previous_names_count(self, obj):
        return len(obj.previous_names or [])


class AffiliateSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    has_previous_names = serializers.SerializerMethodField()
    previous_names_count = serializers.SerializerMethodField()

    class Meta:
        model = Affiliate
        fields = ['id','affiliate', 'customer', 'has_previous_names', 'previous_names_count',]

    def get_customer(self, obj):
        # Возвращаем название заказчика или пустую строку, если заказчик не указан
        return obj.customer.customer if obj.customer else ''

    def get_has_previous_names(self, obj):
        return bool(obj.previous_names)  # True если список не пуст

    def get_previous_names_count(self, obj):
        return len(obj.previous_names or [])


class DivisionSerializer(serializers.ModelSerializer):
    affiliate = serializers.SerializerMethodField()
    has_previous_names = serializers.SerializerMethodField()
    previous_names_count = serializers.SerializerMethodField()

    class Meta:
        model = Division
        fields = ['id','division', 'affiliate', 'has_previous_names', 'previous_names_count',]

    def get_affiliate(self, obj):
        # Возвращаем название филиала или пустую строку, если филиал не указан
        return obj.affiliate.affiliate if obj.affiliate else ''

    def get_has_previous_names(self, obj):
        return bool(obj.previous_names)  # True если список не пуст

    def get_previous_names_count(self, obj):
        return len(obj.previous_names or [])


class ObjectSerializer(serializers.ModelSerializer):
    division = serializers.SerializerMethodField()
    affiliate = serializers.SerializerMethodField()
    customer = serializers.SerializerMethodField()
    has_previous_names = serializers.SerializerMethodField()
    previous_names_count = serializers.SerializerMethodField()

    class Meta:
        model = Object
        fields = ['id','object', 'division', 'affiliate', 'customer', 'has_previous_names', 'previous_names_count',]

    def get_division(self, obj):
        # Возвращаем название отдела или пустую строку, если отдел не указан
        return obj.division.division if obj.division else ''

    def get_affiliate(self, obj):
        # Возвращаем название отдела или пустую строку, если отдел не указан
        return obj.affiliate.affiliate if obj.affiliate else ''

    def get_customer(self, obj):
        # Возвращаем название отдела или пустую строку, если отдел не указан
        return obj.customer.customer if obj.customer else ''

    def get_has_previous_names(self, obj):
        return bool(obj.previous_names)  # True если список не пуст

    def get_previous_names_count(self, obj):
        return len(obj.previous_names or [])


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
    has_previous_names = serializers.SerializerMethodField()
    previous_names_count = serializers.SerializerMethodField()

    class Meta:
        model = PQ
        fields = ['id', 'pq', 'contacts', 'has_previous_names', 'previous_names_count',]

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

    def get_has_previous_names(self, obj):
        return bool(obj.previous_names)  # True если список не пуст

    def get_previous_names_count(self, obj):
        return len(obj.previous_names or [])


class TypeOfWorkSerializer(serializers.ModelSerializer):
    class Meta:
        model = TypeOfWork
        fields = '__all__'


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contact
        fields = '__all__'


class FileOtmSerializer(serializers.ModelSerializer):
    class Meta:
        model = FileOtm
        fields = ['id', 'file_otm']


class OrderSerializer(serializers.ModelSerializer):
    related_orders = serializers.StringRelatedField(many=True)
    country = serializers.CharField(source='country.country', read_only=True)
    customer = serializers.CharField(source='customer.customer', read_only=True)
    affiliates = serializers.StringRelatedField(many=True)
    divisions = serializers.StringRelatedField(many=True)
    objects_order = serializers.StringRelatedField(many=True)
    equipments = serializers.StringRelatedField(many=True)
    equipments_zip = serializers.StringRelatedField(many=True)
    pqs = serializers.StringRelatedField(many=True)
    intermediary  = serializers.CharField(source='intermediary .intermediary ', read_only=True)
    works = serializers.StringRelatedField(many=True)
    contacts = serializers.StringRelatedField(many=True)
    order_status = serializers.SerializerMethodField()
    managers = UserSerializer(many=True)
    file_otm = FileOtmSerializer(many=True)

    def get_order_status(self, obj):
        if obj.order_status:
            return dict(Order.statuses)[obj.order_status]
        return ''

    class Meta:
        model = Order
        fields = '__all__'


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
