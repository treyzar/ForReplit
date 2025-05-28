from rest_framework import serializers
from .models import *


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