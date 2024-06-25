from rest_framework import serializers
from .models import *


class CountrySerializer(serializers.ModelSerializer):

    class Meta:
        model = Country
        fields = '__all__'


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = '__all__'


class AffiliateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Affiliate
        fields = '__all__'


class DivisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Division
        fields = '__all__'


class ObjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Object
        fields = '__all__'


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
    class Meta:
        model = PQ
        fields = '__all__'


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
